// Integration check against disposable PostgreSQL (PGlite). No hosted records are used.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createAuthoringServer } = require('../scripts/authoring-serve.cjs');

async function main() {
  const { PGlite } = require(path.resolve(process.argv[2]));
  const db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create schema private; grant usage on schema auth to public;
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid
    $$;
    create function auth.jwt() returns jsonb language sql stable as $$
      select coalesce(nullif(current_setting('request.jwt.claims', true),'')::jsonb,'{}'::jsonb)
    $$;
    create table auth.users (id uuid primary key, raw_app_meta_data jsonb);
    create table auth.sessions (id uuid primary key, user_id uuid, aal text, created_at timestamptz, not_after timestamptz);
    create table public.admin_audit_log (actor_id uuid, action text, target_table text, target_id text, details jsonb);
    create publication supabase_realtime;
  `);
  const gate = fs.readFileSync('supabase/migrations/0009_admin_hardening.sql', 'utf8')
    .match(/create or replace function private\.is_admin\([\s\S]+?\$\$;/)[0];
  await db.exec(gate);
  await db.exec(fs.readFileSync('supabase/migrations/0021_landmark_authoring_cloud.sql', 'utf8'));
  const uid = 'aaaaaaaa-0000-4000-8000-000000000001', sid = 'bbbbbbbb-0000-4000-8000-000000000001';
  await db.query('insert into auth.users values ($1,$2)', [uid, { role: 'admin' }]);
  await db.query("insert into auth.sessions values ($1,$2,'aal2',now(),null)", [sid, uid]);
  async function role(token) {
    await db.exec('reset role');
    const claims = token === 'Bearer admin-aal2' ? { app_metadata: { role: 'admin' }, aal: 'aal2', session_id: sid }
      : token === 'Bearer learner' ? { app_metadata: { echolac_judge: true }, aal: 'aal1' }
        : { app_metadata: { role: 'admin' }, aal: 'aal1', session_id: sid };
    await db.query("select set_config('request.jwt.claim.sub',$1,false), set_config('request.jwt.claims',$2,false)", [uid, JSON.stringify(claims)]);
    await db.exec(token ? 'set role authenticated' : 'set role anon');
  }
  async function remote(url, opts) {
    const args = JSON.parse(opts.body);
    await role(opts.headers.Authorization);
    try {
      const save = url.endsWith('landmark_authoring_save');
      const query = save ? 'select landmark_authoring_save($1,$2,$3) as value' : 'select landmark_authoring_read() as value';
      const { rows } = await db.query(query, save ? [args.p_expected, args.p_state, args.p_catalog] : []);
      return Response.json(rows[0].value);
    } catch (error) {
      return Response.json({ code: error.code }, { status: error.code === '42501' ? 403 : 400 });
    }
  }
  const server = createAuthoringServer({ cloud: { supabaseUrl: 'https://mock.supabase.co', supabaseKey: 'sb_publishable_test' }, fetch: remote });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  async function api(method, resource, body, token = 'Bearer admin-aal2') {
    const res = await fetch(origin + '/api/' + resource, { method, headers: { Origin: origin, ...(token && { Authorization: token }),
      ...(body && { 'Content-Type': 'application/json' }) }, body: body && JSON.stringify(body) });
    return { status: res.status, ...await res.json() };
  }
  async function post(resource, body) {
    const response = await api('POST', resource, body);
    assert.equal(response.ok, true, JSON.stringify(response));
    return response.data;
  }
  try {
    assert.equal((await api('GET', 'sources', undefined, '')).status, 401);
    assert.equal((await api('GET', 'sources', undefined, 'Bearer learner')).status, 403);
    assert.equal((await api('GET', 'sources', undefined, 'Bearer admin-aal1')).status, 403);
    const src = await post('sources', { name: 'ma-nhai.txt', kind: 'local_text',
      text: 'Ma nhai tại danh thắng Ngũ Hành Sơn là một hệ thống văn bản khắc trên đá.' });
    const job = await post('prompt', { landmarkId: 'marble-mountains', topic: 'ma-nhai', level: 'A2',
      strand: 'culture-heritage', learnerGroup: 'Hướng dẫn viên trẻ', sourceIds: [src.sourceId] });
    const json = fs.readFileSync('tests/fixtures/landmark-draft-a2.json', 'utf8').replaceAll('SRC', src.sourceId);
    const draft = await post('drafts', { jobId: job.jobId, json });
    assert.deepEqual(draft.issues, []);
    await role(null);
    assert.equal((await db.query('select * from public.landmark_catalog_live')).rows.length, 0);
    await assert.rejects(db.query('select * from private.landmark_authoring_workspace'), /permission denied/);
    const review = { lessonId: job.lessonId, expectedRevision: draft.revision };
    const reviewEvidence = { reviewedBy: 'Nguyễn Thị Lan', reviewedAt: new Date().toISOString(), confirmed: true,
      sourceRevisions: [{ sourceId: src.sourceId, sourceRevision: src.sourceRevision }] };
    await post('review', { ...review, transition: 'submit' });
    await post('review', { ...review, transition: 'approve', reviewEvidence });
    const published = await post('review', { ...review, transition: 'publish', reviewEvidence });
    assert.equal(published.synced, true);
    await role(null);
    const live = (await db.query('select revision, catalog from public.landmark_catalog_live')).rows[0];
    assert.equal(Number(live.revision), published.catalogVersion);
    assert.equal(live.catalog.lessons[0].id, job.lessonId);
    assert.doesNotMatch(JSON.stringify(live.catalog), /sourceRevision|excerpt/);
    await assert.rejects(db.exec('update public.landmark_catalog_live set revision = 0 where id = 1'), /permission denied/);
    await role('Bearer admin-aal2');
    const old = (await db.query('select public.landmark_authoring_read() as value')).rows[0].value;
    await assert.rejects(db.query('select public.landmark_authoring_save($1,$2,null)', [old.revision - 1, old.state]), /revision changed/);
    const withdrawn = await post('review', { ...review, transition: 'withdraw' });
    assert.equal(withdrawn.synced, true);
    await role(null);
    assert.deepEqual((await db.query('select catalog from public.landmark_catalog_live')).rows[0].catalog.lessons, []);
    console.log('PASS: authenticated cloud authoring, MFA and role enforcement, private drafts, publication, concurrency and withdrawal');
  } finally {
    server.close();
    await db.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });

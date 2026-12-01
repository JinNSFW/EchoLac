'use strict';
// Local PostgreSQL integration test. All Auth records are synthetic.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const modulePath = process.argv[2];
if (!modulePath) throw new Error('Usage: node tests/connect-db.cjs <path to pglite dist/index.cjs>');
const { PGlite } = require(path.resolve(modulePath));
async function main() {
  const db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth;
    grant usage on schema auth to public;
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$;
    create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb,'{}'::jsonb) $$;
    create table auth.users (id uuid primary key, raw_app_meta_data jsonb, is_anonymous boolean default false, email text, email_confirmed_at timestamptz);
    create table auth.sessions (id uuid primary key, user_id uuid, aal text, created_at timestamptz, not_after timestamptz);
  `);
  const names = fs.readdirSync('supabase/migrations').filter(x => !x.startsWith('0011'));
  for (const name of names) {
    try { await db.exec(fs.readFileSync('supabase/migrations/' + name,'utf8')); }
    catch (e) { throw new Error(name + ': ' + e.message, { cause: e }); }
  }
  for (const name of names.filter(n => /^001[5-8]/.test(n))) await db.exec(fs.readFileSync('supabase/migrations/' + name,'utf8'));
  const ids = ['a', 'b', 'c', 'd', 'e', 'f'].map(c => c.repeat(8) + '-0000-4000-8000-000000000001');
  const [admin, tourist, student, other, minor, contradictoryAge] = ids;
  for (const [i, uid] of ids.entries()) {
    await db.query('insert into auth.users (id,raw_app_meta_data,email,email_confirmed_at,is_anonymous) values ($1,$2,$3,now(),$4)', [uid, i === 0 ? { role: 'admin' } : {}, uid+'@example.test', i === 3]);
    if (i) await db.query("insert into profiles(id,role,display_name,level,age_group,verification_status) values ($1,$2,$3,'B1',$4,'verified')",
      [uid, i === 2 ? 'student' : 'tourist', 'User '+ i, i===4 ? 'minor' : 'adult']);
  }
  await db.query('update public.profiles set birth_year = extract(year from now()) - 15 where id = $1', [contradictoryAge]);
  const sid='f0000000-0000-4000-8000-000000000001';
  await db.query("insert into auth.sessions values ($1,$2,'aal2',now(),null)",[sid,admin]);
  const role = async (uid, claims = {}) => {
    await db.exec('reset role');
    await db.query("select set_config('request.jwt.claim.sub',$1,false), set_config('request.jwt.claims',$2,false)",[uid,JSON.stringify(claims)]);
    await db.exec('set role authenticated');
  };
  const q = async (sql, params) => (await db.query('select '+sql+' as value',params)).rows[0].value;
  const read = (loc=null)=>q('connect_read($1)',[loc]);
  const write = (action,data={})=>q('connect_write($1,$2)',[action,data]);
  const change = (action,uid,value)=>q('connect_admin($1,$2,$3)',[action,uid,value]);
  const adminRole=()=>role(admin,{app_metadata:{role:'admin'},aal:'aal2',session_id:sid});
  await role(tourist);
  assert.equal((await read()).gate,'pilot-closed');
  await assert.rejects(change('enable',null,true), /admin only/);
  await adminRole();
  assert.equal((await change('enable',null,true)).ok,true);
  await role(other);
  assert.equal((await read()).gate,'email-required');
  await role(minor);
  assert.equal((await read()).gate,'age-ineligible');
  assert.equal((await write('declare',{adult:true})).reason,'age-ineligible');
  await role(contradictoryAge);
  assert.equal((await write('declare', { adult: true })).reason, 'age-ineligible');
  for (const uid of [tourist,student]) {
    await role(uid);
    assert.equal((await read()).gate,'declare-adult');
    assert.equal((await write('declare',{adult:true})).ok,true);
    assert.equal((await read()).gate,'awaiting-review');
  }
  await adminRole();
  for (const uid of [tourist,student]) assert.equal((await change('review',uid,true)).ok,true);
  await role(student);
  assert.equal((await write('interests',{items:['food']})).ok,true);
  const at = (days, utcHour = 2) => {
    const date = new Date(Date.now() + 86400000 * days);
    date.setUTCHours(utcHour, 0, 0, 0);
    return date.toISOString();
  };
  const makeSlot = (days, hour) => ({ location_id: 'han-market', starts_at: at(days, hour) });
  assert.equal((await write('slot-add', makeSlot(1, 23))).reason, 'outside-hours');
  assert.equal((await write('slot-add', makeSlot(1, 12))).reason, 'outside-hours');
  await db.exec('reset role');
  await db.query("insert into public.learning_reminders(endpoint,user_id,p256dh,auth_secret,local_time,time_zone,locale,due_at) values ('https://fcm.googleapis.com/demo',$1,'test','test','09:00','Asia/Ho_Chi_Minh','vi',now())", [student]);
  await role(student);
  assert.equal((await q('connect_push(true)')).enabled, true);
  for (let day=1;day<=11;day++) assert.equal((await write('slot-add',makeSlot(day))).ok,true);
  const sId = (await read()).slots[0].id;
  await role(tourist);
  const slots = (await read('han-market')).slots;
  assert.equal(slots[0].id,sId);
  assert.deepEqual(slots[0].interests,['food']);
  const retry = i => '40000000-0000-4000-8000-'+String(i).padStart(12,'0');
  const input = (i,message='Hello') => ({id:slots[i-1].id, retry_id:retry(i), message});
  for (const msg of ['me@example.com','090 555 5555','https://example.com']) assert.equal((await write('request',input(1,msg))).reason,'contact-in-message');
  const first = await write('request',input(1));
  assert.equal(first.ok,true);
  await assert.rejects(db.query("insert into public.reports(reported_id,request_id,reason) values ($1,$2,'no-show')", [student, first.id]), /row-level security/);
  assert.equal((await q("connect_safety('report', $1, 'no-show')", [first.id])).reason, 'request');
  assert.equal((await write('request',input(1))).id,first.id);
  assert.equal((await db.query('select id from public.connection_requests')).rows.length,0);
  await db.exec('reset role; set role service_role');
  assert.equal((await db.query('select * from claim_connect_push()')).rows.length, 1);
  assert.equal((await db.query('select * from claim_connect_push()')).rows.length, 0);
  await assert.rejects(db.query("update public.connection_requests set status = 'cancelled' where id = $1", [first.id]), /appointment RPC/);
  await role(tourist);
  const sent = [first];
  for (let i=2;i<=5;i++) { const result = await write('request',input(i)); assert.equal(result.ok,true); sent.push(result); }
  assert.equal((await write('request',input(6))).reason,'pending-limit');
  await role(student);
  assert.equal((await read()).bookings.length,5);
  for (const a of sent.slice(0,3)) assert.equal((await write('respond',{id:a.id,decision:'accepted'})).ok,true);
  assert.equal((await write('respond',{id:sent[3].id,decision:'accepted'})).reason,'appointment-limit');
  await role(tourist);
  assert.equal((await read()).bookings.filter(b=>b.status==='accepted').length,3);
  for (let i=6;i<=10;i++) {
    const next = await write('request',input(i));
    assert.equal(next.ok,true);
    assert.equal((await write('respond',{id:next.id,decision:'cancelled'})).ok,true);
  }
  assert.equal((await write('request',input(11))).reason,'daily-limit');
  await db.exec('reset role');
  await db.query(`with history as (
    insert into public.connection_requests(tourist_id,student_id,location_id,mode,status)
      select $1,$2,'han-market','one-to-one','cancelled' from generate_series(1,105) returning id
  ) insert into private.connect_appointments(request_id,tourist_id,student_id,starts_at,message,retry_id)
    select id,$1,$2,now()+interval '25 days','',gen_random_uuid() from history`, [tourist, student]);
  await role(tourist);
  const visible = (await read()).bookings;
  assert.equal(visible.length, 100);
  assert.equal(visible[0].id, first.id);
  assert.equal(visible.filter(row => row.status === 'pending').length, 2);
  await db.query('insert into public.reports(reported_id,request_id,reason) values ($1,$2,$3)',[student,first.id,'Test report']);
  await adminRole();
  assert.equal((await db.query('select id from public.reports')).rows.length,1);
  assert.equal((await db.query('select reported_message from connect_admin_bookings() where id = $1', [first.id])).rows[0].reported_message, 'Hello');
  await db.exec('reset role');
  await db.query("update private.connect_appointments set starts_at = now() - interval '2 hours' where request_id = $1",[first.id]);
  const groupId = (await db.query("insert into public.group_sessions(location_id, created_by, starts_at, ends_at) values ('han-market',$1,now(),now()+interval '1 hour') returning id", [admin])).rows[0].id;
  await db.query("insert into public.connection_requests(tourist_id,student_id,location_id,mode,session_id) values ($1,$2,'han-market','supervised-group',$3)", [tourist, student, groupId]);
  await role(tourist);
  assert.equal((await write('review',{id:first.id,rating:5})).ok,true);
  assert.equal((await write('review', { id: first.id, outcome: 'no-show' })).reason, 'already-reviewed');
  assert.equal((await db.query('select * from safe_profiles($1::uuid[])', [[student]])).rows.length, 1);
  assert.equal((await db.query("select id from public.connection_requests where mode = 'supervised-group'")).rows.length, 1);
  await db.exec('reset role');
  assert.equal(await q("has_function_privilege('authenticated', 'private.connect_legacy_visible(uuid,uuid)', 'EXECUTE')"), false);
  await adminRole();
  assert.equal((await change('enable', null, false)).ok, true);
  await role(student);
  const safety = await q("connect_safety('list')");
  const safetyEntry = safety.find(row => row.id === first.id);
  assert.deepEqual(Object.keys(safetyEntry).sort(), ['can_report_no_show','id','location_id','starts_at']);
  assert.equal(safetyEntry.can_report_no_show, true);
  assert.equal((await q("connect_safety('report', $1, 'no-show')", [first.id])).ok, true);
  assert.equal((await q("connect_safety('report', $1, 'no-show')", [first.id])).ok, true);
  await adminRole();
  assert.equal((await db.query("select id from public.reports where reason = 'no-show'")).rows.length, 1);
  await db.exec('reset role');
  await db.query("update private.connect_appointments set starts_at = now() - interval '31 days' where request_id = $1", [first.id]);
  await db.exec('set role service_role');
  assert.equal(await q('scrub_connect_messages()'), 1);
  await db.exec('reset role');
  assert.equal(await q('(select message from private.connect_appointments where request_id = $1)', [first.id]), '');
  assert.equal((await db.query('select id from public.reports where request_id = $1', [first.id])).rows.length, 2);
  await role(tourist);
  assert.equal((await q("connect_safety('block', $1)", [first.id])).ok, true);
  assert.equal((await q("connect_safety('list')")).length, 0);
  await adminRole();
  assert.equal((await change('enable', null, true)).ok, true);
  await role(tourist);
  assert.equal((await read('han-market')).bookings.length,0);
  assert.equal((await read('han-market')).slots.length,0);
  assert.equal((await db.query('select * from safe_profiles($1::uuid[])', [[student]])).rows.length, 0);
  assert.equal((await db.query('select id from public.connection_requests')).rows.length, 0);
  await role(student);
  assert.equal((await read()).bookings.length,0);
  assert.equal((await db.query('select * from safe_profiles($1::uuid[])', [[tourist]])).rows.length, 0);
  assert.equal((await db.query('select id from public.connection_requests')).rows.length, 0);
  await adminRole();
  assert.equal((await change('enable',null,false)).ok,true);
  await role(tourist);
  assert.equal((await read()).gate,'pilot-closed');
  assert.equal((await write('request',input(11))).reason,'pilot-closed');
  await db.exec('reset role');
  await db.query("insert into public.srs_cards (user_id,item_id) values ($1,'cefr:old'), ($1,'word:example'), ($2,'cefr:old')", [tourist, student]);
  await role(tourist);
  assert.equal((await db.query("delete from public.srs_cards where user_id = $1 and item_id like 'cefr:%' returning item_id", [student])).rows.length, 0);
  assert.deepEqual((await db.query("delete from public.srs_cards where user_id = $1 and item_id like 'cefr:%' returning item_id, source", [tourist])).rows, [{ item_id: 'cefr:old', source: 'lesson' }]);
  assert.deepEqual((await db.query('select item_id from public.srs_cards')).rows, [{ item_id: 'word:example' }]);
  await role(student);
  assert.deepEqual((await db.query('select item_id from public.srs_cards')).rows, [{ item_id: 'cefr:old' }]);
  console.log('Local PostgreSQL checks passed: migration replay, MFA, age approval, RLS, hours, contact filtering, quota, booking, push claims, reviews, no-shows, closed-pilot moderation, retention and owner-only CEFR deletion.');
  await db.close();
}
main().catch(e=>{ console.error(e);process.exitCode=1; });


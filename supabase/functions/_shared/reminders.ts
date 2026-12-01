type Subscription = { endpoint: string; keys: { p256dh: string; auth: string } };
type Dependencies = {
  url: string;
  serviceKey: string;
  vapidPublic: string;
  fetch: typeof fetch;
  send: (sub: Subscription, locale: string, kind?: 'connect-request') => Promise<void>;
  connectPush?: boolean;
};

const pushHosts = new Set(['fcm.googleapis.com', 'updates.push.services.mozilla.com', 'web.push.apple.com']);
const b64 = (value: unknown, len: number) => typeof value === 'string' &&
  value.length === len && /^[A-Za-z0-9_-]+$/.test(value);

export function validPushEndpoint(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 1600) return false;
  try {
    const endpoint = new URL(value);
    // Edge on Windows (WNS) puts its token in the query string; other providers never do
    const wns = /^[a-z0-9-]+\.notify\.windows\.com$/.test(endpoint.hostname);
    return endpoint.protocol === 'https:' && !endpoint.port && !endpoint.username && !endpoint.password
      && !endpoint.hash && (!endpoint.search || wns) && endpoint.pathname.length > 1
      && (wns || pushHosts.has(endpoint.hostname) || /^[a-z0-9-]+\.push\.apple\.com$/.test(endpoint.hostname));
  } catch { return false; }
}

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
};
const json = (body: unknown, status = 200) => Response.json(body, { status, headers });
const fail = (error: string, status: number) => json({ error }, status);
// Role claim of a JWT. Safe only because the function is deployed with verify_jwt = true: the Supabase gateway has
// already checked the signature. The runtime's SUPABASE_SERVICE_ROLE_KEY can be a new-format key that never equals the
// legacy service-role JWT the cron job sends (30/11/2026: every dispatch got 403).
export function jwtRole(token: string): string {
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return String(JSON.parse(atob(part + '='.repeat((4 - part.length % 4) % 4))).role || '');
  } catch { return ''; }
}
const serviceHeaders = (key: string) => ({ apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' });

async function readReminderBody(req: Request) {
  const limit = 4096;
  if (Number(req.headers.get('Content-Length')) > limit) return null;
  const reader = req.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let bytes = 0, text = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return JSON.parse(text + decoder.decode());
      bytes += value.byteLength;
      if (bytes > limit) { await reader.cancel(); return null; }
      text += decoder.decode(value, { stream: true });
    }
  } catch { return null; }
  finally { reader.releaseLock(); }
}

async function request(d: Dependencies, path: string, init: RequestInit = {}) {
  const res = await d.fetch(d.url + path, { ...init, headers: serviceHeaders(d.serviceKey), signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error('db');
  return res;
}

async function rpc(d: Dependencies, name: string, body: object = {}) {
  return (await request(d, '/rest/v1/rpc/' + name, { method: 'POST', body: JSON.stringify(body) })).json();
}

const subscriptionPath = (endpoint: string, userId?: string) => '/rest/v1/learning_reminders?' +
  new URLSearchParams({ endpoint: 'eq.' + endpoint, ...(userId ? { user_id: 'eq.' + userId } : {}) });

async function dispatch(d: Dependencies) {
  if (d.connectPush) await rpc(d, 'scrub_connect_messages').catch(() => {
    console.error('[EchoLac] scrub_connect_messages failed');
  });
  if (!d.vapidPublic) return fail('setup', 503);
  const rows = await rpc(d, 'claim_learning_reminders');
  if (!Array.isArray(rows)) return fail('db', 503);
  const connect = d.connectPush ? await rpc(d, 'claim_connect_push').catch(() => []) : [];
  const pending = Array.isArray(connect) ? connect : [];
  const batch = [...rows, ...pending];
  const delivered = await Promise.all(batch.map(async (row, index) => {
    if (!validPushEndpoint(row?.endpoint)) return false;
    try {
      await d.send({ endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth_secret } }, row.locale, index >= rows.length ? 'connect-request' : undefined);
      return true;
    } catch (err) {
      const status = (err as { statusCode?: number })?.statusCode;
      if (status === 404 || status === 410) {
        await request(d, subscriptionPath(row.endpoint) + '&p256dh=eq.' + encodeURIComponent(row.p256dh), { method: 'DELETE' }).catch(() => {});
      }
      return false;
    }
  }));
  return json({ claimed: batch.length, sent: delivered.filter(Boolean).length });
}

export async function reminders(req: Request, d: Dependencies): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (req.method !== 'POST') return fail('method', 405);
  if (!d.url || !d.serviceKey) return fail('setup', 503);
  const token = req.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) return fail('auth', 401);
  try {
    if (new URL(req.url).pathname.endsWith('/dispatch')) {
      return token === d.serviceKey || jwtRole(token) === 'service_role' ? await dispatch(d) : fail('auth', 403);
    }
    const session = await d.fetch(d.url + '/auth/v1/user', {
      headers: { apikey: d.serviceKey, Authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(5000),
    });
    if (!session.ok) return fail('auth', 401);
    const user = await session.json();
    if (typeof user?.id !== 'string' || !user.id) return fail('auth', 401);
    const body = await readReminderBody(req);
    if (!body) return fail('request', 400);
    if (body?.action === 'config') {
      if (!d.vapidPublic || !await rpc(d, 'learning_reminder_ready')) return fail('setup', 503);
      return json({ publicKey: d.vapidPublic });
    }
    if (!validPushEndpoint(body?.endpoint)) return fail('endpoint', 400);
    if (body.action === 'remove') {
      await request(d, subscriptionPath(body.endpoint, user.id), { method: 'DELETE' });
      return json({ ok: true });
    }
    if (body.action !== 'save' || !b64(body.keys?.p256dh, 87) || !b64(body.keys?.auth, 22)
      || typeof body.time !== 'string' || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(body.time)
      || typeof body.zone !== 'string' || !/^[A-Za-z0-9_+/-]{1,75}$/.test(body.zone)
      || !['vi', 'en'].includes(body.locale)) return fail('request', 400);
    if (!d.vapidPublic || !await rpc(d, 'learning_reminder_ready')) return fail('setup', 503);
    const ok = await rpc(d, 'save_learning_reminder', {
      p_user: user.id, p_endpoint: body.endpoint, p_p256dh: body.keys.p256dh, p_auth: body.keys.auth,
      p_time: body.time, p_zone: body.zone, p_locale: body.locale,
    });
    return ok === true ? json({ ok: true }) : fail('registration', 409);
  } catch { return fail('busy', 503); }
}

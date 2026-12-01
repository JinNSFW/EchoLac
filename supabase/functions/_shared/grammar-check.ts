// Grammar check through the public LanguageTool API (owner request 01/12/2026; PRD §5.6, §8.4, §9).
// Text only: the learner's typed sentence is sent to LanguageTool, never stored and never logged.
// Plain TypeScript (no enums/namespaces) so Node 24 can import it with type stripping for tests.

type Fetch = (input: string, init?: RequestInit) => Promise<Response>;
export type GrammarRequest = { text: string; lang: 'en-US'; consent: true };
export type Deps = { url: string; key: string; fetch: Fetch };

export const LT_URL = 'https://api.languagetool.org/v2/check';
export const LIMITS = {
  textChars: 300,         // approved spec 01/12/2026
  bodyBytes: 8192,        // raw request body; 300 chars of JSON-escaped text stays far below this
  ltBytes: 20 * 1024,     // LanguageTool free tier: at most 20 KB per request
  userDaily: 20,          // must match 0014_grammar_check_quota.sql
  matches: 50,
  messageChars: 300,
  replacements: 3,
  providerTimeoutMs: 8000,
};

// Exactly {text, lang:'en-US', consent}; text is a non-blank string of at most 300 characters, sent unchanged.
// consent must be true: the learner accepted the LanguageTool notice (spec 01/12, PRD §9); otherwise 'no_consent'.
export function parseRequest(data: unknown): GrammarRequest | 'too_long' | 'no_consent' | null {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  const keys = Object.keys(data).sort();
  if (keys.length !== 3 || keys[0] !== 'consent' || keys[1] !== 'lang' || keys[2] !== 'text') return null;
  const { text, lang, consent } = data as Record<string, unknown>;
  if (lang !== 'en-US' || typeof text !== 'string' || !text.trim() || typeof consent !== 'boolean') return null;
  if (text.length > LIMITS.textChars) return 'too_long';
  return consent ? { text, lang, consent } : 'no_consent';
}

export function ltForm(body: GrammarRequest): string {
  return new URLSearchParams({ text: body.text, language: body.lang, enabledOnly: 'false' }).toString(); // consent is not forwarded
}

// grammar_quota_take: account count when granted, 0 when the project-wide per-minute cap (LanguageTool's
// 20 requests/min per IP) is reached, null when the account or project daily limit is reached.
export function quotaDecision(count: unknown): 'ok' | 'quota' | 'rate_limited' | 'busy' {
  if (count === null) return 'quota';
  if (count === 0) return 'rate_limited';
  return typeof count === 'number' && Number.isInteger(count) && count >= 1 && count <= LIMITS.userDaily ? 'ok' : 'busy';
}

const str = (v: unknown, max: number) => typeof v === 'string' ? v.slice(0, max) : '';

// Keep only the documented fields; drop anything malformed or outside the checked text.
export function mapMatches(json: unknown, textLength: number) {
  const raw = (json as { matches?: unknown })?.matches;
  if (!Array.isArray(raw)) return null;
  const matches = [];
  for (const m of raw) {
    const { offset, length } = m || {};
    if (!Number.isInteger(offset) || !Number.isInteger(length) || offset < 0 || length < 1 || offset + length > textLength) continue;
    const message = str(m.message, LIMITS.messageChars);
    if (!message) continue;
    matches.push({
      offset, length, message,
      shortMessage: str(m.shortMessage, LIMITS.messageChars),
      ruleId: str(m.rule?.id, 100),
      category: str(m.rule?.category?.id, 60),
      replacements: (Array.isArray(m.replacements) ? m.replacements : [])
        .map((r: { value?: unknown }) => r?.value).filter((v: unknown) => typeof v === 'string' && v)
        .slice(0, LIMITS.replacements).map((v: string) => v.slice(0, 100)),
    });
    if (matches.length >= LIMITS.matches) break;
  }
  return { matches };
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const fail = (status: number, error: string) => reply(status, { error });

// Same pattern as converse-handler.ts: the user's JWT is checked by Supabase Auth, not decoded here.
async function authUser(req: Request, d: Deps) {
  const token = req.headers.get('Authorization')?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token || !d.url || !d.key) return null;
  const res = await d.fetch(`${d.url}/auth/v1/user`, {
    headers: { Authorization: `Bearer ${token}`, apikey: d.key },
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) return null;
  const user = await res.json();
  if (typeof user?.id !== 'string' || !user.id) return null;
  return { id: user.id, verifiedAdult: user.app_metadata?.echolac_verified_adult === true };
}

async function takeQuota(id: string, d: Deps) {
  const res = await d.fetch(`${d.url}/rest/v1/rpc/grammar_quota_take`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${d.key}`, apikey: d.key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_user: id }),
    signal: AbortSignal.timeout(5000),
  });
  return res.ok ? res.json() : undefined;
}

export async function grammarCheck(req: Request, d: Deps): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method !== 'POST') return fail(405, 'method');
  const user = await authUser(req, d).catch(() => null);
  if (!user) return fail(401, 'auth');

  // Spec order: validate input, adult gate, consent, quota, provider.
  const raw = await req.text().catch(() => '');
  if (raw.length > LIMITS.bodyBytes) return fail(413, 'too_long');
  let data: unknown = null;
  try { data = JSON.parse(raw); } catch { /* rejected below */ }
  const body = parseRequest(data);
  if (body === 'too_long') return fail(413, 'too_long');
  if (!body) return fail(400, 'request');
  if (!user.verifiedAdult) return fail(403, 'privacy');
  if (body === 'no_consent') return fail(403, 'consent');
  const form = ltForm(body);
  if (new TextEncoder().encode(form).length > LIMITS.ltBytes) return fail(413, 'too_long');

  // Reserve the daily and per-minute quota before any provider request (PRD §8.4).
  const decision = quotaDecision(await takeQuota(user.id, d).catch(() => undefined));
  if (decision === 'quota') return fail(429, 'quota');
  if (decision === 'rate_limited') return fail(429, 'rate_limited');
  if (decision !== 'ok') return fail(503, 'busy');

  let res: Response;
  try {
    res = await d.fetch(LT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: form,
      signal: AbortSignal.timeout(LIMITS.providerTimeoutMs),
    });
  } catch {
    return fail(504, 'timeout');
  }
  if (res.status === 429) return fail(429, 'rate_limited');
  if (res.status === 413) return fail(413, 'too_long');
  if (!res.ok) return fail(503, 'busy');
  const result = mapMatches(await res.json().catch(() => null), body.text.length);
  return result ? reply(200, result) : fail(502, 'busy');
}

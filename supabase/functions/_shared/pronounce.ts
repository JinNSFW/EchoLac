// Pronunciation check through Groq Whisper (owner decision 28/11/2026; PRD §8.2, §8.4, §9).
// Word level only: the transcript is aligned to the prompt. No phoneme scores are produced or invented.
// Plain TypeScript (no enums/namespaces) so Node 24 can import it with type stripping for tests.
// Audio, reference text, transcript and keys are never logged or stored; the clip lives only in this request.

import { hasVoiceUploadConsent } from './voice-consent.ts';

type Fetch = (input: string, init?: RequestInit) => Promise<Response>;
export type PronRequest = { referenceText: string; audio: string };
export type Deps = {
  url: string;
  key: string;
  parse: (data: unknown) => PronRequest | null;
  groqKey?: string;
  fetch: Fetch;
};

const RATE = 16000, MAX_SECONDS = 15, HEADER = 44;
export const LIMITS = {
  textChars: 200,
  maxWavBytes: HEADER + RATE * 2 * MAX_SECONDS,
  minWavBytes: HEADER + RATE * 2 / 10, // 0.1 s
  userDaily: 30, // must match 0010_pron_quota.sql
  providerTimeoutMs: 10000,
  noSpeech: 0.6,   // segment no_speech_prob above this (with no confident text) = not heard
  minLogprob: -1,  // mean segment avg_logprob below this = unclear (Whisper's own logprob_threshold default)
};
export const AUDIO_CHARS = Math.ceil(LIMITS.maxWavBytes / 3) * 4;
export const GROQ_URL = 'https://api.groq.com/openai/v1/audio/transcriptions';
export const GROQ_MODEL = 'whisper-large-v3-turbo';

// zod is injected so this file needs no npm: import (Deno passes the real zod; see pronounce/index.ts).
// deno-lint-ignore no-explicit-any
export function requestSchema(z: any) {
  return z.object({
    // English prompt text only: letters, digits, spaces and common punctuation.
    referenceText: z.string().trim().min(1).max(LIMITS.textChars).regex(/^[A-Za-z0-9 ,.'?!:;\-]+$/),
    audio: z.string().min(1).max(AUDIO_CHARS).regex(/^[A-Za-z0-9+/]+={0,2}$/),
  }).strict();
}

export function decodeBase64(s: string): Uint8Array | null {
  try { return Uint8Array.from(atob(s), c => c.charCodeAt(0)); } catch { return null; }
}

// Accept only the canonical 44-byte RIFF/WAVE header: PCM, mono, 16 kHz, 16-bit, one data chunk to the end.
export function wavOk(b: Uint8Array | null, maxBytes = LIMITS.maxWavBytes): boolean {
  if (!b || b.length < LIMITS.minWavBytes || b.length > maxBytes) return false;
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const tag = (o: number) => String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3]);
  return tag(0) === 'RIFF' && v.getUint32(4, true) === b.length - 8 && tag(8) === 'WAVE'
    && tag(12) === 'fmt ' && v.getUint32(16, true) === 16 && v.getUint16(20, true) === 1 && v.getUint16(22, true) === 1
    && v.getUint32(24, true) === RATE && v.getUint32(28, true) === RATE * 2 && v.getUint16(32, true) === 2
    && v.getUint16(34, true) === 16 && tag(36) === 'data' && v.getUint32(40, true) === b.length - HEADER
    && (b.length - HEADER) % 2 === 0;
}

// The prompt is deliberately NOT sent to Whisper: it would bias the transcript toward the expected words.
export function groqForm(wav: Uint8Array) {
  const form = new FormData();
  form.append('file', new Blob([wav], { type: 'audio/wav' }), 'clip.wav');
  form.append('model', GROQ_MODEL);
  form.append('language', 'en');
  form.append('response_format', 'verbose_json');
  form.append('timestamp_granularities[]', 'word');
  form.append('timestamp_granularities[]', 'segment');
  form.append('temperature', '0');
  return form;
}

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
  'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const numberWords = (n: number): string[] => n < 20 ? [ONES[n]] : n < 100 ? [TENS[Math.floor(n / 10)], ...(n % 10 ? [ONES[n % 10]] : [])]
  : n < 1000 ? [ONES[Math.floor(n / 100)], 'hundred', ...(n % 100 ? numberWords(n % 100) : [])] : String(n).split('');
const CONTRACTIONS: Record<string, string> = { "can't": 'can not', "cannot": 'can not', "won't": 'will not', "shan't": 'shall not', "let's": 'let us', "i'm": 'i am' };

// Lowercase words without punctuation; digits become number words and contractions are expanded on both sides.
export function words(text: string): string[] {
  return String(text || '').toLowerCase().replace(/[‘’]/g, "'").replace(/(\d),(\d)/g, '$1$2')
    .split(/[^a-z0-9']+/).flatMap(w => {
      w = w.replace(/^'+|'+$/g, '');
      if (!w) return [];
      if (/^\d+$/.test(w)) return numberWords(Number(w));
      const c = CONTRACTIONS[w] ?? w.replace(/n't$/, ' not').replace(/'re$/, ' are').replace(/'ve$/, ' have')
        .replace(/'ll$/, ' will').replace(/'d$/, ' would').replace(/'m$/, ' am').replace(/'s$/, ' is');
      return c.replace(/'/g, '').split(' ').filter(Boolean);
    });
}

export type WordResult = { word: string; status: 'ok' | 'mispronounced' | 'missing' | 'extra'; heard: string };

// Levenshtein alignment on words (all edits cost 1). The backtrace walks from the end and, on ties, takes
// match, then missing, then substitution, then extra, so a missing later word does not swallow an earlier mispronunciation.
export function align(ref: string[], hyp: string[]): WordResult[] {
  const d = Array.from({ length: ref.length + 1 }, (_, i) => Array.from({ length: hyp.length + 1 }, (_, j) => i + j));
  for (let i = 1; i <= ref.length; i++) for (let j = 1; j <= hyp.length; j++)
    d[i][j] = Math.min(d[i - 1][j - 1] + (ref[i - 1] === hyp[j - 1] ? 0 : 1), d[i - 1][j] + 1, d[i][j - 1] + 1);
  const out: WordResult[] = [];
  let i = ref.length, j = hyp.length;
  while (i || j) {
    if (i && j && ref[i - 1] === hyp[j - 1] && d[i][j] === d[i - 1][j - 1]) { out.push({ word: ref[i - 1], status: 'ok', heard: hyp[j - 1] }); i--; j--; }
    else if (i && d[i][j] === d[i - 1][j] + 1) { out.push({ word: ref[i - 1], status: 'missing', heard: '' }); i--; }
    else if (i && j && d[i][j] === d[i - 1][j - 1] + 1) { out.push({ word: ref[i - 1], status: 'mispronounced', heard: hyp[j - 1] }); i--; j--; }
    else { out.push({ word: '', status: 'extra', heard: hyp[j - 1] }); j--; }
  }
  return out.reverse();
}

export type PronResult = { words: WordResult[]; completeness: number; score: number; clear: boolean; heard: string };

// Score formula (documented in README): completeness = 100 * ok / reference words;
// score = 100 * ok / (reference words + extra words). Both come only from the word alignment.
// 'empty' when Whisper heard no speech, null when the reply is unusable.
// deno-lint-ignore no-explicit-any
export function scoreTranscript(data: any, referenceText: string): PronResult | 'empty' | null {
  if (!data || typeof data.text !== 'string') return null;
  const segs = (Array.isArray(data.segments) ? data.segments : []).filter((s: unknown) => s && typeof s === 'object');
  const hyp = words(data.text).slice(0, 120), ref = words(referenceText);
  const num = (v: unknown, dflt: number) => typeof v === 'number' && Number.isFinite(v) ? v : dflt;
  // deno-lint-ignore no-explicit-any
  const silent = segs.length > 0 && segs.every((s: any) => num(s.no_speech_prob, 0) > LIMITS.noSpeech);
  if (!hyp.length || silent || !ref.length) return 'empty';
  // deno-lint-ignore no-explicit-any
  const logprob = segs.length ? segs.reduce((a: number, s: any) => a + num(s.avg_logprob, -Infinity), 0) / segs.length : -Infinity;
  const result = align(ref, hyp), ok = result.filter(w => w.status === 'ok').length;
  const extra = result.filter(w => w.status === 'extra').length;
  return {
    words: result,
    completeness: Math.round(100 * ok / ref.length),
    score: Math.round(100 * ok / (ref.length + extra)),
    clear: logprob >= LIMITS.minLogprob,
    heard: hyp.join(' '),
  };
}

// Groq HTTP status -> [status, code] for the browser. Key problems surface as 'unavailable', never the key itself.
export function providerFailure(status: number): [number, string] {
  if (status === 400 || status === 413 || status === 422) return [422, 'audio'];
  if (status === 401 || status === 403) return [503, 'unavailable'];
  if (status === 429) return [503, 'busy'];
  return [502, 'busy'];
}

// pron_quota_take returns the new count, or null when today's user or project limit was already reached.
export const quotaGranted = (count: unknown) => typeof count === 'number' && Number.isInteger(count)
  && count >= 1 && count <= LIMITS.userDaily;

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
  const res = await d.fetch(`${d.url}/rest/v1/rpc/pron_quota_take`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${d.key}`, apikey: d.key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_user: id }),
    signal: AbortSignal.timeout(5000),
  });
  return res.ok ? res.json() : undefined;
}

export async function pronounce(req: Request, d: Deps): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method !== 'POST') return fail(405, 'method');
  const user = await authUser(req, d).catch(() => null);
  if (!user) return fail(401, 'auth');
  if (!user.verifiedAdult) return fail(403, 'privacy');

  const body = d.parse(await req.json().catch(() => null));
  if (!body) return fail(400, 'request');
  const wav = decodeBase64(body.audio);
  if (!wavOk(wav)) return fail(400, 'audio');
  if (!d.groqKey) { wav!.fill(0); return fail(503, 'unavailable'); }
  if (!await hasVoiceUploadConsent(d.url, d.key, user.id, d.fetch)) {
    wav!.fill(0);
    return fail(403, 'privacy');
  }

  // Reserve the daily quota before any provider request (PRD §8.4).
  const count = await takeQuota(user.id, d).catch(() => undefined);
  if (!quotaGranted(count)) {
    wav!.fill(0);
    return count === null ? fail(429, 'quota') : fail(503, 'busy');
  }

  let res: Response;
  try {
    res = await d.fetch(GROQ_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${d.groqKey}` },
      body: groqForm(wav!),
      signal: AbortSignal.timeout(LIMITS.providerTimeoutMs),
    });
  } catch {
    return fail(504, 'timeout');
  } finally {
    wav!.fill(0);
  }
  if (!res.ok) return fail(...providerFailure(res.status));
  const result = scoreTranscript(await res.json().catch(() => null), body.referenceText);
  if (result === 'empty') return fail(422, 'empty');
  return result ? reply(200, result) : fail(502, 'busy');
}

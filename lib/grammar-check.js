'use strict';
// Client for the grammar-check edge function (LanguageTool). Owner: edge-function agent.
// Text only (PRD §9): typed text goes to the function; explanations reuse the converse Tutor (lib/ai-converse.js).

const GRAMMAR_MAX = 300; // same cap as LIMITS.textChars in supabase/functions/_shared/grammar-check.ts
const GRAMMAR_PRIVACY = {
  vi: 'Chỉ gửi chữ bạn gõ, không gửi âm thanh. Chữ được gửi tới LanguageTool (dịch vụ bên ngoài) để kiểm tra và không được lưu lại. '
    + 'Khi bạn nhờ giải thích, câu đó được gửi tới Gia sư AI. Chỉ câu có lỗi được lưu trên máy này để ôn trong Gia sư.',
  en: 'Only the text you type is sent, never audio. It goes to LanguageTool (an outside service) for checking and is not kept. '
    + 'If you ask for an explanation, that sentence goes to the AI Tutor. Only a sentence with a mistake is saved on this device for Tutor review.',
};
// Consent line shown before the first check (spec 01/12/2026, PRD §9). No request is made until the learner accepts.
const GRAMMAR_CONSENT = { vi: 'Câu bạn gõ được gửi tới LanguageTool (Đức) để kiểm tra, không lưu tên bạn.', en: 'The sentence you type is sent to LanguageTool (Germany) for checking; your name is not stored.' };
const grammarConsented = () => store.get('grammar-consent', null) === true;
function setGrammarConsent(on) { return store.set('grammar-consent', on === true); }
const GRAMMAR_REASONS = {
  NO_CONSENT: { vi: 'Chưa mở · Bạn chưa đồng ý gửi câu để kiểm tra.', en: 'Not open · You have not agreed to send sentences for checking.' },
  NOT_OPEN: { vi: 'Chưa mở: máy chủ kiểm tra ngữ pháp chưa được triển khai.', en: 'Not open yet: the grammar-check server is not deployed.' },
  SIGNED_OUT: { vi: 'Hãy đăng nhập bằng tài khoản đã được duyệt để kiểm tra ngữ pháp.', en: 'Sign in with an approved account to check grammar.' },
  QUOTA: { vi: 'Chưa mở · Hết lượt hôm nay.', en: 'Not open · No checks left today.' },
  TOO_LONG: { vi: `Đoạn văn quá dài: tối đa ${GRAMMAR_MAX} ký tự.`, en: `The text is too long: ${GRAMMAR_MAX} characters at most.` },
  RATE_LIMITED: { vi: 'Đang có nhiều lượt kiểm tra. Hãy thử lại sau một phút.', en: 'Too many checks right now. Try again in a minute.' },
  UNAVAILABLE: { vi: 'Chưa kiểm tra được lần này. Hãy thử lại sau.', en: 'Could not check this time. Try again later.' },
};
const GRAMMAR_CODES = { auth: 'SIGNED_OUT', privacy: 'SIGNED_OUT', consent: 'NO_CONSENT', quota: 'QUOTA', too_long: 'TOO_LONG', rate_limited: 'RATE_LIMITED' };
const grammarFail = code => ({ ok: false, code, reason: GRAMMAR_REASONS[code] });

async function checkGrammar(text) {
  if (typeof text !== 'string' || !text.trim()) return { ok: true, matches: [] };
  if (text.length > GRAMMAR_MAX) return grammarFail('TOO_LONG');
  if (!grammarConsented()) return grammarFail('NO_CONSENT'); // AC-2: no network request before consent
  if (!CLOUD.enabled) return grammarFail('NOT_OPEN');
  if (navigator.onLine === false) return grammarFail('UNAVAILABLE');
  if (!cloudUserId() || !cloudVerifiedAdult) return grammarFail('SIGNED_OUT');
  try {
    const c = await cloudClient();
    const session = c && (await c.auth.getSession()).data?.session;
    if (!session?.access_token || session.user?.id !== cloudUserId()) return grammarFail('SIGNED_OUT');
    const res = await fetch(CLOUD.url + '/functions/v1/grammar-check', {
      method: 'POST', signal: cloudSignal(),
      headers: { Authorization: 'Bearer ' + session.access_token, apikey: CLOUD.key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, lang: 'en-US', consent: true }),
    });
    if (res.status === 404) return grammarFail('NOT_OPEN');
    const body = await res.json().catch(() => ({}));
    if (res.ok && Array.isArray(body.matches)) return { ok: true, matches: body.matches };
    return grammarFail(GRAMMAR_CODES[body.error] || 'UNAVAILABLE');
  } catch {
    return grammarFail('UNAVAILABLE');
  }
}

// The sentence holding the match (between . ! ? or line breaks) and that sentence with the first suggestion applied.
function grammarSentence(text, m) {
  if (typeof text !== 'string' || !Number.isInteger(m?.offset) || !Number.isInteger(m?.length)
    || m.offset < 0 || m.length < 1 || m.offset + m.length > text.length) return null;
  const end0 = m.offset + m.length;
  const before = text.slice(0, m.offset);
  const start = Math.max(...['.', '!', '?', '\n'].map(ch => before.lastIndexOf(ch))) + 1;
  const next = text.slice(end0).search(/[.!?\n]/);
  const end = next < 0 ? text.length : end0 + next + 1;
  const raw = text.slice(start, end), rep = m.replacements?.[0];
  const wrong = raw.trim();
  const fixed = typeof rep === 'string' ? (raw.slice(0, m.offset - start) + rep + raw.slice(end0 - start)).trim() : '';
  return wrong ? { wrong, fixed: fixed && fixed !== wrong ? fixed : '' } : null;
}

// LanguageTool category/rule → PRD §6 grammar set (tense, agreement, article, word_order, other).
// Spelling, punctuation, casing and style are not grammar errors and are not recorded.
const GRAMMAR_SKIP = new Set(['TYPOS', 'TYPOGRAPHY', 'PUNCTUATION', 'CASING', 'STYLE', 'REDUNDANCY', 'PLAIN_ENGLISH', 'REPETITIONS', 'REPETITIONS_STYLE', 'WIKIPEDIA']);
function grammarCategory(m) {
  if (!m || GRAMMAR_SKIP.has(m.category)) return null;
  const id = String(m.ruleId || '').toUpperCase();
  if (/AGREEMENT|_AGR\b|AGR_|SVA|NON3PRS|3SG|SINGULAR|PLURAL/.test(id)) return 'agreement';
  if (/A_VS_AN|(^|_)AN?_|ARTICLE|DETERMINER|(^|_)DT_|(^|_)THE_/.test(id)) return 'article';
  if (/TENSE|PAST|PERFECT|BASEFORM|_PART|PROGRESSIVE|GOING_TO/.test(id)) return 'tense';
  if (/ORDER/.test(id)) return 'word_order';
  return 'other';
}

// Short Vietnamese explanation from the existing Tutor (converse, mode tutor). Falls back to LanguageTool's message.
async function explainGrammarMatch(text, match, scen = 'directions') {
  const fallback = { ai: false, text: String(match?.message || '') };
  const s = grammarSentence(text, match);
  if (!s?.fixed || typeof aiReady !== 'function' || !aiReady()) return fallback;
  try {
    const focus = { word: s.fixed.slice(0, 120), wrong: s.wrong.slice(0, AI_CHARS) };
    // converse accepts known scenario ids only; '' (no roleplay context) falls back to directions.
    const { text: answer } = await aiConverse({ mode: 'tutor', scenario: scen || 'directions', locale: 'vi', turns: [], focus });
    return { ai: true, text: answer };
  } catch {
    return fallback;
  }
}

const grammarHash = s => [...s].reduce((h, ch) => (h * 33 + ch.charCodeAt(0)) >>> 0, 5381).toString(36);

// Adds one local Tutor item per flagged sentence (cat 'grammar', same shape as lib/language-feedback.js).
// Only that sentence is kept, on this device only (no cloud sync of free text). Returns the number added.
function recordGrammarErrors(text, matches, scen = 'directions') {
  if (typeof text !== 'string' || !Array.isArray(matches) || !learningSessionCurrent()) return 0;
  let added = 0;
  for (const m of matches) {
    const grammarCat = grammarCategory(m), s = grammarCat && grammarSentence(text, m);
    if (!s?.fixed) continue;
    const id = 'grammar-lt-' + grammarHash(s.wrong);
    if (S.errors.some(e => e.id === id)) continue;
    S.errors.push({ id, cat: 'grammar', grammarCat, scen, word: s.fixed.slice(0, 120), wrong: s.wrong.slice(0, 400),
      tip: { vi: `Sửa thành: “${s.fixed.slice(0, 120)}”.`, en: String(m.message || '').slice(0, 300) },
      status: 'open', at: Date.now(), best: null, attempts: [], days: [] });
    added++;
  }
  if (added) saveProgressField('errors');
  return added;
}

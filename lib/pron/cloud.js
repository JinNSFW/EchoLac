'use strict';
// Cloud pronunciation check: Groq Whisper via the `pronounce` Edge Function (owner decision 28/11/2026, PRD §8.2, §9).
// Word level only: the server aligns the transcript to the prompt. No phoneme scores exist on this path.
// The clip is sent only after voice consent, as a 16 kHz mono 16-bit WAV; it is zeroed after the request and never stored.

// samples: Float32Array at 16 kHz mono (asrCapture already resamples) -> canonical 44-byte-header WAV bytes.
function pronWav(samples) {
  const n = samples.length, v = new DataView(new ArrayBuffer(44 + n * 2));
  const tag = (o, s) => { for (let i = 0; i < 4; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  tag(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); tag(8, 'WAVE');
  tag(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, PRON_RATE, true); v.setUint32(28, PRON_RATE * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  tag(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) {
    const s = Math.max(-1, Math.min(1, samples[i] || 0));
    v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Uint8Array(v.buffer);
}

function pronBase64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

// Same ASCII set the Edge Function accepts; curly quotes and dashes are folded first.
const pronRefText = text => String(text || '').replace(/[‘’]/g, "'").replace(/[–—]/g, '-').replace(/[^A-Za-z0-9 ,.'?!:;-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200);

// Resolves to the word-level result; rejects with asrFail(code): empty, auth, privacy, quota, busy, unavailable, timeout, audio.
async function pronCloudRun(samples, text) {
  const clip = samples.slice(0, PRON_RATE * PRON_MAX_MS / 1000);
  let wav;
  try {
    if (!pronAudible(clip)) throw asrFail('empty');
    const referenceText = pronRefText(text);
    if (!referenceText) throw asrFail('request');
    const c = await cloudClient();
    const session = c && (await c.auth.getSession()).data?.session;
    if (!session?.access_token || session.user?.id !== cloudUserId()) throw asrFail('auth');
    if (session.user.app_metadata?.echolac_verified_adult !== true || !S.user?.voiceConsentAt) throw asrFail('privacy');
    wav = pronWav(clip);
    let res;
    try {
      res = await fetch(CLOUD.url + '/functions/v1/pronounce', {
        method: 'POST', signal: cloudSignal(),
        headers: { Authorization: 'Bearer ' + session.access_token, apikey: CLOUD.key, 'Content-Type': 'application/json' },
        body: JSON.stringify({ referenceText, audio: pronBase64(wav) }),
      });
    } catch { throw asrFail('network'); }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw asrFail(typeof data.error === 'string' ? data.error : 'busy');
    return data;
  } finally {
    clip.fill(0);
    wav?.fill(0);
  }
}

// One aligned word -> UI error item. Whisper gives words, not sounds, so no §6 sound category is claimed: cat stays null.
function pronCloudError(w) {
  const q = x => `“${String(x || '')}”`;
  if (w?.status === 'missing') return [{ cat: null, word: w.word, note: { vi: `Thiếu từ ${q(w.word)}`, en: `Missing word ${q(w.word)}` } }];
  if (w?.status === 'extra') return [{ cat: null, word: w.heard, note: { vi: `Thừa từ ${q(w.heard)}`, en: `Extra word ${q(w.heard)}` } }];
  if (w?.status === 'mispronounced') return [{ cat: null, word: w.word, note: { vi: `${q(w.word)} nghe như ${q(w.heard)}`, en: `${q(w.word)} sounded like ${q(w.heard)}` } }];
  return [];
}

// Same result shape as pronScore(): never a score without clear speech that matches enough of the prompt.
function pronCloudScore(r, item, cats = {}) {
  const words = Array.isArray(r?.words) ? r.words : [];
  const noScore = reason => ({ lowConfidence: true, reason, score: null, errors: [] });
  if (!words.length || !Number.isFinite(r.score) || r.clear !== true) return noScore('unclear');
  if (!Number.isFinite(r.completeness) || r.completeness < 100 * PRON_MIN_MATCH) return noScore('mismatch');
  const reference = PRON_LOW_CONF.includes(item?.category) || cats[item?.category]?.confidence === 'low'; // PRD §6: label, not error items/radar
  return { lowConfidence: false, reference, score: pronClamp(Math.round(r.score), 0, 100), errors: reference ? [] : words.flatMap(pronCloudError) };
}

'use strict';
// Tutor practice: recording and on-device scoring glue.

/* ================= Tutor practice (on-device scoring, lib/pron/) ================= */
let P = null; // router clears this on navigation; recording itself is released by pronStop
async function practiceRec(id) {
  const e = S.errors.find(x => x.id === id), mic = $('#pmic');
  if (!e || !mic || mic.disabled) return;
  const item = await pronRetryItem(e).catch(() => null);
  if (mic !== $('#pmic')) return;
  return pronStart(item, { box: '#pron-box', mic: '#pmic', hint: '#pm-hint', onScore: r => practiceScored(id, r) });
}
function practiceScored(id, r) {
  if (!learningSessionCurrent() || !pronCounts(r)) return;
  const error = S.errors.find(item => item.id === id);
  if (!error) return;
  const score = r.score;
  S.xp += 5;
  const e = recordPronunciation(score, error) || error;
  const fg = $('#sr .fg'), c = +fg.getAttribute('stroke-dasharray');
  fg.style.stroke = scoreColor(score); fg.style.strokeDashoffset = c * (1 - score / 100);
  countUp($('#sv'), score); $('#sr .val span').textContent = V('điểm lần này', 'this attempt');
  $('#att').innerHTML = attemptsHtml(e); $('#ms').innerHTML = masteryHtml(e);
}

function recordPronunciation(score, error) {
  recordStudy(1);
  S.scores.pron = hasSkillScore('pron') ? pronBlend(S.scores.pron, score) : score;
  if (error) {
    error.attempts ??= [];
    error.days ??= [];
    error.attemptCount = Math.max(error.attemptCount || 0, error.attempts.length) + 1;
    error.attempts.push(score);
    if (error.id?.startsWith('w-')) error.observedPronunciation = true;
    error.best = Math.max(error.best, score);
    error.at = Date.now();
    error.updatedAt = syncStamp(error.updatedAt);
    const day = pronDayKey();
    if (score >= MASTERY_SCORE && !error.days.includes(day)) error.days.push(day);
    if (error.days.length >= MASTERY_DAYS && error.status !== 'mastered') { error.status = 'mastered'; confetti(); }
  }
  save();
  if (error) {
    const saved = S.errors.find(item => item.id === error.id);
    if (saved) syncError(saved);
    return saved;
  }
}

function savePronCardResult(result, item) {
  if (!learningSessionCurrent() || !pronCounts(result)) return;
  const { score } = result;
  const cat = result.errors[0]?.cat;
  const id = 'pron-' + item.id;
  let error = S.errors.find(e => e.id === id);
  if (!error && !item.finals && score < PRON_THRESHOLD && Object.hasOwn(ERR_CAT, cat)) {
    error = {
      id, itemId: item.id, word: item.text, cat, best: score, attempts: [], attemptCount: 0, days: [], status: 'open',
      tip: { vi: 'Nghe mẫu rồi luyện lại.', en: 'Listen to the example and try again.' },
    };
    S.errors.push(error);
  }
  recordPronunciation(score, error);
  if (!error) return;
  const queue = $('#tq');
  if (queue) {
    queue.innerHTML = tutorList();
    observe(queue);
  }
}
function countUp(el, to) { const from = +el.textContent || 0, t0 = performance.now(); const f = t => { const k = Math.min(1, (t - t0) / 900); el.textContent = Math.round(from + (to - from) * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); }

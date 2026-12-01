'use strict';
// Learner-added words in Ôn tập 5 phút (feature 3). Owner: UI agent B.
// A word is a pron-review card 'word:<term>' with a `user` payload (see data/pron-review.js); delete leaves a synced tombstone.
const USER_WORDS_MAX = 500;
const USER_WORD_TERM = /^\p{L}[\p{L}\p{M}'’ -]{0,99}$/u;
const UW = { editing: null, confirming: null };

const userWordKey = term => 'word:' + term.normalize('NFKC').toLowerCase();
const userWordCredit = ex => `<a class="gp-credit" href="${esc(tatoebaUrl(ex.id))}" target="_blank" rel="noopener noreferrer">Tatoeba #${esc(ex.id)} · ${esc(ex.author)}</a>`
  + (ex.viId ? ` <a class="gp-credit" href="${esc(tatoebaUrl(ex.viId))}" target="_blank" rel="noopener noreferrer" lang="vi">VI #${esc(ex.viId)}${ex.viAuthor ? ' · ' + esc(ex.viAuthor) : ''}</a>` : '');

function userWordList() {
  const cards = pronReviewSummary().cards;
  return Object.entries(cards).filter(([, c]) => c?.user && !c.user.deleted)
    .map(([key, c]) => ({ key, ...c.user })).sort((a, b) => b.addedAt - a.addedAt);
}

// Read/modify/write of the pron-review store under the same lock as savePronReview. fn(cards) returns {cards, result} or a result string.
async function userWordsUpdate(fn) {
  const owner = learningOwner;
  if (!owner || !learningSessionCurrent()) return 'signin';
  const run = () => {
    if (learningOwner !== owner || !learningSessionCurrent()) return 'signin';
    const cards = { ...pronReviewSummary().cards }, out = fn(cards);
    if (typeof out === 'string') return out;
    if (!store.set(PRON_REVIEW_KEY, { version: 1, cards: out.cards })) return 'failed';
    queuePronReviewCards(out.changed);
    return out.result;
  };
  try { return await (navigator.locks?.request ? navigator.locks.request('echolac-pron-review:' + owner, run) : run()); } catch { return 'failed'; }
}

// Dictionary result → card. entry is a Free Dictionary API entry (components/dict-lookup.js).
async function userWordAdd(entry) {
  const term = String(entry?.word || '').trim();
  if (!USER_WORD_TERM.test(term)) return 'invalid';
  const d = (entry.meanings || []).map(m => [m.partOfSpeech, (m.definitions || [])[0]?.definition]).find(([, def]) => def) || [];
  const meaning = (d[0] ? d[0] + ': ' : '') + (d[1] || '');
  const ipa = entry.phonetic || (entry.phonetics || []).map(p => p.text).find(Boolean) || '';
  const [, exRes] = await Promise.all([loadNgsl(), loadWordExamples()]);
  const exKey = term.toLowerCase(), ex = exRes.ok && Object.hasOwn(exRes.data, exKey) ? exRes.data[exKey] : null; // "constructor" is not an example
  const now = Date.now();
  const user = { term, meaning: meaning.slice(0, 300), ipa: String(ipa).slice(0, 80), addedAt: now, updatedAt: now, ngsl: ngslLevel(term),
    ex: ex ? { id: ex.id, en: ex.en.slice(0, 300), vi: ex.vi.slice(0, 300), author: ex.author.slice(0, 60),
      ...(Number.isInteger(ex.viId) && ex.viId > 0 && { viId: ex.viId }), ...(ex.viAuthor && { viAuthor: String(ex.viAuthor).slice(0, 60) }) } : null };
  const key = userWordKey(term), day = studyDate();
  return userWordsUpdate(cards => {
    if (cards[key]?.user && !cards[key].user.deleted) return 'exists';
    if (Object.values(cards).filter(c => c?.user && !c.user.deleted).length >= USER_WORDS_MAX) return 'full';
    const card = cards[key] && !cards[key].user?.deleted ? { ...cards[key] }
      : { repetitions: 0, ease: 2.5, interval: 1, lastDay: day, dueDay: day, fresh: true };
    cards[key] = { ...card, user, reviewedAt: card.reviewedAt || new Date(now).toISOString() }; // schedule clock only set for a new card
    return { cards, changed: { [key]: cards[key] }, result: 'saved' };
  });
}

function userWordPatch(key, patch) {
  return userWordsUpdate(cards => {
    if (!cards[key]?.user) return 'failed';
    // Payload-only edit: bump user.updatedAt, never reviewedAt (the review schedule merges on its own clock).
    cards[key] = { ...cards[key], user: { ...cards[key].user, ...patch, updatedAt: Date.now() } };
    return { cards, changed: { [key]: cards[key] }, result: 'saved' };
  });
}

// --- Dictionary button ---
const userWordAddButtonHtml = () => `<button type="button" class="btn soft sm" id="dict-add" data-click="dictAddWord">+ ${V('Thêm vào ôn tập', 'Add to review')}</button>`;

async function dictAddWord(ev, el) {
  const status = $('#dict-add-status');
  el.disabled = true;
  const res = await userWordAdd(dictEntry);
  const msg = { saved: V('Đã thêm vào Ôn tập 5 phút.', 'Added to your 5-minute review.'),
    exists: V('Từ này đã có trong Ôn tập.', 'This word is already in your review.'),
    full: V(`Đã đủ ${USER_WORDS_MAX} từ. Xoá bớt trong Ôn tập để thêm từ mới.`, `You have ${USER_WORDS_MAX} words. Delete some in Review to add more.`),
    signin: V('Hãy tạo hồ sơ học trước khi lưu từ.', 'Create a learner profile before saving words.'),
    invalid: V('Từ này chưa lưu được.', 'This word cannot be saved.') }[res] || V('Chưa lưu được. Hãy thử lại.', 'Could not save. Try again.');
  if (status) status.textContent = msg;
  el.disabled = res === 'saved' || res === 'exists';
  if (res === 'saved') refreshPronReviewHome();
}

// --- Review card detail and word list (inside the Ôn tập sheet) ---
function userWordReviewHtml(u) {
  return `${u.ipa ? `<p class="ipa">${esc(u.ipa)}</p>` : ''}${u.ngsl ? `<p class="mt-8"><span class="tag">${esc(u.ngsl)}</span></p>` : ''}
    ${u.meaning ? `<p class="small mt-8">${esc(u.meaning)}</p>` : ''}
    ${u.ex ? `<p class="small mt-8" lang="en"><i>“${esc(u.ex.en)}”</i></p>${u.ex.vi ? `<p class="small muted">${esc(u.ex.vi)}</p>` : ''}<p>${userWordCredit(u.ex)}</p>` : ''}`;
}

const userWordsButtonHtml = count => count ? `<button type="button" class="link gp-back uw-open" data-click="openUserWords">${V(`Từ của bạn (${count})`, `Your words (${count})`)}</button>` : '';

function openUserWords() {
  if (!$('#pron-review-panel')?.isConnected) openPronReview();
  UW.editing = UW.confirming = null;
  renderUserWords();
  return false;
}

function userWordItemHtml(w) {
  const k = esc(w.key), args = esc(JSON.stringify([w.key]));
  if (UW.editing === w.key) return `<li class="uw-item"><label class="small" for="uw-meaning">${V('Nghĩa của', 'Meaning of')} <b lang="en">${esc(w.term)}</b></label>
    <input id="uw-meaning" maxlength="300" value="${esc(w.meaning)}">
    <div class="row mt-8"><button type="button" class="btn soft sm" id="uw-save" data-click="userWordSave" data-args="${args}">${V('Lưu', 'Save')}</button>
      <button type="button" class="btn white sm" data-click="userWordCancel">${V('Huỷ', 'Cancel')}</button></div></li>`;
  return `<li class="uw-item" data-key="${k}"><b lang="en">${esc(w.term)}</b>
    <div class="uw-meta">${w.ipa ? `<span class="small muted">${esc(w.ipa)}</span>` : ''}${w.ngsl ? `<span class="tag">${esc(w.ngsl)}</span>` : ''}</div>
    ${w.meaning ? `<p class="small mt-8">${esc(w.meaning)}</p>` : ''}
    <div class="row mt-8"><button type="button" class="btn white sm uw-edit" data-click="userWordEdit" data-args="${args}">${V('Sửa nghĩa', 'Edit meaning')}</button>
      <button type="button" class="btn white sm uw-delete" data-click="userWordDelete" data-args="${args}">${UW.confirming === w.key ? V('Bấm lần nữa để xoá', 'Tap again to delete') : V('Xoá', 'Delete')}</button></div></li>`;
}

function renderUserWords(status = '') {
  const panel = $('#pron-review-panel');
  if (!panel?.isConnected) return;
  const list = userWordList();
  panel.innerHTML = `<div class="row between"><h2 id="pron-review-title" tabindex="-1">${V('Từ của bạn', 'Your words')}</h2>
      <button class="icon-btn" type="button" data-click="closePronReview" aria-label="${V('Đóng', 'Close')}">${icon('x', 'sm')}</button></div>
    <p class="small muted mt-8">${V(`${list.length}/${USER_WORDS_MAX} từ. Thêm từ mới bằng nút “+ Thêm vào ôn tập” khi tra từ điển trong Gia sư.`,
      `${list.length}/${USER_WORDS_MAX} words. Add more with “+ Add to review” in the Tutor dictionary.`)}</p>
    ${list.length ? `<ul class="uw-list" id="uw-list">${list.map(userWordItemHtml).join('')}</ul>`
      : `<p class="mt-16" role="status">${V('Chưa có từ nào. Tra một từ trong Gia sư rồi bấm “+ Thêm vào ôn tập”.', 'No words yet. Look one up in Tutor and tap “+ Add to review”.')}</p>`}
    <p class="small mt-8" id="uw-status" role="status">${esc(status)}</p>
    <button type="button" class="btn mt-16" id="uw-back" data-click="userWordsBack">${V('Quay lại ôn tập', 'Back to review')}</button>`;
  (UW.editing ? panel.querySelector('#uw-meaning') : panel.querySelector('#pron-review-title'))?.focus();
}

function userWordsBack() { UW.editing = UW.confirming = null; renderPronReview(pronReviewSession); }
function userWordEdit(key) { UW.editing = key; UW.confirming = null; renderUserWords(); }
function userWordCancel() { UW.editing = null; renderUserWords(); }

async function userWordSave(key) {
  const meaning = String($('#uw-meaning')?.value || '').trim().slice(0, 300);
  const res = await userWordPatch(key, { meaning });
  if (res === 'saved') UW.editing = null;
  renderUserWords(res === 'saved' ? V('Đã lưu nghĩa mới.', 'Meaning saved.') : V('Chưa lưu được. Hãy thử lại.', 'Could not save. Try again.'));
}

async function userWordDelete(key) {
  if (UW.confirming !== key) { UW.confirming = key; UW.editing = null; return renderUserWords(); }
  UW.confirming = null;
  const res = await userWordPatch(key, { deleted: true });
  refreshPronReviewHome();
  renderUserWords(res === 'saved' ? V('Đã xoá từ.', 'Word deleted.') : V('Chưa xoá được. Hãy thử lại.', 'Could not delete. Try again.'));
}

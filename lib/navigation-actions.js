'use strict';
// Shared screen controls and practice recommendations.

function setLang(l) { S.lang = l; document.documentElement.lang = l; save(); route(); }

function setRpMode(m) { S.rpMode = m; const b = $('#rp-body'); b.innerHTML = m === 'journey' ? journeyHtml() : libraryHtml(); document.querySelectorAll('.seg button').forEach((x, i) => x.classList.toggle('on', (i === 0) === (m === 'journey'))); observe(b); }
function renderLib() { const box = $('#lib'); box.innerHTML = libCards($('#q').value); observe(box); }
function guardLocked(id) { if (!isLocked(id)) return true; toast(V('Hoàn thành chặng trước để mở khoá 🔒', 'Finish the previous stop to unlock 🔒')); return false; }
function shiftWeek(d) { S.weekOff += d; $('#cal').innerHTML = calendarHtml(); }
function setTutorCat(c) { S.tutorCat = c; document.querySelectorAll('.chips .chip').forEach(x => x.classList.toggle('active', x.getAttribute('onclick').includes(`'${c}'`))); const box = $('#tq'); box.innerHTML = tutorList(); observe(box); }
function setSetting(k, v) {
  S.settings[k] = v; save();
  if (k === 'accent' && typeof syncProfileChange === 'function') syncProfileChange();
  if (location.hash.startsWith('#profile')) { const y = scrollY; route(); scrollTo(0, y); document.querySelectorAll('.reveal').forEach(show); } else talkSettings();
}

function hear(btn, sid, i) {
  const s = scen(sid); speak(s.vocab[i][0]); btn.style.background = 'var(--success)';
  S.heard.add(sid + i); const n = s.vocab.filter((_, j) => S.heard.has(sid + j)).length;
  $('#vc').textContent = `${n}/${s.vocab.length}`; $('#vbar').style.width = (n / s.vocab.length) * 100 + '%';
}
function practiseThis(k) {
  const s = nextScen();
  if (k === 'pron') { S.tutorCat = 'all'; location.hash = '#tutor'; }
  else if (k === 'grammar') { S.tutorCat = S.errors.some(e => e.cat === 'grammar') ? 'grammar' : 'all'; location.hash = S.tutorCat === 'grammar' ? '#tutor' : '#talk/' + s.id; }
  else if (k === 'vocab') location.hash = '#scenario/' + s.id;
  else location.hash = '#talk/' + s.id;
}
function setLibCat(k) { S.libCat = k; setRpMode('library'); }
function levelFilterSoon() { return toast(V('Lọc theo trình độ sắp có', 'Level filter coming soon')); }

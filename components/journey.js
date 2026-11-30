'use strict';
// Landmark journey markup (T-07).

// Continue card for Home: next open lesson on the journey with today's minutes (PRD C.6).
function resumeHtml() {
  const next = JOURNEY.indexOf(nextScen().id), goal = clamp(Math.round((S.today.min / 15) * 100), 0, 100);
  if (next < 0 || stopState(next) === 'locked') return '';
  return `<a class="card reveal mt-24 row between" href="#scenario/${JOURNEY[next]}">
    <span class="grow"><b>${V('Tiếp tục', 'Continue')} · ${L(scen(JOURNEY[next]).name)}</b>
      <span class="small muted" data-style="display:block">${S.today.min}/15′ ${V('phút hôm nay', 'min today')}</span>
      <span class="track light mt-8" data-style="display:block" role="img" aria-label="${S.today.min}/15"><i data-w="${goal}%" data-style="background:var(--primary)"></i></span></span>
    <span class="play-btn">${icon('play')}</span>
  </a>`;
}

function journeyHtml() {
  const XS = [50, 26, 72, 30, 68, 50, 24, 70, 32, 62], GAP = 150, TOP = 30;
  const pts = JOURNEY.map((_, i) => [XS[i], TOP + i * GAP + 35]);
  const H = TOP + JOURNEY.length * GAP;
  const seg = (a, b) => `C ${a[0]} ${a[1] + GAP / 2} ${b[0]} ${b[1] - GAP / 2} ${b[0]} ${b[1]}`;
  const full = 'M ' + pts[0].join(' ') + ' ' + pts.slice(1).map((p, i) => seg(pts[i], p)).join(' ');
  const doneN = Math.min(S.done.length, JOURNEY.length - 1);
  const donePath = 'M ' + pts[0].join(' ') + ' ' + pts.slice(1, doneN + 1).map((p, i) => seg(pts[i], p)).join(' ');
  const remaining = JOURNEY.length - S.done.length;
  return `
    <div class="journey reveal" data-style="height:${H}px">
      <svg class="path" viewBox="0 0 100 ${H}" preserveAspectRatio="none" aria-hidden="true"><path d="${full}" vector-effect="non-scaling-stroke"/><path class="done" d="${donePath}" vector-effect="non-scaling-stroke"/></svg>
      ${JOURNEY.map((id, i) => {
        const s = scen(id), st = stopState(i);
        return `<a class="stop ${st} reveal zoom" data-style="left:${XS[i]}%;top:${TOP + i * GAP}px;margin-left:-66px;--d:${i * 40}ms" href="#scenario/${id}" data-click="guardLocked" data-arg="${id}" aria-label="${L(s.name)}${st === 'locked' ? ' (' + V('đã khoá', 'locked') + ')' : ''}">
          <div class="node">${img(s.icon)}<span class="num">${st === 'done' ? '✓' : i + 1}</span></div>
          <div class="label">${L(s.name)}${st === 'locked' ? img('lock', 'lock') : `<small>${st === 'done' ? V('Đã xong', 'Done') + ' ✓' : s.xp + ' XP'}</small>`}</div>
        </a>`;
      }).join('')}
    </div>
    <section class="card reveal center mt-16">
      <b data-style="font-size:17px">${V('Tiến độ của bạn', 'Your Progress')}</b>
      <p class="small muted">${V('Hành trình Đà Nẵng – Hội An', 'Da Nang – Hoi An journey')}</p>
      <div class="row mt-16" data-style="justify-content:center;gap:0">
        <div class="grow"><b data-style="font-size:28px">${S.done.length}</b><div class="small muted">${V('Hoàn thành', 'Complete')}</div></div>
        <div data-style="width:1px;height:44px;background:var(--line)"></div>
        <div class="grow"><b data-style="font-size:28px;color:var(--faint)">${remaining}</b><div class="small muted">${V('Còn lại', 'Remaining')}</div></div>
      </div>
      <div class="track light mt-16"><i data-w="${Math.round((S.done.length / JOURNEY.length) * 100)}%" data-style="background:var(--primary)"></i></div>
    </section>`;
}

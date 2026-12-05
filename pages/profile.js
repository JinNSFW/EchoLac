'use strict';
// profile screen. Shared pieces live in components/.
VIEWS.profile = {
    render(section) {
      const lv = level(), toNext = lv * 250 - S.xp, pct = Math.round(((S.xp % 250) / 250) * 100), mastered = S.errors.filter(e => e.status === 'mastered').length;
      const ach = [
        ['speech', V('Cuộc trò chuyện đầu tiên', 'First conversation'), V('Hoàn thành tình huống đầu tiên', 'Finished your first scenario'), S.sessions > 0],
        ['lantern', V('Hướng dẫn viên Hội An', 'Hoi An guide'), V('Hoàn thành Phố cổ Hội An', 'Completed Hoi An Ancient Town'), S.done.includes('hoian')],
        ['calendar', V('Chiến binh 7 ngày', 'Week warrior'), V('Chuỗi 7 ngày luyện tập', '7-day practice streak'), streakNow() >= 7],
        ['target', V('Thợ săn âm cuối', 'Final-sound hunter'), V('Thành thạo 3 từ âm cuối', 'Master 3 final-sound words'), S.errors.filter(e => e.cat === 'final_consonant' && e.status === 'mastered').length >= 3],
        ['bolt', V('Nhà vô địch XP', 'XP champion'), V('Đạt 5.000 XP', 'Earn 5,000 XP'), S.xp >= 5000],
      ];
      const tourist = connectRole() === 'tourist'; // tourists never see learning progress (docs/connect-plan.md §1)
      return `
      <div class="profile-head reveal">
        <div class="row between"><a class="icon-btn" href="#home" aria-label="${V('Quay lại', 'Back')}">${icon('left')}</a><a class="icon-btn sq" href="#settings" data-click="scrollToSettings" aria-label="${V('Cài đặt', 'Settings')}">${icon('sliders')}</a></div>
        <div class="big-avatar">${img('student')}${tourist ? '' : `<span class="pill navy lv">Lv.${lv}</span>`}</div>
        <h2 class="center mt-16" data-style="font-size:24px;font-weight:700">${esc(S.user.name)}</h2>
        ${tourist ? `<p class="center muted">${V('Du khách', 'Tourist')}</p>` : `<p class="center muted">${S.place !== 'other'
          ? `${S.user.placeType === 'destination' ? V('Điểm đến', 'Destination') : V('Quê hương', 'Hometown')}: ${L(theme(S.place).name)}`
          : V('Học viên', 'Learner')}</p>
        <div class="row between small muted mt-24"><span>Level ${lv}</span><span>${toNext} ${V('XP để lên cấp', 'XP to next level')}</span></div>
        <div class="track mt-8"><i data-w="${pct}%"></i></div>`}
      </div>
      ${tourist ? '' : latestVoiceCefrCard()}
      ${!tourist && judgeLearningUnlocked() ? judgePracticeSamples(section === 'judge') : ''}
      ${tourist ? '' : `<div class="section-title reveal"><span>${V('Thống kê', 'Your Stats')}</span></div>
      <div class="grid2 stat-panel reveal">
        ${[['g-gold', 'bolt', fmt(S.xp), V('Tổng XP', 'Total XP')], ['g-orange', 'cal', `${streakNow()} ${V('ngày', 'days')}`, V('Chuỗi hiện tại', 'Current streak')], ['g-blue', 'book', S.sessions, V('Phiên đã luyện', 'Sessions done')], ['g-green', 'trend', mastered, V('Từ thành thạo', 'Words mastered')]]
          .map(([g, ic, v, l], i) => `<div class="stat-tile reveal" data-style="--d:${i * 60}ms"><span class="ic ${g}">${icon(ic)}</span><b>${v}</b><span>${l}</span></div>`).join('')}
      </div>
      <div class="section-title reveal"><span>${V('Thành tích', 'Achievements')}</span></div>
      ${ach.map(([ic, t, d, on], i) => `<div class="ach reveal ${on ? 'on' : ''}" data-style="--d:${i * 50}ms"><span class="ic">${img(ic)}</span><div class="grow"><div class="t">${t}${on ? `<span class="ach-done">${icon('check', 'sm')}<span class="sr-only">${V('Đã đạt', 'Earned')}</span></span>` : ''}</div><div class="d">${d}</div></div></div>`).join('')}`}
      ${connectProfileCards()}
      ${tourist ? '' : `<a class="card set-row reveal" href="#connect"><span class="grow">${V('Kết nối với du khách', 'Connect with tourists')}</span><span class="tag">${V('Xem trạng thái', 'View status')}</span></a>`}
      <div class="section-title reveal" id="settings"><span>${V('Cài đặt', 'Settings')}</span></div>
      <section class="card reveal">
        <div class="set-row" data-style="display:block"><div class="row"><span class="ic">${placeArt(S.place)}</span><span>${V('Địa điểm & giao diện', 'Place & theme')}</span></div>
          <div class="place-grid mt-16">${placeCards(S.place, 'pickPlace')}</div></div>
        ${isTouristUI() ? '' : `<div class="set-row"><span class="ic">${icon('globe')}</span><span class="grow">${V('Ngôn ngữ giao diện', 'Interface language')}</span>${langToggle()}</div>`}
        ${tourist ? '' : `<div class="set-row" data-style="display:block"><div class="row"><span class="ic">${icon('volume')}</span><span>${V('Giọng AI', 'AI accent')}</span></div><div class="seg four mt-16">${ACCENTS.map(([k, vi, en]) => `<button class="${S.settings.accent === k ? 'on' : ''}" data-click="setSetting" data-args="${esc(JSON.stringify(['accent', k]))}">${V(vi, en)}</button>`).join('')}</div></div>
        <div class="set-row" data-style="display:block"><div class="row"><span class="ic">${icon('gauge')}</span><span>${V('Tốc độ nói của AI', 'AI speech rate')}</span></div><div class="seg three mt-16">${[['slow', 'Chậm', 'Slow'], ['medium', 'Vừa', 'Medium'], ['fast', 'Nhanh', 'Fast']].map(([k, vi, en]) => `<button class="${S.settings.rate === k ? 'on' : ''}" data-click="setSetting" data-args="${esc(JSON.stringify(['rate', k]))}">${V(vi, en)}</button>`).join('')}</div></div>
        <div class="set-row"><span class="ic">${icon('cc')}</span><span class="grow">${V('Phụ đề', 'Subtitles')}</span><button class="toggle ${S.settings.subs ? 'on' : ''}" data-click="setSetting" data-args='["subs",${!S.settings.subs}]' aria-label="${V('Phụ đề', 'Subtitles')}" aria-pressed="${S.settings.subs}"></button></div>`}
        ${tourist ? '' : reminderSettingsHtml()}
        ${installRowHtml()}
        ${sourcesHtml()}
        <div class="set-row"><span class="ic">${icon('refresh')}</span><span class="grow">${V('Đặt lại tiến độ trên máy này', 'Reset progress on this device')}</span><button class="btn white sm" data-click="resetDemo">${V('Đặt lại', 'Reset')}</button></div>
      </section>
      <div class="section-title reveal"><span>${V('Tài khoản', 'Account')}</span></div>
      ${accountCard()}`;
    },
    mount(section) {
      refreshAccount(); connectMount(); mountPracticeReminder(); sourcesMount();
      if (section === 'judge') $('#judge-samples')?.scrollIntoView();
    },
  };
function scrollToSettings(ev) { ev.preventDefault(); $('#settings').scrollIntoView({ behavior: 'smooth' }); }

function judgePracticeSamples(expanded) {
  const examples = [
    ['A1', V('Từ vựng · Chọn từ thích hợp', 'Vocabulary · Choose the right word'),
      'People hang a ___ outside their house during the festival. (bridge / lantern / entrance)',
      V('Đáp án: lantern (đèn lồng). Đọc cả câu và tìm từ này trong Ôn tập 5 phút.', 'Answer: lantern. Read the full sentence, then find the word in 5-minute review.')],
    ['A1–A2', V('Đọc thành tiếng', 'Read aloud'),
      'Turn left at the bridge. The entrance is next to the market.',
      V('Đọc trọn hai câu, tập nghe âm cuối của “left”, “bridge” và “market”.', 'Read both sentences and listen for the final sounds in “left”, “bridge” and “market”.')],
    ['A2', V('Sửa câu chỉ đường', 'Correct the directions'),
      'There is two entrances. Go straight and turn left in the bridge.',
      V('Bài sửa mẫu: “There are two entrances. Go straight and turn left at the bridge.”', 'Sample correction: “There are two entrances. Go straight and turn left at the bridge.”')],
    ['A2–B1', V('Nhập vai · Hướng dẫn khách', 'Roleplay · Guide a visitor'),
      'Visitor: Is the old town far from here? What can I see there?',
      'Guide: It’s about ten minutes on foot. You can see the Japanese Covered Bridge and visit the lantern shops nearby.'],
    ['B1', V('Kể chuyện quê hương', 'Tell a hometown story'),
      V('Hãy kể một lần bạn dẫn bạn bè đi thăm một địa danh. Nêu địa điểm, việc đã làm và lý do bạn nhớ chuyến đi.', 'Tell a story about taking friends to a local landmark. Include the place, what you did and why you remember it.'),
      'Last summer, I took my cousin to Hội An. We walked along the river just before sunset. When the lanterns came on, we stopped on the bridge to take a photo. I remember that evening because it was my cousin’s first time in the old town.'],
    ['B2–C1', V('Viết và tranh luận · Bảo tồn di sản', 'Writing and discussion · Preserving heritage'),
      'Should historic towns limit the number of visitors during peak season? State your position, address a counterargument and propose a practical measure.',
      'Historic towns could use timed tickets at the busiest sites. Some shops might lose customers at peak hours, so the town could promote quieter streets and spread visits across the day.'],
  ];
  return `<section class="card reveal mt-16" id="judge-samples">
    <h2>${V('Bài làm mẫu dành cho giám khảo', 'Worked examples for judges')}</h2>
    <p class="small muted">${V('Bài mẫu để đọc và làm thử. Tiến độ chỉ ghi nhận các bài bạn thực hiện trong ứng dụng.', 'Read and try the sample tasks. Your progress reflects the activities you complete in the app.')}</p>
    ${examples.map(([difficulty, title, question, answer], i) => `<details class="mt-8"${expanded && i === 0 ? ' open' : ''}>
      <summary>${difficulty} · ${title}</summary>
      <p lang="${i === 4 ? (S.lang === 'vi' ? 'vi' : 'en') : 'en'}">${esc(question)}</p>
      <p>${esc(answer)}</p>
    </details>`).join('')}
    <div class="mt-16"><a class="btn sm lantern" href="#practice/danang">${V('Làm quiz Đà Nẵng', 'Take the Da Nang quiz')}</a>
    <a class="btn sm white" href="#roleplay">${V('Thử nhập vai', 'Try roleplay')}</a>
    <a class="btn sm white" href="#radar">${V('Xem Radar mẫu', 'View sample radar')}</a></div>
  </section>`;
}

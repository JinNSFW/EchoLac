'use strict';
// Current skill scores and recorded practice totals.
VIEWS.radar = {
  render() {
    const any = CRIT.some(c => hasSkillScore(c.k));
    const grammarReview = S.errors.find(e => e.id === 'grammar-directions-has');
    return `
      <div class="topbar reveal">
        <a class="icon-btn" href="#home" aria-label="${V('Quay lại', 'Back')}">${icon('left')}</a>
        <div class="grow"><h1>${V('Bản đồ lỗi', 'Error Radar')}</h1></div>
      </div>
      ${latestVoiceCefrCard()}
      ${any ? `<section class="card reveal">${radarChart()}</section>` : ''}
      ${judgeLearningUnlocked() ? `<section class="card reveal mt-16">
        <h2>${V('Biểu đồ mẫu · 4 kỹ năng', 'Sample chart · 4 skills')}</h2>
        <p class="small muted">${V('Điểm minh họa. Bài luyện được chấm sẽ hiện trong phần điểm của bạn.', 'Illustration scores. Scored practice appears in your own results.')}</p>
        ${radarChart({ fluency: 64, vocab: 72, grammar: 59, pron: 50 })}
      </section>` : ''}
      <section class="card reveal">${CRIT.map(c => `
        <div class="crit">
          <span class="ic">${img(c.icon)}</span>
          <div class="grow">
            <div class="row between"><span class="nm">${radarSkillName(c)}</span><b>${skillScoreText(c.k)}</b></div>
            ${c.k === 'grammar' && grammarReview ? `<p class="small muted">${grammarReview.reviewed
              ? V('Đã sửa đúng 1 câu trong bài chỉ đường.', '1 sentence corrected in the directions exercise.')
              : V('Có 1 câu cần luyện theo quy tắc.', '1 sentence to review from rule-based feedback.')}</p>` : ''}
            ${hasSkillScore(c.k) ? `<div class="track light"><i data-w="${S.scores[c.k]}%" data-style="background:${scoreColor(S.scores[c.k])}"></i></div>` : ''}
            <button class="btn sm lantern mt-8" data-click="practiseThis" data-arg="${c.k}">${V('Luyện ngay', 'Practise this')} ${icon('right', 'sm')}</button>
          </div>
        </div>`).join('')}</section>
      ${CRIT.some(c => hasSkillScore(c.k)) ? '' : `<p class="muted mt-16">${V('Chưa có điểm kỹ năng. Kết quả sẽ hiện sau khi có bài luyện được chấm.', 'No skill scores yet. Results will appear after a scored exercise.')}</p>`}
      <div class="grid2 mt-16">
        <div class="stat-tile"><b>${S.sessions}</b><span>${V('phiên luyện tập', 'practice sessions')}</span></div>
        <div class="stat-tile"><b>${S.minutes}</b><span>${V('phút đã nói', 'minutes spoken')}</span></div>
      </div>`;
  },
};

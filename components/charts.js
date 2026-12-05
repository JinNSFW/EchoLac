'use strict';
// Prototype radar and progress chart markup (E-02, E-06).

const radarSkillName = c => c.k === 'pron' ? V('Độ khớp từ khi đọc', 'Read-aloud word match') : L(c.name);

function radarChart(sample) {
  return `<div class="radar-wrap">${radarSvg(sample)}${CRIT.map(c => `
    <div class="axis-lbl axis-${c.k}"><span>${radarSkillName(c)}</span><b>${sample ? sample[c.k] : skillScoreText(c.k)}</b></div>`).join('')}</div>`;
}

function radarSvg(sample) {
  const c = 150, r = 88, ang = [-90, 0, 90, 180];
  const pt = (v, i) => { const a = (ang[i] * Math.PI) / 180; return [(c + Math.cos(a) * r * v / 100).toFixed(1), (c + Math.sin(a) * r * v / 100).toFixed(1)]; };
  const poly = vals => vals.map((v, i) => pt(v, i).join(',')).join(' ');
  const cur = CRIT.map(x => sample ? sample[x.k] : hasSkillScore(x.k) ? S.scores[x.k] : 0);
  return `<svg viewBox="52 52 196 196" role="img" aria-label="${V('Biểu đồ mạng nhện bốn tiêu chí', 'Four-criteria radar chart')}">
    ${[25, 50, 75, 100].map(l => `<polygon class="grid" points="${poly([l, l, l, l])}"/>`).join('')}
    ${[0, 1, 2, 3].map(i => `<line class="axis" x1="${c}" y1="${c}" x2="${pt(100, i)[0]}" y2="${pt(100, i)[1]}"/>`).join('')}
    <g class="cur"><polygon points="${poly(cur)}"/>${cur.map((v, i) => `<circle class="pt" cx="${pt(v, i)[0]}" cy="${pt(v, i)[1]}" r="5"/>`).join('')}</g>
  </svg>`;
}

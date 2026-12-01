'use strict';
// NGSL 1.2 (Browne, Culligan, Phillips; CC BY-SA 4.0): "headword,inflection,..." per line, '#' comment lines.
// The teaching file is alphabetical, so rank comes from NGSL_12_stats.csv ("Lemma,SFI Rank,...") when given.
const BAND = 500;

function parseNgslRows(text, statsText) {
  const rows = text.split(/\r?\n/).filter(l => l.trim() && !l.startsWith('#'))
    .map(l => l.split(',').map(s => s.trim().toLowerCase()).filter(Boolean)).filter(r => r.length);
  if (!statsText) return rows;
  const rank = new Map();
  for (const l of statsText.split(/\r?\n/).slice(1)) {
    const [lemma, r] = l.split(','), n = Number(r);
    if (lemma && Number.isInteger(n) && !rank.has(lemma.trim().toLowerCase())) rank.set(lemma.trim().toLowerCase(), n);
  }
  const at = r => rank.get(r[0]) ?? Infinity; // headwords missing from the stats file go last, in file order
  return rows.map((r, i) => [r, i]).sort((a, b) => at(a[0]) - at(b[0]) || a[1] - b[1]).map(([r]) => r);
}

function buildNgsl(text, statsText) {
  const rows = parseNgslRows(text, statsText);
  const bands = [];
  rows.forEach((r, i) => {
    const rank = i + 1, b = Math.floor(i / BAND);
    if (!bands[b]) bands[b] = { id: '', from: b * BAND + 1, to: 0, words: [] };
    bands[b].words.push({ w: r[0], rank });
    bands[b].to = rank;
    bands[b].id = `${bands[b].from}-${rank}`;
  });
  return { sourceId: 'ngsl', bands };
}

// inflection -> {head, rank}; an exact headword always beats another word's inflection.
function ngslIndex(rows) {
  const map = new Map();
  rows.forEach((r, i) => { if (!map.has(r[0])) map.set(r[0], { head: r[0], rank: i + 1, exact: true }); });
  rows.forEach((r, i) => r.slice(1).forEach(f => { if (!map.has(f)) map.set(f, { head: r[0], rank: i + 1, exact: false }); }));
  return map;
}

module.exports = { parseNgslRows, buildNgsl, ngslIndex, BAND };

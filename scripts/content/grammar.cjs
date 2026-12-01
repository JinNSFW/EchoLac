'use strict';
// Builds one grammar topic file: 5 Tatoeba examples + 5 exercises (3 gap, 2 order) from distinct sentences.
const T = require('./tatoeba.cjs');

const norm = s => s.replace(/’/g, "'");
const seeded = (list, seed) => list.map((x, i) => [x, (Math.sin(seed * 9301 + i * 49297) + 1) * 1e4 % 1]).sort((a, b) => a[1] - b[1]).map(p => p[0]);
const attr = p => ({ tatoebaId: p.id, author: p.author });

function focus(topic, p) {
  const m = [...norm(p.en).matchAll(new RegExp(topic.match, 'gi'))][0];
  const tok = m[1], start = m.index + m[0].indexOf(tok);
  return { tok: tok.toLowerCase(), start, len: tok.length };
}

// Round-robin over answer tokens so each choice shows up; removes picked items from `pool`.
function spread(topic, pool, n) {
  const groups = new Map();
  for (const p of pool) { const k = focus(topic, p).tok; (groups.get(k) || groups.set(k, []).get(k)).push(p); }
  const out = [];
  while (out.length < n && [...groups.values()].some(g => g.length)) {
    for (const g of groups.values()) if (g.length && out.length < n) out.push(g.shift());
  }
  out.forEach(p => pool.splice(pool.indexOf(p), 1));
  return out;
}

function gap(topic, p, i) {
  const s = norm(p.en), f = focus(topic, p);
  return { id: `${topic.id}-g${i}`, type: 'gap', ...attr(p), prompt: s.slice(0, f.start) + '___' + s.slice(f.start + f.len), choices: seeded(topic.choices, p.id), answer: f.tok };
}

function order(p, i, topic) {
  const answer = norm(p.en), toks = answer.split(/\s+/);
  let sh = seeded(toks, p.id);
  for (let k = 1; sh.join(' ') === answer && k < 5; k++) sh = seeded(toks, p.id + k);
  return { id: `${topic.id}-o${i}`, type: 'order', ...attr(p), tokens: sh, answer };
}

// Returns null when the pool is too small.
function buildTopic(topic, all) {
  const pool = T.examplesFor(topic, all);
  const seen = new Set(), uniq = pool.filter(p => !seen.has(p.en) && seen.add(p.en));
  if (uniq.length < 8) return null;
  const gaps = spread(topic, uniq, 3);
  const examples = spread(topic, uniq, 5);
  const fits = p => { const w = p.en.split(/\s+/).length; return w >= 4 && w <= 14; };
  const ords = [...uniq.filter(fits), ...examples.filter(fits)].slice(0, 2); // short pools may reuse an example sentence
  if (gaps.length < 3 || examples.length < 5 || ords.length < 2) return null;
  const ex = [gap(topic, gaps[0], 1), order(ords[0], 1, topic), gap(topic, gaps[1], 2), order(ords[1], 2, topic), gap(topic, gaps[2], 3)];
  return {
    id: topic.id, level: topic.level, title: topic.title, rule: topic.rule, cefrjRef: topic.cefrjRef,
    examples: examples.sort((a, b) => a.id - b.id).map(p => ({ tatoebaId: p.id, en: p.en, vi: p.vi, viId: p.viId, author: p.author, viAuthor: p.viAuthor, license: p.license })),
    exercises: ex,
  };
}

module.exports = { buildTopic };

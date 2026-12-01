'use strict';
// Tatoeba exports (sentences CC BY 2.0 FR, some CC0). Parsers take text so tests can use inline rows.
const BAD = /\b(fuck\w*|shit\w*|sex\w*|porn\w*|rape\w*|kill\w*|suicid\w*|damn\w*|bitch\w*|nigg\w*|dick|whore|nazi\w*|murder\w*|drunk\w*|gun|guns|bomb\w*|terroris\w*|cancer|die|died|dead|death)\b/i;
const tsv = text => text.split(/\r?\n/).filter(Boolean).map(l => l.split('\t'));

// eng-vie_links: "engId<TAB>vieId" -> Map engId -> [vieId]
function parseLinks(text) {
  const m = new Map();
  for (const [a, b] of tsv(text)) if (a && b) (m.get(a) || m.set(a, []).get(a)).push(b);
  return m;
}

// sentences_detailed: "id lang text user added modified"; keep only wanted ids and rows with a named author.
function parseSentences(text, wanted) {
  const m = new Map();
  for (const [id, , sentence, user] of tsv(text)) {
    if (!wanted.has(id) || !sentence || !user || user === '\\N') continue;
    m.set(id, { id, text: sentence, author: user });
  }
  return m;
}

const parseIds = text => new Set(tsv(text).map(r => r[0]));
const words = s => s.trim().split(/\s+/).length;
const hash = id => (Number(id) * 2654435761) % 1000;

// Pairs of {en, vi} objects whose texts are usable: not too long, clean, with authors.
function pairs(links, eng, vie, cc0, maxWords) {
  const out = [];
  for (const [eid, vids] of links) {
    const en = eng.get(eid);
    if (!en || words(en.text) > maxWords || words(en.text) < 3 || BAD.test(en.text) || /[<>{}\[\]_]/.test(en.text)) continue;
    const vi = vids.map(v => vie.get(v)).find(v => v && words(v.text) <= maxWords * 2 + 2 && !/[<>{}\[\]]/.test(v.text));
    if (!vi) continue;
    out.push({ id: Number(eid), en: en.text, vi: vi.text, viId: Number(vi.id), author: en.author, viAuthor: vi.author,
      license: cc0.has(eid) ? 'CC0' : 'CC BY 2.0 FR' });
  }
  return out;
}

const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const norm = s => s.replace(/’/g, "'");

// Number of choice tokens in a sentence (closed-set topics); the exercise needs exactly one.
function countChoices(sentence, choices) {
  const alt = [...choices].sort((a, b) => b.length - a.length).map(esc).join('|');
  return (norm(sentence).match(new RegExp(`\\b(${alt})\\b`, 'gi')) || []).length;
}

// Candidates for a topic, best first (shortest near 7 words, hashed tie-break): exactly one regex hit and exactly one choice token.
function examplesFor(topic, all, limit = 80) {
  const re = new RegExp(topic.match, 'gi');
  const set = new Set(topic.choices);
  const hits = [];
  for (const p of all) {
    const s = norm(p.en);
    const found = [...s.matchAll(re)];
    if (found.length !== 1 || !set.has(found[0][1].toLowerCase()) || countChoices(s, topic.choices) !== 1) continue;
    hits.push({ p, score: Math.abs(words(p.en) - 7) * 1000 + hash(p.id) });
  }
  return hits.sort((a, b) => a.score - b.score).slice(0, limit).map(h => h.p);
}

// One short example per NGSL word among the first `top` ranks.
function wordExamples(all, index, top = 1000) {
  const best = new Map();
  for (const p of all) {
    if (words(p.en) > 8) continue;
    const seen = new Set();
    for (const raw of norm(p.en).toLowerCase().match(/[a-z']+/g) || []) {
      const h = index.get(raw);
      if (!h || h.rank > top || seen.has(h.head)) continue;
      seen.add(h.head);
      const score = words(p.en) * 10 + (h.exact ? 0 : 25) + (words(p.en) < 4 ? 20 : 0) + hash(p.id) / 100;
      if (!best.has(h.head) || best.get(h.head).score > score) best.set(h.head, { score, p });
    }
  }
  const out = {};
  for (const [w, { p }] of [...best].sort((a, b) => index.get(a[0]).rank - index.get(b[0]).rank)) {
    const { id, en, vi, viId, author, viAuthor, license } = p;
    out[w] = { id, en, vi, viId, author, viAuthor, license };
  }
  return out;
}

module.exports = { parseLinks, parseSentences, parseIds, pairs, countChoices, examplesFor, wordExamples, BAD };

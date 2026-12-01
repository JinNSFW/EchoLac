'use strict';
// npm run content:build — reproducible: downloads (cached) -> assets/data/learning/*.json. Raw files stay in .content-cache/.
const fs = require('node:fs');
const path = require('node:path');
const { ensureCache } = require('./fetch.cjs');
const { parseNgslRows, buildNgsl, ngslIndex } = require('./ngsl.cjs');
const T = require('./tatoeba.cjs');
const { TOPICS } = require('./topics.cjs');
const { buildTopic } = require('./grammar.cjs');

const OUT = path.join(__dirname, '..', '..', 'assets', 'data', 'learning');
const ROOT = path.join(__dirname, '..', '..');
const writeRoot = (rel, data) => { const f = path.join(ROOT, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(data)); };
const write = (rel, data) => { const f = path.join(OUT, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(data)); };

(async () => {
  const dir = await ensureCache();
  const rd = n => fs.readFileSync(path.join(dir, n), 'utf8');
  const ngslText = rd('ngsl.csv');
  const ngslStats = rd('ngsl-stats.csv'); // frequency rank; the teaching file is alphabetical
  write('ngsl.json', buildNgsl(ngslText, ngslStats));
  const ngIndex = ngslIndex(parseNgslRows(ngslText, ngslStats));

  const links = T.parseLinks(rd('eng-vie_links.tsv'));
  const vids = new Set([...links.values()].flat());
  const all = T.pairs(links, T.parseSentences(rd('eng_sentences_detailed.tsv'), new Set(links.keys())),
    T.parseSentences(rd('vie_sentences_detailed.tsv'), vids), T.parseIds(rd('eng_sentences_CC0.tsv')), 12);
  const allLong = T.pairs(links, T.parseSentences(rd('eng_sentences_detailed.tsv'), new Set(links.keys())),
    T.parseSentences(rd('vie_sentences_detailed.tsv'), vids), T.parseIds(rd('eng_sentences_CC0.tsv')), 16); // conditionals need longer sentences
  console.log('usable pairs', all.length, allLong.length);

  // cefrjRef must name real CEFR-J Grammar Profile items (the file is only read here, never shipped).
  const refs = new Set(rd('cefrj-grammar.csv').split(/\r?\n/).map(l => l.split(',')[0]));
  for (const t of TOPICS) if (!refs.has(t.cefrjRef)) throw new Error(t.id + ': unknown CEFR-J item ' + t.cefrjRef);

  const index = [];
  for (const t of TOPICS) {
    const data = buildTopic(t, t.long ? allLong : all);
    if (!data) { console.warn(t.id, 'too few usable sentences, topic dropped'); continue; }
    const file = `content/grammar/${t.level}/${t.id}.json`;
    writeRoot(file, data);
    index.push({ id: t.id, level: t.level, title: t.title, file });
    console.log(t.id, JSON.stringify(data).length, 'bytes');
  }
  writeRoot('content/grammar/index.json', index);
  const we = T.wordExamples(all, ngIndex, 1000);
  console.log('word examples', Object.keys(we).length);
  write('word-examples.json', we);
})().catch(e => { console.error(e.message); process.exit(1); });

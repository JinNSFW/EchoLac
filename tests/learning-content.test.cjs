const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { buildNgsl, parseNgslRows, ngslIndex } = require('../scripts/content/ngsl.cjs');
const T = require('../scripts/content/tatoeba.cjs');
const { TOPICS } = require('../scripts/content/topics.cjs');

const ROOT = path.join(__dirname, '..');
const DIR = path.join(ROOT, 'assets', 'data', 'learning');
const json = f => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
const jsonRoot = rel => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));

// Loader runs in a sandbox with window + a fetch that serves the real files; `files` overrides by requested url.
function loader(files = {}) {
  const win = {};
  const fetch = async url => {
    const real = path.join(ROOT, url);
    const body = url in files ? files[url] : fs.existsSync(real) ? JSON.parse(fs.readFileSync(real, 'utf8')) : undefined;
    return body === undefined ? { ok: false, json: async () => null } : { ok: true, json: async () => body };
  };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'data', 'learning-content.js'), 'utf8'), { window: win, fetch, URL, RegExp });
  return win;
}

test('NGSL parser: comments skipped, bands of 500, headword first', () => {
  const rows = ['# c', 'a,an', 'abandon,abandons,abandoned', '', 'zone,zones'].join('\n');
  assert.deepEqual(buildNgsl(rows).bands[0].words, [{ w: 'a', rank: 1 }, { w: 'abandon', rank: 2 }, { w: 'zone', rank: 3 }]);
  const many = Array.from({ length: 1001 }, (_, i) => 'w' + i).join('\n');
  assert.deepEqual(buildNgsl(many).bands.map(b => b.id), ['1-500', '501-1000', '1001-1001']);
  assert.equal(ngslIndex(parseNgslRows(rows)).get('abandoned').head, 'abandon');
  // Rank follows the stats file, not the alphabetical teaching list.
  const stats = 'Lemma,SFI Rank,SFI\nzone,1,80\na,2,79\n';
  assert.deepEqual(buildNgsl(rows, stats).bands[0].words.map(w => w.w), ['zone', 'a', 'abandon']);
});

test('Tatoeba parsers and example picking on inline rows', () => {
  const links = T.parseLinks('1\t10\n2\t20\n3\t30');
  const eng = T.parseSentences('1\teng\tShe has a cat.\tann\t\\N\t\\N\n2\teng\tHe have it.\t\\N\t\\N\t\\N\n3\teng\tI have a cat and a dog.\tbob\t\\N\t\\N', new Set(links.keys()));
  assert.equal(eng.size, 2); // row 2 has no author
  const vie = T.parseSentences('10\tvie\tCô ấy có một con mèo.\tlan\t\\N\t\\N\n30\tvie\tTôi có mèo.\tlan\t\\N\t\\N', new Set(['10', '30']));
  const all = T.pairs(links, eng, vie, T.parseIds('1\teng\tShe has a cat.\t2019'), 12);
  assert.deepEqual(all.map(p => [p.id, p.license]), [[1, 'CC0'], [3, 'CC BY 2.0 FR']]);
  assert.deepEqual(T.examplesFor(TOPICS.find(t => t.id === 'have-has'), all).map(e => e.id).sort(), [1, 3]);
  assert.deepEqual(T.examplesFor(TOPICS.find(t => t.id === 'a-an'), all).map(e => e.id), [1]); // sentence 3 has two "a"
  assert.equal(T.countChoices("I can't, you can", ['can', "can't"]), 2);
});

test('grammar index: levels A1-B2, A2 comparatives present, files exist and match', () => {
  const idx = jsonRoot('content/grammar/index.json');
  assert.ok(idx.length >= 20);
  const levels = new Set(idx.map(e => e.level));
  for (const l of ['A1', 'A2', 'B1', 'B2']) assert.ok(levels.has(l), l);
  assert.equal(idx.find(e => e.id === 'comparative-than')?.level, 'A2'); // AC-3: A2 -> comparatives
  for (const e of idx) {
    assert.equal(e.file, `content/grammar/${e.level}/${e.id}.json`);
    assert.ok(e.title.vi && e.title.en);
    assert.ok(fs.existsSync(path.join(ROOT, e.file)), e.file);
  }
  assert.equal(new Set(idx.map(e => e.id)).size, idx.length);
  assert.equal(idx.length, TOPICS.length);
});

test('every topic: rule, 5 examples with authors, 5 exercises (gap+order), <= 30 KB', () => {
  for (const e of jsonRoot('content/grammar/index.json')) {
    assert.ok(fs.statSync(path.join(ROOT, e.file)).size <= 30 * 1024, e.id);
    const d = jsonRoot(e.file);
    assert.deepEqual([d.id, d.level, d.title], [e.id, e.level, e.title]);
    assert.ok(d.cefrjRef && d.rule.vi.length > 20 && d.rule.en.length > 20 && d.rule.vi.split('\n').length <= 3, e.id);
    assert.equal(d.examples.length, 5, e.id);
    for (const x of d.examples) {
      assert.ok(['CC BY 2.0 FR', 'CC0'].includes(x.license) && x.tatoebaId && x.author && x.viAuthor && x.viId && x.vi && x.en, e.id);
    }
    assert.equal(d.exercises.length, 5, e.id);
    assert.deepEqual([...new Set(d.exercises.map(x => x.type))].sort(), ['gap', 'order'], e.id);
    for (const x of d.exercises) {
      assert.ok(x.tatoebaId && x.author && x.id, e.id);
      if (x.type === 'gap') {
        assert.equal(x.prompt.split('___').length, 2, x.id);
        assert.ok(x.choices.length >= 2 && x.choices.includes(x.answer), x.id);
      } else {
        assert.deepEqual([...x.tokens].sort(), x.answer.split(/\s+/).sort(), x.id);
        assert.notEqual(x.tokens.join(' '), x.answer, x.id);
      }
    }
  }
});

test('comparatives gap choices read naturally (no "more strong")', () => {
  const d = jsonRoot('content/grammar/A2/comparative-than.json');
  for (const x of d.exercises.filter(e => e.type === 'gap')) assert.deepEqual([...x.choices].sort(), ['as', 'than', 'then']);
  assert.doesNotMatch(JSON.stringify(d), /more (strong|old|small|young|tall)\b/);
});

test('loader: ok data, invalid rows dropped, errors coded, cached', async () => {
  const w = loader();
  assert.equal((await w.loadNgsl()).ok, true);
  const idx = await w.loadGrammarIndex();
  assert.ok(idx.ok && idx.data.length >= 20);
  const topic = await w.loadGrammarTopic('comparative-than');
  assert.ok(topic.ok && topic.data.examples.length === 5 && topic.data.exercises.length === 5);
  assert.equal((await w.loadGrammarTopic('nope')).code, 'NOT_FOUND');
  assert.equal((await w.loadGrammarTopic('../x')).code, 'NOT_FOUND');
  assert.equal((await w.loadSources()).ok, true);
  assert.equal(w.loadExamples, undefined);
  assert.equal(w.makeChoiceExercise, undefined);
  const good = { id: 5, en: 'I have it.', vi: 'Tôi có nó.', viId: 6, author: 'a', viAuthor: 'b', license: 'CC0' };
  const A = 'assets/data/learning/';
  const w2 = loader({ [A + 'word-examples.json']: { ok: good, bad: { en: 'x' } }, [A + 'ngsl.json']: { bands: 'x' } });
  assert.deepEqual(Object.keys((await w2.loadWordExamples()).data), ['ok']);
  assert.equal((await w2.loadNgsl()).code, 'INVALID_DATA');
  assert.equal(w2.tatoebaUrl(77), 'https://tatoeba.org/en/sentences/show/77');
  assert.equal((await loader({ 'content/grammar/index.json': 1 }).loadGrammarIndex()).code, 'INVALID_DATA');
  const entry = { id: 'a-an', level: 'A1', title: { vi: 'a', en: 'a' }, file: 'content/grammar/A1/a-an.json' };
  const w5 = loader({ 'content/grammar/index.json': [entry], [entry.file]: { id: 'a-an' } });
  assert.equal((await w5.loadGrammarTopic('a-an')).code, 'INVALID_DATA');
  const w6 = loader({ 'content/grammar/index.json': [{ ...entry, file: 'content/grammar/A1/missing.json' }].map(e => ({ ...e, id: 'missing', file: 'content/grammar/A1/missing.json' })) });
  assert.equal((await w6.loadGrammarTopic('missing')).code, 'UNAVAILABLE');
});

test('ngslLevel returns band labels after loadNgsl', async () => {
  const w = loader();
  assert.equal(w.ngslLevel('the'), null); // not loaded yet
  await w.loadNgsl();
  assert.equal(w.ngslLevel('About'), 'NGSL 1–500');
  assert.equal(w.ngslLevel('zzzxxy'), null);
  assert.equal(w.ngslLevel(''), null);
});

test('sources.json schema and size budget', () => {
  const rows = json('sources.json');
  for (const s of rows) {
    assert.ok(s.id && s.name && s.license && s.checkedOn === '2026-12-01' && s.usedFor.vi && s.usedFor.en, s.id);
    assert.ok(['used', 'dropped', 'skipped'].includes(s.status));
    if (s.status === 'used') { assert.match(s.licenseUrl, /^https:\/\//); assert.match(s.url, /^https:\/\//); }
    else assert.ok(s.reason?.vi && s.reason?.en, s.id);
  }
  const lt = rows.find(s => s.id === 'languagetool');
  assert.equal(lt.status, 'used');
  assert.ok(lt.note.vi.includes('phi thương mại') && lt.note.en);
  for (const id of ['wikipedia', 'wikivoyage', 'wikibooks-grammar']) assert.ok(!rows.some(s => s.id === id), id);
  for (const id of ['cefrj', 'tatoeba', 'ngsl', 'wiktionary-dictionaryapi', 'cmudict']) assert.equal(rows.find(s => s.id === id)?.status, 'used', id);
  let total = 0;
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).forEach(e => { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else total += fs.statSync(p).size; });
  walk(DIR);
  walk(path.join(ROOT, 'content', 'grammar'));
  assert.ok(total <= 450 * 1024, `learning data is ${total} bytes`);
  assert.ok(rows.some(s => s.id === json('ngsl.json').sourceId && s.status === 'used'));
});

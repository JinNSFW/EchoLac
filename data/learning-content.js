'use strict';
// Loaders for bundled learning content (NGSL, grammar topics under content/grammar/, Tatoeba word examples, sources). Owner: data agent.
// Every loader resolves to {ok:true,data} | {ok:false,code:'UNAVAILABLE'|'INVALID_DATA'|'NOT_FOUND'}; loadGrammarTopic may add NOT_FOUND; results are cached in memory.
(function () {
  const BASE = 'assets/data/learning/';
  const cache = new Map();
  const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
  const str = v => typeof v === 'string' && v.trim() !== '';
  const num = v => Number.isInteger(v) && v > 0;

  const okEx = e => isObj(e) && num(e.id) && str(e.en) && str(e.vi) && num(e.viId) && str(e.author) && str(e.viAuthor) && ['CC BY 2.0 FR', 'CC0'].includes(e.license);
  const LEVELS = ['A1', 'A2', 'B1', 'B2'];
  const bi = v => isObj(v) && str(v.vi) && str(v.en);
  const okIdx = e => isObj(e) && /^[a-z0-9-]+$/.test(e.id || '') && LEVELS.includes(e.level) && bi(e.title)
    && e.file === `content/grammar/${e.level}/${e.id}.json`;
  const okGrammarEx = e => isObj(e) && num(e.tatoebaId) && str(e.en) && str(e.vi) && num(e.viId) && str(e.author) && str(e.viAuthor) && ['CC BY 2.0 FR', 'CC0'].includes(e.license);
  const okExercise = x => isObj(x) && str(x.id) && num(x.tatoebaId) && str(x.author) && str(x.answer) && (
    (x.type === 'gap' && str(x.prompt) && x.prompt.includes('___') && Array.isArray(x.choices) && x.choices.length >= 2 && x.choices.every(str) && x.choices.includes(x.answer))
    || (x.type === 'order' && Array.isArray(x.tokens) && x.tokens.length >= 2 && x.tokens.every(str)));
  const okTopic = t => isObj(t) && /^[a-z0-9-]+$/.test(t.id || '') && LEVELS.includes(t.level) && bi(t.title) && bi(t.rule) && str(t.cefrjRef)
    && Array.isArray(t.examples) && t.examples.length >= 1 && t.examples.every(okGrammarEx) && Array.isArray(t.exercises) && t.exercises.length >= 1 && t.exercises.every(okExercise);
  const okSource = s => isObj(s) && str(s.id) && str(s.name) && str(s.license) && str(s.url) && ['used', 'dropped', 'skipped'].includes(s.status);

  const VALIDATE = {
    'ngsl.json': d => {
      if (!isObj(d) || !Array.isArray(d.bands)) return null;
      const bands = d.bands.map(b => isObj(b) && str(b.id) && Array.isArray(b.words)
        ? { ...b, words: b.words.filter(w => isObj(w) && str(w.w) && num(w.rank)) } : null).filter(b => b && b.words.length);
      return bands.length ? { ...d, bands } : null;
    },
    'word-examples.json': d => {
      if (!isObj(d)) return null;
      const out = {};
      for (const [w, e] of Object.entries(d)) if (okEx(e)) out[w] = e;
      return Object.keys(out).length ? out : null;
    },
    'sources.json': d => { const rows = Array.isArray(d) ? d.filter(okSource) : []; return rows.length ? rows : null; },
  };
  const grammarIndex = d => { const rows = Array.isArray(d) ? d.filter(okIdx) : []; return rows.length ? rows : null; };

  function load(file, validate, base = BASE) {
    if (!cache.has(base + file)) {
      cache.set(base + file, (async () => {
        let raw;
        try {
          const r = await fetch(base + file);
          if (!r.ok) return { ok: false, code: 'UNAVAILABLE' };
          raw = await r.json();
        } catch (e) { return { ok: false, code: 'UNAVAILABLE' }; }
        const data = validate(raw);
        return data ? { ok: true, data } : { ok: false, code: 'INVALID_DATA' };
      })().then(res => { if (!res.ok) cache.delete(base + file); return res; }));
    }
    return cache.get(base + file);
  }

  let ngslData = null, bandOf = null;
  const loadNgsl = () => load('ngsl.json', VALIDATE['ngsl.json']).then(res => { if (res.ok) ngslData = res.data; return res; });
  const loadWordExamples = () => load('word-examples.json', VALIDATE['word-examples.json']);
  const loadSources = () => load('sources.json', VALIDATE['sources.json']);
  const loadGrammarIndex = () => load('content/grammar/index.json', grammarIndex, '');
  async function loadGrammarTopic(id) {
    const idx = await loadGrammarIndex();
    if (!idx.ok) return idx;
    const entry = idx.data.find(e => e.id === id);
    if (!entry) return { ok: false, code: 'NOT_FOUND' };
    const res = await load(entry.file, d => (okTopic(d) && d.id === entry.id && d.level === entry.level ? d : null), '');
    return res;
  }

  // 'NGSL 1–500' style band of a headword (after loadNgsl resolved ok), or null.
  function ngslLevel(word) {
    if (!ngslData) return null;
    if (!bandOf) {
      bandOf = new Map();
      for (const b of ngslData.bands) for (const w of b.words) if (!bandOf.has(w.w)) bandOf.set(w.w, `NGSL ${b.from}–${b.to}`);
    }
    return bandOf.get(String(word || '').trim().toLowerCase()) || null;
  }

  const tatoebaUrl = id => `https://tatoeba.org/en/sentences/show/${encodeURIComponent(Number(id))}`;

  window.loadNgsl = loadNgsl; window.ngslLevel = ngslLevel; window.loadGrammarIndex = loadGrammarIndex; window.loadGrammarTopic = loadGrammarTopic;
  window.loadWordExamples = loadWordExamples; window.loadSources = loadSources; window.tatoebaUrl = tatoebaUrl;
})();

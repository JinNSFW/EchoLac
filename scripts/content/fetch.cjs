'use strict';
// Downloads raw source files into .content-cache/ (gitignored, never committed). Official hosts only, https only.
const fs = require('node:fs');
const path = require('node:path');
const https = require('node:https');
const { spawnSync } = require('node:child_process');

const CACHE = path.join(__dirname, '..', '..', '.content-cache');
const TAT = 'https://downloads.tatoeba.org/exports/per_language/';
const FILES = {
  'ngsl.csv': 'https://www.newgeneralservicelist.com/s/NGSL_12_lemmatized_for_teaching.csv',
  'ngsl-stats.csv': 'https://www.newgeneralservicelist.com/s/NGSL_12_stats.csv',
  'cefrj-grammar.csv': 'https://raw.githubusercontent.com/openlanguageprofiles/olp-en-cefrj/master/cefrj-grammar-profile-20180315.csv',
  'eng_sentences_detailed.tsv': TAT + 'eng/eng_sentences_detailed.tsv.bz2',
  'vie_sentences_detailed.tsv': TAT + 'vie/vie_sentences_detailed.tsv.bz2',
  'eng-vie_links.tsv': TAT + 'eng/eng-vie_links.tsv.bz2',
  'eng_sentences_CC0.tsv': TAT + 'eng/eng_sentences_CC0.tsv.bz2',
};
const HOSTS = new Set(['downloads.tatoeba.org', 'www.newgeneralservicelist.com', 'raw.githubusercontent.com']);

function get(url, hops = 0) {
  const u = new URL(url);
  if (u.protocol !== 'https:' || !HOSTS.has(u.hostname)) return Promise.reject(new Error('host not allowed: ' + u.hostname));
  return new Promise((resolve, reject) => https.get(u, { headers: { 'User-Agent': 'content-build/1.0' } }, res => {
    if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && hops < 3) return resolve(get(new URL(res.headers.location, u).href, hops + 1));
    if (res.statusCode !== 200) return reject(new Error(`${url} -> HTTP ${res.statusCode}`));
    const chunks = [];
    res.on('data', c => chunks.push(c)).on('end', () => resolve(Buffer.concat(chunks))).on('error', reject);
  }).on('error', reject));
}

async function ensureCache() {
  fs.mkdirSync(CACHE, { recursive: true });
  for (const [name, url] of Object.entries(FILES)) {
    const file = path.join(CACHE, name);
    if (fs.existsSync(file) && fs.statSync(file).size > 0) continue;
    let buf = await get(url);
    if (url.endsWith('.bz2')) {
      const r = spawnSync('bzip2', ['-dc'], { input: buf, maxBuffer: 1 << 30 });
      if (r.status !== 0) throw new Error('bzip2 failed (is bzip2 installed?) for ' + name);
      buf = r.stdout;
    }
    fs.writeFileSync(file, buf);
    console.log('downloaded', name, buf.length);
  }
  return CACHE;
}

module.exports = { ensureCache, CACHE, FILES, get };

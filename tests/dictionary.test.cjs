const { test } = require('node:test');
const assert = require('node:assert/strict');
const { runtime } = require('./helpers/runtime.cjs');

test('real-voice recording follows the chosen accent and skips unplayable files', () => {
  const app = runtime();
  app.run(`var entries = [{ phonetics: [
    { audio: '' },
    { audio: 'https://api.dictionaryapi.dev/media/pronunciations/en/bridge-uk.mp3' },
    { audio: 'https://api.dictionaryapi.dev/media/pronunciations/en/bridge-us.mp3' },
    { audio: 'https://upload.wikimedia.org/x/bridge.ogg' },
  ] }];`);
  assert.equal(app.run("pickRecording(entries, 'en-US')"), 'https://api.dictionaryapi.dev/media/pronunciations/en/bridge-us.mp3');
  assert.equal(app.run("pickRecording(entries, 'en-GB')"), 'https://api.dictionaryapi.dev/media/pronunciations/en/bridge-uk.mp3');
  assert.equal(app.run("pickRecording(entries, 'en-IN')"), 'https://api.dictionaryapi.dev/media/pronunciations/en/bridge-uk.mp3');
  assert.equal(app.run("pickRecording({ title: 'No Definitions Found' }, 'en-US')"), null);
  assert.equal(app.run("pickRecording([{ phonetics: [{ audio: 'http://x/a.mp3' }] }], 'en-US')"), null);
});

test('dictionary lookup validates input and maps API results to states', async () => {
  const app = runtime();
  assert.equal(app.run("cleanWord('  ice   cream ')"), 'ice cream');
  for (const bad of ['', '   ', '123', '<b>', 'a'.repeat(41), 'x;y']) assert.equal(await app.run(`lookupWord(${JSON.stringify(bad)})`).then(r => r.status), 'invalid');
  app.run("globalThis.fetch = async () => ({ status: 404, ok: false })");
  assert.equal((await app.run("lookupWord('zzqx')")).status, 'notfound');
  app.run("globalThis.fetch = async () => { throw new Error('offline'); }");
  assert.equal((await app.run("lookupWord('bridge')")).status, 'error');
  app.run("globalThis.fetch = async () => ({ status: 200, ok: true, json: async () => [{ word: 'bridge<i>', meanings: [{ partOfSpeech: 'noun', definitions: [{ definition: 'a <b>structure</b>' }] }] }] })");
  const html = app.run("dictResultHtml(" + JSON.stringify(await app.run("lookupWord('bridge')")) + ")");
  assert.match(html, /bridge&lt;i&gt;/);
  assert.doesNotMatch(html, /<b>structure/);
});

test('error radar draws from real scores and says so when there are none', () => {
  const app = runtime();
  app.run("S.scores = {}");
  assert.match(app.run("VIEWS.radar.render()"), /Chưa có điểm kỹ năng|No skill scores yet/);
  assert.doesNotMatch(app.run("VIEWS.radar.render()"), /class="radar-wrap"/);
  app.run("S.scores = { pron: 70 }");
  assert.match(app.run("VIEWS.radar.render()"), /class="radar-wrap"/);
});

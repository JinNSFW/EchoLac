const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { runtime } = require('./helpers/runtime.cjs');

const ROOT = path.join(__dirname, '..');
const ALLOWED = ['CC0', 'Public Domain', 'CC BY', 'CC BY-SA'];
// Discover places seeded in supabase 0003. apec-park has no Commons photo yet (none found 2026-11-30): its image
// stays unsourced and must not ship until a Commons photo replaces it; dragon-carp is a camera-model label, not a Discover place.
// The owner supplied these four photos on 2026-12-01 without a recorded source and chose to ship them (owner's rights risk).
const PENDING = ['apec-park', 'covered-bridge', 'hoi-an-ancient-town', 'marble-mountains', 'han-market'];
const PLACES = ['dragon-bridge', 'covered-bridge', 'hoi-an-ancient-town', 'marble-mountains', 'han-market', 'han-river-bridge', 'apec-park', 'linh-ung-lady-buddha'];

test('every Discover place has a local image; sourced ones carry Commons author, licence, file page and date', () => {
  const locs = JSON.parse(runtime().run('JSON.stringify(LOCS)'));
  for (const id of PLACES) {
    const ref = locs.find(l => l.id === id)?.referenceImages?.[0];
    assert.ok(ref, `${id}: no referenceImages`);
    assert.ok(fs.existsSync(path.join(ROOT, ref.url)), `${id}: ${ref.url} missing`);
    if (PENDING.includes(id)) continue;
    assert.ok(ref.author, `${id}: author`);
    assert.ok(ALLOWED.some(a => ref.license === a || ref.license.startsWith(a + ' ')), `${id}: licence ${ref.license}`);
    assert.ok(!/\b(NC|ND)\b/.test(ref.license), `${id}: NC/ND licence`);
    assert.match(ref.commonsUrl, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/, `${id}: commonsUrl`);
    assert.match(ref.retrieved, /^\d{4}-\d{2}-\d{2}$/, `${id}: retrieved`);
    assert.ok(fs.statSync(path.join(ROOT, ref.url)).size <= 120 * 1024, `${id}: image over 120 KB`);
  }
});

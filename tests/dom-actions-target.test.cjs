const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// lib/dom-actions.js listens on document, so in a data-* handler event.currentTarget is document, not the element.
// That silently broke "Bật nhắc học" (v21–v24). Handlers must take the element from their last argument instead.
test('delegated data-* handlers never read event.currentTarget', () => {
  const root = path.join(__dirname, '..');
  const allowed = new Set(['lib/pron/ui.js']); // uses its own addEventListener, where currentTarget is the button
  const hits = [];
  for (const dir of ['components', 'pages', 'lib']) {
    const walk = d => fs.readdirSync(d, { withFileTypes: true }).forEach(f => {
      const p = path.join(d, f.name);
      if (f.isDirectory()) return walk(p);
      const rel = path.relative(root, p).split(path.sep).join('/');
      if (!rel.endsWith('.js') || allowed.has(rel)) return;
      fs.readFileSync(p, 'utf8').split('\n').forEach((line, i) => {
        if (/\.currentTarget\b/.test(line.replace(/\/\/.*$/, ''))) hits.push(`${rel}:${i + 1}`);
      });
    });
    walk(path.join(root, dir));
  }
  assert.deepEqual(hits, []);
});

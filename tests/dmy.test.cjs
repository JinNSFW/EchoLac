const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Dates are shown and typed as dd/mm/yyyy hh:mm in Vietnam time, in the app and the admin page (owner, 02/12/2026).
const load = file => {
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8').replace(/^'use strict';/, '')
    + ';this.dmy = dmy; this.parseDmy = parseDmy;', ctx);
  return ctx;
};

test('app: dd/mm/yyyy display and strict parsing in Vietnam time', () => {
  const { dmy, parseDmy } = load('lib/helpers.js');
  assert.equal(parseDmy('15/12/2026 09:05'), '2026-12-15T09:05:00+07:00');
  assert.equal(dmy('2026-12-15T02:05:00Z', true), '15/12/2026 09:05');
  assert.equal(dmy('2026-12-15T02:05:00Z'), '15/12/2026');
  for (const bad of ['31/02/2026 09:00', '15/12/2026', '2026-12-15 09:00', '15/13/2026 09:00', '15/12/2026 24:00']) assert.equal(parseDmy(bad), '', bad);
});

test('admin: same format, parsed to an ISO instant', () => {
  const { dmy, parseDmy } = load('admin/views.js');
  assert.equal(dmy('2026-12-15T02:05:00Z'), '15/12/2026 09:05');
  assert.equal(parseDmy('15/12/2026 09:05'), '2026-12-15T02:05:00.000Z');
  assert.equal(parseDmy('31/02/2026 09:00'), '');
});

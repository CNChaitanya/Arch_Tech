// ─── AI Assist §6 · Parser tests ─────────────────────────────────────────
//
// Run with:  node --test packages/web/src/ai/parser.test.js
//
// These tests document the grammar as much as they verify it. Each `t.test`
// is one example command → expected structured Command shape. Adding a new
// natural-language pattern? Add a case here in the same commit.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { parseCommand, parseLength, parsePercent, commands } from './parser.js';

test('parser: resize room bigger by percent', () => {
  const c = parseCommand('make the kitchen 20% bigger');
  assert.equal(c.kind, 'resize');
  assert.equal(c.target, 'kitchen');
  assert.equal(c.delta, 20);
});

test('parser: shrink room by percent', () => {
  const c = parseCommand('shrink the bedroom by 15%');
  assert.equal(c.kind, 'resize');
  assert.equal(c.target, 'bedroom');
  assert.equal(c.delta, -15);
});

test('parser: make ... smaller ("make the office 10% smaller")', () => {
  const c = parseCommand('make the office 10% smaller');
  assert.equal(c.kind, 'resize');
  assert.equal(c.target, 'office');
  assert.equal(c.delta, -10);
});

test('parser: rename currently-selected room', () => {
  const c = parseCommand('rename this room Bedroom');
  assert.equal(c.kind, 'rename');
  assert.equal(c.target, '__selected__');
  assert.equal(c.label, 'Bedroom');
});

test('parser: rename named room to <label>', () => {
  const c = parseCommand('rename kitchen to Dining');
  assert.equal(c.kind, 'rename');
  assert.equal(c.target, 'kitchen');
  assert.equal(c.label, 'Dining');
});

test('parser: label the room X (label-verb alias)', () => {
  const c = parseCommand('label the room Master Bedroom');
  assert.equal(c.kind, 'rename');
  assert.equal(c.target, '__selected__');
  assert.equal(c.label, 'Master Bedroom');
});

test('parser: add opening by direction', () => {
  const c = parseCommand('add a window to the south wall');
  assert.equal(c.kind, 'add_opening');
  assert.equal(c.opening, 'window');
  assert.deepEqual(c.wallRef, { direction: 'south' });
});

test('parser: add opening by numeric wall reference', () => {
  const c = parseCommand('put a door on wall 3');
  assert.equal(c.kind, 'add_opening');
  assert.equal(c.opening, 'door');
  // Panel is 1-indexed for humans; parser converts to 0-based.
  assert.deepEqual(c.wallRef, { index: 2 });
});

test('parser: wall height with feet+inches literal', () => {
  const c = parseCommand("set wall height to 9'6\"");
  assert.equal(c.kind, 'wall_height');
  assert.equal(c.length.unit, 'ft');
  assert.ok(Math.abs(c.length.value - 9.5) < 1e-6);
});

test('parser: raise ceiling metric', () => {
  const c = parseCommand('raise ceiling to 3m');
  assert.equal(c.kind, 'wall_height');
  assert.deepEqual(c.length, { value: 3, unit: 'm' });
});

test('parser: material change (make the walls sage)', () => {
  const c = parseCommand('make the walls sage');
  assert.equal(c.kind, 'material');
  assert.equal(c.surface, 'wall');
  assert.equal(c.material, 'sage');
});

test('parser: material change (floor to oak, short form)', () => {
  const c = parseCommand('floor to oak');
  assert.equal(c.kind, 'material');
  assert.equal(c.surface, 'floor');
  assert.equal(c.material, 'oak');
});

test('parser: remove the last window', () => {
  const c = parseCommand('remove the last window');
  assert.equal(c.kind, 'delete_opening');
  assert.equal(c.opening, 'window');
});

test('parser: help', () => {
  assert.equal(parseCommand('help').kind, 'help');
  assert.equal(parseCommand('?').kind, 'help');
});

test('parser: unknown falls back gracefully', () => {
  const c = parseCommand('please add a hot tub and dance floor');
  assert.equal(c.kind, 'unknown');
  assert.equal(c.raw, 'please add a hot tub and dance floor');
});

test('parser: empty input returns null', () => {
  assert.equal(parseCommand(''), null);
  assert.equal(parseCommand('   '), null);
});

test('parseLength: numeric formats', () => {
  assert.deepEqual(parseLength('10 feet'), { value: 10, unit: 'ft' });
  assert.deepEqual(parseLength("9'"), { value: 9, unit: 'ft' });
  assert.deepEqual(parseLength('2.5m'), { value: 2.5, unit: 'm' });
  assert.deepEqual(parseLength('9'), { value: 9, unit: null });
  assert.equal(parseLength('lots'), null);
});

test('parsePercent: numeric formats', () => {
  assert.equal(parsePercent('20%'), 20);
  assert.equal(parsePercent('15 percent'), 15);
  assert.equal(parsePercent('7.5'), 7.5);
  assert.equal(parsePercent('a bunch'), null);
});

test('commands export documents every grammar entry with an example', () => {
  assert.ok(commands.length >= 6, 'need at least the six documented rules');
  for (const c of commands) {
    assert.ok(c.pattern && c.help && c.example, 'each command needs pattern/help/example');
    // Every example must parse to something other than 'unknown'.
    const parsed = parseCommand(c.example);
    assert.ok(parsed && parsed.kind !== 'unknown',
      `example "${c.example}" should parse cleanly (got ${JSON.stringify(parsed)})`);
  }
});

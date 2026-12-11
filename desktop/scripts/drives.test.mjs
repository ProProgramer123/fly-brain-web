import test from 'node:test';
import assert from 'node:assert/strict';
import { readDrives, KeyEngine, resolveConflicts, defaultProfile, codeToVk, vkName, sanitizeProfile, STOP_VK } from '../ui/drives.js';

test('drive levels come from the motor readout', () => {
  const l = readDrives({ cmd: { v: 0.5, turn: 0.3 }, flying: false });
  assert.equal(l.forward, 0.5);
  assert.equal(l.backward, 0);
  assert.ok(Math.abs(l.left - 0.5) < 1e-9);
  assert.equal(l.right, 0);
  assert.equal(readDrives({ cmd: { v: -0.35 } }).backward, 1);
  assert.equal(readDrives({ cmd: {}, flying: true }).flight, 1);
  assert.deepEqual(Object.values(readDrives(null)), [0, 0, 0, 0, 0, 0]);
});

test('keys press past the threshold and hold until the release level', () => {
  const e = new KeyEngine(), p = defaultProfile();
  const at = v => [...e.update({ forward: v }, p)];
  assert.deepEqual(at(0.1), []);
  assert.deepEqual(at(0.25), [0x57]);
  assert.deepEqual(at(0.1), [0x57]);   // above release (0.08): still held
  assert.deepEqual(at(0.05), []);
});

test('disabled mappings never press', () => {
  const e = new KeyEngine(), p = defaultProfile();
  p.forward.on = false;
  assert.deepEqual([...e.update({ forward: 1 }, p)], []);
});

test('opposing drives cancel', () => {
  const l = resolveConflicts({ forward: 0.4, backward: 0.6, left: 0.5, right: 0.2 });
  assert.equal(l.forward, 0); assert.equal(l.backward, 0.6); assert.equal(l.left, 0.5); assert.equal(l.right, 0);
});

test('key codes map to Windows virtual keys, and F8 is reserved', () => {
  assert.equal(codeToVk('KeyW'), 0x57);
  assert.equal(codeToVk('Space'), 0x20);
  assert.equal(codeToVk('ArrowUp'), 0x26);
  assert.equal(codeToVk('Digit3'), 0x33);
  assert.equal(codeToVk('F8'), 0);
  assert.equal(codeToVk('F9'), 0x78);
  assert.equal(vkName(0x57), 'W');
  assert.equal(vkName(0x25), '←');
  assert.equal(vkName(1), 'Left click');
});

test('imported profiles are validated', () => {
  const p = sanitizeProfile({ forward: { key: STOP_VK, press: 5, release: 9 }, left: { key: 0x51, press: 0.3, release: 0.1, on: false }, bogus: 1 });
  assert.equal(p.forward.key, 0x57);
  assert.equal(p.forward.press, 1);
  assert.equal(p.forward.release, 1);
  assert.deepEqual(p.left, { key: 0x51, press: 0.3, release: 0.1, on: false });
  assert.deepEqual(sanitizeProfile('nope'), defaultProfile());
});

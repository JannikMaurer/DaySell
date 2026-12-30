// Der Ton zum Timer: Stille in der richtigen Länge, danach die Glocke.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ROUNDS, TAIL, bell, hold, track } from '../src/sound';

test('Ton: gültige Datei, genau so lange still wie der Timer', () => {
  for (const sec of [30, 60, 600, 1500, 3600]) {
    const parts = track(sec), all = Buffer.concat(parts), n = all.readUInt32LE(40);
    assert.equal(all.toString('latin1', 0, 4) + all.toString('latin1', 8, 16) + all.toString('latin1', 36, 40), 'RIFFWAVEfmt data');
    assert.equal(all.length, 44 + n); assert.equal(all.readUInt32LE(4), all.length - 8); assert.equal(all.readUInt32LE(24), 8000); assert.equal(all.readUInt16LE(34), 8);
    assert.ok(Math.abs(n / 8000 - sec - TAIL) < 0.01, `${sec}: ${n / 8000}`);
    const start = all.subarray(44).findIndex((x) => Math.abs(x - 128) > 1); assert.ok(start >= sec * 8000 && start < sec * 8000 + 80, 'läutet genau am Ende');
    assert.ok(new Set(parts.map((p) => p.buffer)).size <= 4, 'dasselbe Stück Stille wird wiederverwendet');
  }
});
test('Glocke: hörbar, ohne Übersteuern, klingt aus', () => {
  const b = bell(), top = Math.max(...b), low = Math.min(...b); assert.ok(top > 215 && top < 250 && low > 5 && low < 40, `${low} bis ${top}`);
  assert.ok(Math.max(...b.slice(-400).map((x) => Math.abs(x - 128))) <= 2, 'am Ende still'); assert.ok(ROUNDS >= 2);
});
test('Wache: eine Minute, die sich ohne Knacken wiederholt und nicht ganz still ist', () => {
  const all = Buffer.concat(hold()).subarray(44); assert.equal(all.length, 480_000); assert.equal(all[0], 128); assert.equal(all.at(-1), 128);
  assert.ok(all.every((x) => Math.abs(x - 128) <= 1)); assert.ok(all.some((x) => x !== 128)); assert.equal(all.reduce((a, x) => a + x - 128, 0), 0);
});

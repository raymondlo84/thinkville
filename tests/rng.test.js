import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RNG } from '../src/core/rng.js';

test('RNG: same seed produces the same sequence', () => {
  const a = new RNG(42);
  const b = new RNG(42);
  for (let i = 0; i < 100; i++) assert.equal(a.next(), b.next());
});

test('RNG: different seeds diverge', () => {
  const a = new RNG(1);
  const b = new RNG(2);
  let same = 0;
  for (let i = 0; i < 50; i++) if (a.next() === b.next()) same++;
  assert.ok(same < 5, 'seeds should diverge quickly');
});

test('RNG: next() stays in [0, 1)', () => {
  const r = new RNG(7);
  for (let i = 0; i < 1000; i++) {
    const v = r.next();
    assert.ok(v >= 0 && v < 1, `out of range: ${v}`);
  }
});

test('RNG: range/int respect bounds', () => {
  const r = new RNG(99);
  for (let i = 0; i < 500; i++) {
    const f = r.range(-3, 5);
    assert.ok(f >= -3 && f < 5);
    const n = r.int(2, 4);
    assert.ok(Number.isInteger(n) && n >= 2 && n <= 4);
  }
});

test('RNG: pick throws on empty array, never returns undefined otherwise', () => {
  const r = new RNG(5);
  assert.throws(() => r.pick([]));
  for (let i = 0; i < 100; i++) assert.ok(['a', 'b', 'c'].includes(r.pick(['a', 'b', 'c'])));
});

test('RNG: chance respects probability roughly', () => {
  const r = new RNG(11);
  let hits = 0;
  const N = 10000;
  for (let i = 0; i < N; i++) if (r.chance(0.3)) hits++;
  assert.ok(Math.abs(hits / N - 0.3) < 0.02, `expected ~0.3, got ${hits / N}`);
});

test('RNG: shuffle is a permutation and deterministic', () => {
  const src = [1, 2, 3, 4, 5, 6, 7, 8];
  const a = new RNG(3).shuffle(src);
  const b = new RNG(3).shuffle(src);
  assert.deepEqual(a, b);
  assert.deepEqual([...a].sort(), src);
  assert.equal(src.length, 8, 'input not mutated');
});
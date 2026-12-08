import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RNG } from '../src/core/rng.js';
import { pickThought, THOUGHTS, JOB_THOUGHTS } from '../src/agents/thoughts.js';

test('thoughts: picker always returns a known non-empty string', () => {
  const r = new RNG(3);
  const all = new Set([...THOUGHTS, ...Object.values(JOB_THOUGHTS).flat()]);
  const v = { job: 'wander' };
  for (let i = 0; i < 500; i++) {
    const t = pickThought(r, v);
    assert.ok(typeof t === 'string' && t.length > 0);
    assert.ok(all.has(t), `unknown thought: ${t}`);
  }
});

test('thoughts: employed villagers sometimes get job lines', () => {
  const r = new RNG(8);
  const v = { job: 'cafe' };
  let jobLines = 0;
  const jobSet = new Set(JOB_THOUGHTS.cafe);
  for (let i = 0; i < 2000; i++) {
    if (jobSet.has(pickThought(r, v))) jobLines++;
  }
  // Expected ~35%; allow a wide band but require it actually happens.
  assert.ok(jobLines > 300 && jobLines < 1100, `job lines: ${jobLines}/2000`);
});

test('thoughts: picker is deterministic under a seed', () => {
  const v = { job: 'mill' };
  const a = new RNG(123);
  const b = new RNG(123);
  for (let i = 0; i < 100; i++) {
    assert.equal(pickThought(a, v), pickThought(b, v));
  }
});
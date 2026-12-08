import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RNG } from '../src/core/rng.js';
import { createNeeds, decayNeeds, restoreNeed, urgency, hasLowNeed, NEED_KEYS, clamp } from '../src/agents/needs.js';

test('needs: created within configured start range', () => {
  const r = new RNG(1);
  for (let i = 0; i < 50; i++) {
    const n = createNeeds(r);
    for (const k of NEED_KEYS) {
      assert.ok(n[k] >= 55 && n[k] <= 90, `${k}=${n[k]}`);
    }
  }
});

test('needs: decay monotonically decreases and clamps at 0', () => {
  const n = { hunger: 10, social: 50, rest: 50, fun: 50 };
  decayNeeds(n, 600); // 10 hours
  assert.equal(n.hunger, 0, 'clamped at zero');
  assert.ok(n.social < 50 && n.social > 0);
});

test('needs: restore clamps at 100', () => {
  const n = { hunger: 95, social: 50, rest: 50, fun: 50 };
  restoreNeed(n, 'hunger', 50);
  assert.equal(n.hunger, 100);
  restoreNeed(n, 'hunger', -200);
  assert.equal(n.hunger, 0);
});

test('needs: urgency picks the most critical weighted need', () => {
  const n = { hunger: 80, social: 10, rest: 80, fun: 80 };
  assert.equal(urgency(n).key, 'social');
  const n2 = { hunger: 20, social: 80, rest: 80, fun: 80 };
  assert.equal(urgency(n2).key, 'hunger', 'hunger weight is highest');
});

test('needs: hasLowNeed flags threshold breaches', () => {
  assert.equal(hasLowNeed({ hunger: 10, social: 90, rest: 90, fun: 90 }), true);
  assert.equal(hasLowNeed({ hunger: 90, social: 90, rest: 90, fun: 40 }), false);
});

test('needs: clamp helper', () => {
  assert.equal(clamp(5, 0, 10), 5);
  assert.equal(clamp(-5, 0, 10), 0);
  assert.equal(clamp(15, 0, 10), 10);
});
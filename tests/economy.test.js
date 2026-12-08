import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createEconomy, addGold, spendGold, wageFor } from '../src/game/economy.js';

test('economy: starts at configured gold', () => {
  assert.equal(createEconomy().gold, 20);
});

test('economy: addGold tracks earned', () => {
  const e = createEconomy();
  addGold(e, 5, 'wage');
  addGold(e, 3, 'quest');
  assert.equal(e.gold, 28);
  assert.equal(e.earned, 8);
  assert.equal(e.spent, 0);
});

test('economy: spendGold refuses when funds are short', () => {
  const e = createEconomy();
  assert.equal(spendGold(e, 25), false);
  assert.equal(e.gold, 20, 'failed spend must not mutate');
  assert.equal(spendGold(e, 20), true);
  assert.equal(e.gold, 0);
  assert.equal(e.spent, 20);
});

test('economy: rejects nonsense amounts', () => {
  const e = createEconomy();
  assert.throws(() => addGold(e, NaN));
  assert.throws(() => addGold(e, Infinity));
  assert.throws(() => spendGold(e, -5));
});

test('economy: every employed job has a wage', () => {
  for (const job of ['cafe', 'shop', 'garden', 'mill']) {
    assert.ok(wageFor(job) > 0, `${job} has no wage`);
  }
  assert.equal(wageFor('wander'), 0);
});
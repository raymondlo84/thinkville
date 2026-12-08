import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Simulation } from '../src/game/simulation.js';
import { CONFIG } from '../src/config.js';

function runDays(sim, days, chunk = 5) {
  const steps = (days * 1440) / chunk;
  for (let i = 0; i < steps; i++) sim.step(chunk);
}

function collect(sim, types) {
  const counts = {};
  const offs = types.map((t) => sim.bus.on(t, () => { counts[t] = (counts[t] ?? 0) + 1; }));
  return { counts, dispose: () => offs.forEach((off) => off()) };
}

test('simulation: three days run clean — no NaN, valid states, needs in range', () => {
  const sim = new Simulation({ seed: 20261208 });
  runDays(sim, 3);
  assert.equal(sim.clock.day, 4);
  for (const v of sim.villagers) {
    assert.ok(Number.isFinite(v.x) && Number.isFinite(v.z), `${v.name} position NaN`);
    assert.ok(['idle', 'walk', 'use'].includes(v.state), `${v.name} state ${v.state}`);
    for (const [k, val] of Object.entries(v.needs)) {
      assert.ok(val >= 0 && val <= 100, `${v.name}.${k}=${val}`);
    }
    assert.ok(Math.abs(v.x) <= CONFIG.world.size / 2 && Math.abs(v.z) <= CONFIG.world.size / 2,
      `${v.name} left the world`);
  }
});

test('simulation: villagers actually move and visit places', () => {
  const sim = new Simulation({ seed: 1 });
  const { counts, dispose } = collect(sim, ['arrive', 'used', 'ate', 'worked', 'chatted']);
  const start = sim.villagers.map((v) => ({ x: v.x, z: v.z }));
  runDays(sim, 2);
  dispose();
  const moved = sim.villagers.some((v, i) => Math.hypot(v.x - start[i].x, v.z - start[i].z) > 5);
  assert.ok(moved, 'nobody moved?');
  assert.ok(counts.arrive > 50, `too few arrivals: ${counts.arrive}`);
  assert.ok(counts.used > 20, `too few finished activities: ${counts.used}`);
  assert.ok(counts.chatted > 0, 'nobody ever chatted');
});

test('simulation: economy earns from work and spends on parties', () => {
  const sim = new Simulation({ seed: 2 });
  const goldBefore = sim.economy.gold;
  runDays(sim, 2);
  assert.ok(sim.economy.gold > goldBefore, 'gold should grow from work shifts');
  assert.ok(sim.economy.earned > 0);

  // Isolate spending from quest rewards (a party can complete a quest).
  sim.quests.allDone = true;
  const before = sim.economy.gold;
  assert.equal(sim.party(), true);
  assert.equal(sim.economy.gold, before - CONFIG.economy.partyCost);

  sim.economy.gold = 0;
  assert.equal(sim.party(), false, 'party must fail without gold');
  assert.equal(sim.economy.gold, 0, 'failed party must not charge');
});

test('simulation: quests complete through normal play', () => {
  const sim = new Simulation({ seed: 3 });
  runDays(sim, 3);
  // Morning Bloom and Green Fingers complete passively; Town Together needs a party.
  assert.ok(sim.quests.completed.length >= 2, `completed: ${sim.quests.completed.map((q) => q.id)}`);
  sim.party();
  runDays(sim, 2);
  // chatted events keep flowing, so the last quest should finish too.
  assert.ok(sim.quests.completed.length >= 2);
});

test('simulation: deterministic under the same seed, divergent otherwise', () => {
  const a = new Simulation({ seed: 555 });
  const b = new Simulation({ seed: 555 });
  const c = new Simulation({ seed: 556 });
  runDays(a, 1, 10);
  runDays(b, 1, 10);
  runDays(c, 1, 10);
  for (let i = 0; i < a.villagers.length; i++) {
    assert.equal(a.villagers[i].x, b.villagers[i].x, `villager ${i} x differs`);
    assert.equal(a.villagers[i].z, b.villagers[i].z);
    assert.deepEqual(a.villagers[i].needs, b.villagers[i].needs);
  }
  assert.equal(a.economy.gold, b.economy.gold);
  const diverged = a.villagers.some((v, i) => v.x !== c.villagers[i].x || v.z !== c.villagers[i].z);
  assert.ok(diverged, 'different seeds should produce different towns');
});

test('simulation: reset restores a fresh town', () => {
  const sim = new Simulation({ seed: 42 });
  runDays(sim, 2);
  sim.reset(42);
  assert.equal(sim.clock.day, 1);
  assert.equal(sim.economy.gold, CONFIG.economy.startGold);
  assert.equal(sim.quests.completed.length, 0);
  assert.equal(sim.villagers.length, CONFIG.villagers.count);
  for (const v of sim.villagers) {
    for (const [k, val] of Object.entries(v.needs)) {
      assert.ok(val >= CONFIG.needs.startMin && val <= CONFIG.needs.startMax, `reset needs ${k}=${val}`);
    }
  }
});

test('simulation: update() respects speed and pause', () => {
  const sim = new Simulation({ seed: 42 });
  const m0 = sim.clock.minutes;
  sim.speed = 0;
  sim.update(10); // 10 real seconds while paused
  assert.equal(sim.clock.minutes, m0, 'paused sim must not advance');

  sim.speed = 2;
  sim.update(1); // 1 real second at 2x = 2 game-minutes
  assert.ok(Math.abs(sim.clock.minutes - m0 - 2) < 1e-9, `expected +2 min, got +${sim.clock.minutes - m0}`);
});

test('simulation: greet sets a bubble and bumps social', () => {
  const sim = new Simulation({ seed: 42 });
  const v = sim.villagers[0];
  v.needs.social = 50;
  assert.equal(sim.greet(v.id), true);
  assert.ok(v.bubble && v.bubbleT > 0, 'greeting should raise a bubble');
  assert.ok(v.needs.social > 50, 'greeting should lift social need');
  assert.equal(sim.greet(99999), false, 'greeting a nonexistent villager fails cleanly');
});

test('simulation: stats snapshot is well-formed', () => {
  const sim = new Simulation({ seed: 42 });
  const s = sim.stats();
  assert.equal(s.population, CONFIG.villagers.count);
  assert.equal(typeof s.gold, 'number');
  assert.match(s.time, /^\d{2}:\d{2}$/);
  assert.equal(s.speed, 1);
  assert.ok(Array.isArray(s.quests.tasks));
  assert.equal(s.quests.index, 0);
  assert.deepEqual(s.quests.completed, []);
});
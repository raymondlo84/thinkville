import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RNG } from '../src/core/rng.js';
import { ambientRumor, rumorForEvent } from '../src/game/rumors.js';

test('rumors: ambient rumors fill every template slot', () => {
  const r = new RNG(5);
  const names = ['Mira', 'Tomas', 'Priya'];
  for (let i = 0; i < 400; i++) {
    const text = ambientRumor(r, names);
    assert.ok(typeof text === 'string' && text.length > 10);
    assert.ok(!text.includes('{'), `unfilled slot in: ${text}`);
    assert.ok(!text.includes('}'));
  }
});

test('rumors: ambient rumors use real villager names when available', () => {
  const r = new RNG(6);
  let sawName = false;
  for (let i = 0; i < 400; i++) {
    if (ambientRumor(r, ['Zephyrus']).includes('Zephyrus')) { sawName = true; break; }
  }
  assert.ok(sawName, 'at least one rumor should name a villager');
});

test('rumors: event rumors are null or filled strings', () => {
  const r = new RNG(9);
  for (let i = 0; i < 300; i++) {
    const out = rumorForEvent(r, 'chatted', { a: { name: 'Mira' }, b: { name: 'Mei' } }, ['Mira']);
    if (out !== null) {
      assert.ok(!out.includes('{') && !out.includes('}'), `unfilled: ${out}`);
    }
  }
  // Certain event types always produce something.
  assert.ok(rumorForEvent(r, 'party', {}, ['Mira']));
  assert.ok(rumorForEvent(r, 'day', {}, ['Mira']));
  assert.equal(rumorForEvent(r, 'unknown-event', {}, ['Mira']), null);
});

test('rumors: deterministic under a seed', () => {
  const a = new RNG(77);
  const b = new RNG(77);
  for (let i = 0; i < 50; i++) {
    assert.equal(ambientRumor(a, ['Mira', 'Kenji']), ambientRumor(b, ['Mira', 'Kenji']));
  }
});
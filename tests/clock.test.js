import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Clock } from '../src/core/clock.js';

test('Clock: starts at configured time on day 1', () => {
  const c = new Clock();
  assert.equal(c.day, 1);
  assert.equal(c.hour, 6);
  assert.equal(c.minute, 43);
  assert.equal(c.format(), '06:43');
});

test('Clock: advance formats and wraps midnight into a new day', () => {
  const c = new Clock();
  c.minutes = 23 * 60 + 30;
  const rolled = c.advance(45); // -> 00:15 next day
  assert.equal(rolled, true);
  assert.equal(c.day, 2);
  assert.equal(c.format(), '00:15');
});

test('Clock: multi-day advance counts days correctly', () => {
  const c = new Clock();
  c.advance(1440 * 3 + 60);
  assert.equal(c.day, 4);
  assert.equal(c.hour, 7);
  assert.equal(c.minute, 43);
});

test('Clock: sunAltitude is positive midday, negative midnight', () => {
  const noon = new Clock();
  noon.minutes = 12 * 60;
  assert.ok(noon.sunAltitude > 0.99, `noon altitude ${noon.sunAltitude}`);

  const midnight = new Clock();
  midnight.minutes = 0;
  assert.ok(midnight.sunAltitude < -0.99, `midnight altitude ${midnight.sunAltitude}`);

  const sunrise = new Clock();
  sunrise.minutes = 6 * 60;
  assert.ok(Math.abs(sunrise.sunAltitude) < 1e-9, 'sunrise should be ~0');
});

test('Clock: isNight matches 22:00-06:00', () => {
  const cases = [
    [0, true], [5, true], [6, false], [12, false],
    [21, false], [22, true], [23.5, true],
  ];
  for (const [hour, expected] of cases) {
    const c = new Clock();
    c.minutes = hour * 60;
    assert.equal(c.isNight(), expected, `hour ${hour}`);
  }
});

test('Clock: normalized spans [0,1)', () => {
  const c = new Clock();
  assert.ok(c.normalized >= 0 && c.normalized < 1);
  c.minutes = 720;
  assert.equal(c.normalized, 0.5);
});
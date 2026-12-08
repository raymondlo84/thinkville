import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sampleDayNight, nightFactor } from '../src/engine/daynight.js';

const COLORS = ['top', 'horizon', 'sun', 'fog'];
const SCALARS = ['sunI', 'hemiI', 'star'];

test('daynight: sample is finite and in range for every hour', () => {
  for (let h = 0; h < 24; h += 0.25) {
    const env = sampleDayNight(h);
    for (const key of COLORS) {
      for (const c of env[key]) {
        assert.ok(Number.isFinite(c) && c >= 0 && c <= 1.001, `hour ${h} ${key}: ${c}`);
      }
    }
    for (const key of SCALARS) {
      assert.ok(Number.isFinite(env[key]) && env[key] >= 0, `hour ${h} ${key}: ${env[key]}`);
    }
  }
});

test('daynight: wraps around midnight continuously', () => {
  const a = sampleDayNight(23.99);
  const b = sampleDayNight(0.01);
  for (const key of COLORS) {
    for (let i = 0; i < 3; i++) {
      assert.ok(Math.abs(a[key][i] - b[key][i]) < 0.05, `${key} discontinuity at midnight`);
    }
  }
});

test('daynight: noon is bright, midnight is dark', () => {
  const noon = sampleDayNight(12);
  const midnight = sampleDayNight(0);
  assert.ok(noon.sunI > midnight.sunI);
  assert.ok(midnight.star > 0.9);
  assert.ok(noon.star < 0.1);
  const noonLum = noon.top[0] + noon.top[1] + noon.top[2];
  const midLum = midnight.top[0] + midnight.top[1] + midnight.top[2];
  assert.ok(noonLum > midLum * 3);
});

test('nightFactor: 0 in daylight, 1 deep at night', () => {
  assert.equal(nightFactor(1.0), 0);   // noon sun
  assert.equal(nightFactor(-1.0), 1);  // deep night
  const dusk = nightFactor(0.0);
  assert.ok(dusk > 0 && dusk < 1, `dusk factor ${dusk}`);
});
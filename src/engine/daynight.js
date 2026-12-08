/**
 * Pure day/night environment sampling.
 * Keyframed sky/sun/fog palette interpolated by hour.
 * Colours are [r, g, b] floats in 0..1 — no three.js imports, so this
 * module is unit-testable in Node.
 */

// hour, sky top, horizon, sun colour, sun intensity, hemi intensity,
// star alpha, fog colour
const STOPS = Object.freeze([
  { h: 0.0,  top: [0.015, 0.025, 0.08], horizon: [0.045, 0.065, 0.15], sun: [0.6, 0.7, 1.0], sunI: 0.0,  hemiI: 0.10, star: 1.0,  fog: [0.035, 0.05, 0.12] },
  { h: 4.5,  top: [0.06, 0.09, 0.22],  horizon: [0.16, 0.14, 0.30],  sun: [0.7, 0.7, 1.0], sunI: 0.0,  hemiI: 0.12, star: 0.8,  fog: [0.08, 0.09, 0.20] },
  { h: 6.0,  top: [0.22, 0.30, 0.52],  horizon: [0.85, 0.52, 0.33],  sun: [1.0, 0.72, 0.48], sunI: 0.9, hemiI: 0.40, star: 0.12, fog: [0.62, 0.48, 0.40] },
  { h: 7.5,  top: [0.30, 0.52, 0.80],  horizon: [0.92, 0.78, 0.58],  sun: [1.0, 0.88, 0.70], sunI: 1.9, hemiI: 0.65, star: 0.0,  fog: [0.78, 0.76, 0.68] },
  { h: 12.0, top: [0.27, 0.56, 0.90],  horizon: [0.78, 0.88, 0.96],  sun: [1.0, 0.97, 0.90], sunI: 2.3, hemiI: 0.80, star: 0.0,  fog: [0.74, 0.84, 0.92] },
  { h: 16.5, top: [0.30, 0.54, 0.85],  horizon: [0.85, 0.85, 0.86],  sun: [1.0, 0.93, 0.78], sunI: 1.9, hemiI: 0.70, star: 0.0,  fog: [0.80, 0.82, 0.82] },
  { h: 18.2, top: [0.28, 0.38, 0.66],  horizon: [0.96, 0.62, 0.36],  sun: [1.0, 0.70, 0.42], sunI: 1.1, hemiI: 0.45, star: 0.05, fog: [0.80, 0.60, 0.46] },
  { h: 19.6, top: [0.12, 0.15, 0.38],  horizon: [0.72, 0.34, 0.28],  sun: [1.0, 0.55, 0.35], sunI: 0.35, hemiI: 0.25, star: 0.35, fog: [0.42, 0.30, 0.32] },
  { h: 21.0, top: [0.04, 0.06, 0.18],  horizon: [0.12, 0.13, 0.30],  sun: [0.7, 0.75, 1.0], sunI: 0.0, hemiI: 0.13, star: 0.85, fog: [0.08, 0.09, 0.22] },
  { h: 24.0, top: [0.015, 0.025, 0.08], horizon: [0.045, 0.065, 0.15], sun: [0.6, 0.7, 1.0], sunI: 0.0, hemiI: 0.10, star: 1.0, fog: [0.035, 0.05, 0.12] },
]);

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpColor(c1, c2, t) {
  return [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];
}

/**
 * Sample the environment palette for a fractional hour in [0, 24).
 * Returns { top, horizon, sun, sunI, hemiI, star, fog } with colours
 * as [r, g, b] arrays.
 */
export function sampleDayNight(hour) {
  const h = ((hour % 24) + 24) % 24;
  let a = STOPS[0];
  let b = STOPS[STOPS.length - 1];
  for (let i = 0; i < STOPS.length - 1; i++) {
    if (h >= STOPS[i].h && h <= STOPS[i + 1].h) {
      a = STOPS[i];
      b = STOPS[i + 1];
      break;
    }
  }
  const span = b.h - a.h || 1;
  const t = Math.max(0, Math.min(1, (h - a.h) / span));
  return {
    top: lerpColor(a.top, b.top, t),
    horizon: lerpColor(a.horizon, b.horizon, t),
    sun: lerpColor(a.sun, b.sun, t),
    sunI: lerp(a.sunI, b.sunI, t),
    hemiI: lerp(a.hemiI, b.hemiI, t),
    star: lerp(a.star, b.star, t),
    fog: lerpColor(a.fog, b.fog, t),
  };
}

/** 0..1 "lights on" factor: lamps come on around dusk, off around dawn. */
export function nightFactor(sunAltitude) {
  return Math.max(0, Math.min(1, (0.12 - sunAltitude) * 5));
}
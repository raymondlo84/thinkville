/**
 * Deterministic seeded RNG (mulberry32).
 * Same seed => same town, forever. Used by the simulation, world gen
 * and every test that needs reproducibility.
 */
export class RNG {
  constructor(seed = 1) {
    this._s = 1;
    this.seed(seed);
  }

  seed(s) {
    this._s = (s >>> 0) || 1;
    return this;
  }

  /** Float in [0, 1). */
  next() {
    let t = (this._s += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Float in [a, b). */
  range(a, b) {
    return a + (b - a) * this.next();
  }

  /** Integer in [a, b], inclusive. */
  int(a, b) {
    return Math.floor(this.range(a, b + 1));
  }

  pick(arr) {
    if (!arr.length) throw new Error('RNG.pick: empty array');
    return arr[Math.floor(this.next() * arr.length)];
  }

  chance(p) {
    return this.next() < p;
  }

  shuffle(arr) {
    const r = [...arr];
    for (let i = r.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [r[i], r[j]] = [r[j], r[i]];
    }
    return r;
  }
}
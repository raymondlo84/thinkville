/**
 * Central tuning constants for Thinkville.
 * Every module reads from here — no magic numbers elsewhere.
 */
export const CONFIG = Object.freeze({
  version: '1.0.0',
  seed: 20261208,

  world: Object.freeze({
    size: 96,          // ground is size x size, centred on the origin
    walkMargin: 4,     // villagers stay this far inside the edge
  }),

  time: Object.freeze({
    startHour: 6,
    startMinute: 43,
    minutesPerRealSecond: 1, // game-minutes per real second at 1x speed
    dayStartHour: 6,         // villagers wake up
    nightStartHour: 22,
  }),

  speeds: Object.freeze([0, 1, 2, 4]),

  villagers: Object.freeze({
    count: 10,
    walkSpeedPerGameMinute: 3.0, // world units per game-minute
    thinkChancePerMinute: 0.010,
    bubbleGameMinutes: 4,        // how long a thought bubble stays up
    chatRadius: 4.0,             // villagers this close can chat
  }),

  needs: Object.freeze({
    startMin: 55,
    startMax: 90,
    decayPerHour: Object.freeze({ hunger: 3.2, social: 2.6, rest: 2.0, fun: 3.0 }),
    restorePerMinute: Object.freeze({ hunger: 2.2, social: 2.6, rest: 3.0, fun: 2.4 }),
    urgencyWeight: Object.freeze({ hunger: 1.15, social: 1.0, rest: 0.9, fun: 1.0 }),
    urgentScore: 45, // urgency score above this forces a need-driven plan
    lowThreshold: 35,
  }),

  economy: Object.freeze({
    startGold: 20,
    wages: Object.freeze({ cafe: 3, shop: 3, garden: 4, mill: 5 }),
    partyCost: 10,
  }),

  render: Object.freeze({
    maxPixelRatio: 2,
    shadowMapSize: 2048,
    fogDensity: 0.0065, // exponential fog: gradual haze, no flat saturating band
  }),
});
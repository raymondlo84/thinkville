/**
 * Pure town layout data — points of interest, villager definitions and
 * path segments. Shared by the simulation (destinations) and the renderer
 * (building placement), so both always agree.
 */

export const POIS = Object.freeze([
  { id: 'plaza',    name: 'Town Plaza',            kind: 'plaza',    x: 0,   z: 0,   spot: { x: 0,   z: 0 },   clearR: 15 },
  { id: 'fountain', name: 'Fountain',              kind: 'fountain', x: 7,   z: 5,   spot: { x: 7,   z: 9 },   clearR: 5 },
  { id: 'cafe',     name: 'The Daily Grind Café',  kind: 'cafe',     x: -20, z: -15, spot: { x: -13, z: -10 }, clearR: 9 },
  { id: 'shop',     name: 'Thinky Shop',           kind: 'shop',     x: 22,  z: -13, spot: { x: 15,  z: -9 },  clearR: 9 },
  { id: 'garden',   name: 'Community Garden',      kind: 'garden',   x: -23, z: 19,  spot: { x: -17, z: 15 },  clearR: 9 },
  { id: 'pond',     name: 'Still Pond',            kind: 'pond',     x: 21,  z: 19,  spot: { x: 16,  z: 15 },  clearR: 8 },
  { id: 'mill',     name: 'Old Windmill',          kind: 'mill',     x: -34, z: -30, spot: { x: -28, z: -25 }, clearR: 8 },
  { id: 'home1',    name: 'Willow Cottage',        kind: 'house',    x: -5,  z: 30,  spot: { x: -5,  z: 25 },  clearR: 7 },
  { id: 'home2',    name: 'Bramble House',         kind: 'house',    x: 11,  z: 29,  spot: { x: 11,  z: 24 },  clearR: 7 },
  { id: 'home3',    name: 'Fern Cabin',            kind: 'house',    x: 31,  z: 2,   spot: { x: 26,  z: 2 },   clearR: 7 },
  { id: 'home4',    name: 'Moss Cottage',          kind: 'house',    x: -31, z: 1,   spot: { x: -26, z: 1 },   clearR: 7 },
]);

export const POI_BY_ID = Object.freeze(
  Object.fromEntries(POIS.map((p) => [p.id, p])),
);

/** Where each job works (null = no workplace). */
export const WORKPLACES = Object.freeze({
  cafe: 'cafe',
  shop: 'shop',
  garden: 'garden',
  mill: 'mill',
  wander: null,
});

export const JOBS = Object.freeze({
  cafe: 'Barista',
  shop: 'Shopkeep',
  garden: 'Farmer',
  mill: 'Miller',
  wander: 'Wanderer',
});

/** Deterministic villager roster: name, job, palette. */
export const VILLAGER_DEFS = Object.freeze([
  { name: 'Mira',  job: 'cafe',   shirt: 0xe2574c, pants: 0x3b4252, hair: 0x3a2e28, skin: 0xe8b892 },
  { name: 'Tomas', job: 'shop',   shirt: 0x4c7de2, pants: 0x2f333d, hair: 0x22201c, skin: 0xd9a066 },
  { name: 'Priya', job: 'garden', shirt: 0x7bb661, pants: 0x5a4632, hair: 0x241a12, skin: 0xc68642 },
  { name: 'Kenji', job: 'mill',   shirt: 0x8a6f4d, pants: 0x39322a, hair: 0x1c1c1c, skin: 0xe0ac69 },
  { name: 'Rosa',  job: 'cafe',   shirt: 0xd98880, pants: 0x4a3f55, hair: 0x5a3825, skin: 0xf1c27d },
  { name: 'Felix', job: 'wander', shirt: 0xf4a259, pants: 0x3d5a80, hair: 0xc9a227, skin: 0xe8b892 },
  { name: 'Anaya', job: 'shop',   shirt: 0x9b5de5, pants: 0x2b2d42, hair: 0x2c222b, skin: 0xc68642 },
  { name: 'Bjorn', job: 'garden', shirt: 0x5390d9, pants: 0x40553f, hair: 0xc8a951, skin: 0xf0d5b8 },
  { name: 'Mei',   job: 'wander', shirt: 0xef476f, pants: 0x33415c, hair: 0x1a1a2e, skin: 0xf1c27d },
  { name: 'Oscar', job: 'wander', shirt: 0xffd166, pants: 0x606c38, hair: 0x8d5524, skin: 0xe0ac69 },
]);

/** Path segments drawn from the plaza out to each visit spot. */
export const PATHS = Object.freeze(
  POIS.filter((p) => p.id !== 'plaza')
    .map((p) => ({ from: { x: 0, z: 0 }, to: p.spot })),
);

/** Social spots the AI can pick for "spend time" plans. */
export const SOCIAL_POI_IDS = Object.freeze(['plaza', 'fountain', 'cafe', 'garden']);

/** Spots for "have fun" plans. */
export const FUN_POI_IDS = Object.freeze(['fountain', 'pond', 'garden', 'mill', 'plaza']);
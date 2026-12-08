/**
 * Pure rumor generation: templated town gossip, deterministic under a seed.
 */
const TEMPLATES = Object.freeze([
  '{name} was seen laughing at the {place}.',
  'Someone rearranged the flower beds overnight. The petals are judging us.',
  'The fountain hums a different tune when it rains. Today it sounds pleased.',
  '{name} says the bread at the café "could pay rent".',
  'A cat was elected honorary mayor of the {place}. It napped through the ceremony.',
  'The windmill creaked all night. The miller swears it was "just stretching".',
  '{name} is teaching the ducks to queue. Progress is slow but polite.',
  'Fresh paint on the {place}. The smell is doing half the advertising.',
  'Someone left a very good chair by the pond. Sit responsibly.',
  'The stars were out at midnight. The town stayed up watching. Officially.',
  '{name} hummed while working. Nobody knew the tune, but everyone clapped.',
  'A butterfly moved into the {place} rent-free. Landlord status: uncertain.',
]);

const PLACES = Object.freeze([
  'plaza', 'café', 'garden', 'pond', 'mill', 'shop', 'fountain',
]);

function fill(template, { name = 'Someone', place = 'plaza' } = {}) {
  return template
    .replaceAll('{name}', name)
    .replaceAll('{place}', place);
}

/** Random ambient rumor. */
export function ambientRumor(rng, villagerNames) {
  const name = villagerNames.length ? rng.pick(villagerNames) : 'Someone';
  return fill(rng.pick(TEMPLATES), { name, place: rng.pick(PLACES) });
}

/** Event-flavoured rumor, or null when the moment does not gossip. */
export function rumorForEvent(rng, type, payload, villagerNames) {
  const name = payload?.villager?.name
    ?? payload?.a?.name
    ?? (villagerNames.length ? rng.pick(villagerNames) : 'Someone');

  switch (type) {
    case 'party':
      return rng.pick([
        'The plaza erupted in confetti. The pigeons have opinions.',
        'Someone started dancing. Everyone joined. The mayor is "fine".',
        'A party! The fountain sparkling water was an accident. Probably.',
      ]);
    case 'quest':
      return rng.pick([
        `Town project "${payload?.title ?? 'unknown'}" finished. Everyone acted normal. Nobody was normal.`,
        `Another town project done. The town crier demands a biscuit.`,
      ]);
    case 'chatted':
      if (!rng.chance(0.25)) return null;
      return `${payload?.a?.name ?? 'Someone'} and ${payload?.b?.name ?? 'someone'} talked for ages. The garden pretended not to listen.`;
    case 'ate':
      if (!rng.chance(0.15)) return null;
      return `${name} ordered "the usual". The usual was a surprise to everyone.`;
    case 'day':
      return rng.pick([
        'A new day in Thinkville. The rooster overslept. It is fine.',
        'Dew on the plaza stones. Good day for walking somewhere.',
      ]);
    default:
      return null;
  }
}
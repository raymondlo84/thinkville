/**
 * Villager thought content + deterministic picker.
 * Pure data — unit-testable without a browser.
 */

export const THOUGHTS = Object.freeze([
  'I should water the tomatoes before noon.',
  'The fountain sounds extra musical today.',
  'I wonder if the mill is still turning.',
  'Fresh bread at the café. That is the whole plan.',
  'Maybe I will learn to juggle three apples.',
  'The stars came out early last night.',
  'Someone keeps rearranging the flower beds.',
  'I am saving up for a new hat.',
  'The pond looks like polished glass this morning.',
  'I could nap in the garden. For science.',
  'Rumor has it the cat can open doors now.',
  'I painted the mailbox. It is bold. I like it.',
  'The windmill rhythm helps me think.',
  'I should write a letter to my cousin.',
  'Every path here leads to a good story.',
  'I am hungry for pie and also for answers.',
  'The plaza smells like rain and cookies.',
  'I waved at a bird. It waved back. Busy day.',
  'Maybe tomorrow I will grow pumpkins. Huge ones.',
  'The old bridge creaks, but it holds. Like us.',
  'I collected seven nice stones. Do not tell anyone.',
  'There is a calm in the quiet hours.',
  'I am naming the sunset. It is called Steve.',
  'If the garden talks, what does it say?',
]);

export const JOB_THOUGHTS = Object.freeze({
  cafe: Object.freeze([
    'The espresso machine is singing again.',
    'I saved the last croissant for someone.',
    'Latte art day. Stay focused.',
  ]),
  shop: Object.freeze([
    'Someone will buy the ribbons today. I just know it.',
    'I reorganised the shelves by colour. Again.',
    'The bell above the door is my favourite sound.',
  ]),
  garden: Object.freeze([
    'The tomatoes are plotting something.',
    'Rain forecast: probably. Hope: always.',
    'The crows and I have an understanding.',
  ]),
  mill: Object.freeze([
    'The blades hum in B-flat.',
    'Flour dust looks like snow in here.',
    'Steady turns make steady bread.',
  ]),
});

/**
 * Pick a thought for a villager. 35% chance of a job-flavoured line
 * when the villager has a job; otherwise a generic town thought.
 */
export function pickThought(rng, villager) {
  const jobLines = JOB_THOUGHTS[villager.job];
  if (jobLines && rng.chance(0.35)) return rng.pick(jobLines);
  return rng.pick(THOUGHTS);
}
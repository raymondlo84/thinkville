/**
 * Pure quest state machine. Quests count simulation events; when every
 * task is done the quest completes and pays a reward.
 */

export const QUEST_DEFS = Object.freeze([
  {
    id: 'morning-bloom',
    title: 'Morning Bloom',
    blurb: 'The café is busy and the shelves need stocking.',
    reward: 25,
    tasks: Object.freeze([
      { id: 'cafe-visits', label: 'Villagers eat at the café', target: 3, event: 'ate' },
      { id: 'work-sessions', label: 'Work shifts completed', target: 2, event: 'worked' },
    ]),
  },
  {
    id: 'green-fingers',
    title: 'Green Fingers',
    blurb: 'The garden and fountain need some love today.',
    reward: 25,
    tasks: Object.freeze([
      { id: 'garden-visits', label: 'Visits to the Community Garden', target: 3, event: 'arrive', match: { poiId: 'garden' } },
      { id: 'fountain-visits', label: 'Visits to the Fountain', target: 1, event: 'arrive', match: { poiId: 'fountain' } },
    ]),
  },
  {
    id: 'town-together',
    title: 'Town Together',
    blurb: 'A party and good conversation fix everything.',
    reward: 40,
    tasks: Object.freeze([
      { id: 'party', label: 'Throw a town party', target: 1, event: 'party' },
      { id: 'chats', label: 'Friendly chats', target: 5, event: 'chatted' },
    ]),
  },
]);

export function createQuestState() {
  return {
    index: 0,
    tasks: cloneTasks(QUEST_DEFS[0].tasks),
    completed: [], // [{ id, title, reward }]
    allDone: false,
  };
}

function cloneTasks(defs) {
  return defs.map((t) => ({ ...t, count: 0, done: false }));
}

function taskMatches(task, type, payload) {
  if (task.event !== type) return false;
  if (task.match) {
    for (const [k, want] of Object.entries(task.match)) {
      if (payload?.[k] !== want) return false;
    }
  }
  return true;
}

/**
 * Feed an event to the active quest. Returns the list of quests that
 * completed because of this event (empty most of the time).
 */
export function handleQuestEvent(questState, type, payload) {
  const finished = [];
  if (questState.allDone) return finished;

  for (const task of questState.tasks) {
    if (task.done) continue;
    if (taskMatches(task, type, payload)) {
      task.count = Math.min(task.target, task.count + 1);
      if (task.count >= task.target) task.done = true;
    }
  }

  if (questState.tasks.every((t) => t.done)) {
    const def = QUEST_DEFS[questState.index];
    questState.completed.push({ id: def.id, title: def.title, reward: def.reward });
    questState.index += 1;
    if (questState.index >= QUEST_DEFS.length) {
      questState.allDone = true;
      questState.tasks = [];
    } else {
      questState.tasks = cloneTasks(QUEST_DEFS[questState.index].tasks);
    }
    finished.push({ ...def });
  }
  return finished;
}

/** Reward for the quest that just completed (kept for clarity at call sites). */
export function questReward(completedQuest) {
  return completedQuest.reward ?? 0;
}

export const QUEST_REWARDS = Object.freeze(QUEST_DEFS.map((q) => q.reward));
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createQuestState, handleQuestEvent, QUEST_DEFS } from '../src/game/quests.js';

test('quests: start on the first quest with fresh counters', () => {
  const q = createQuestState();
  assert.equal(q.index, 0);
  assert.equal(q.allDone, false);
  assert.deepEqual(q.tasks.map((t) => t.count), [0, 0]);
});

test('quests: tasks count matching events only', () => {
  const q = createQuestState();
  handleQuestEvent(q, 'ate', {});
  assert.equal(q.tasks[0].count, 1);
  assert.equal(q.tasks[1].count, 0, 'work task untouched by eating');
  handleQuestEvent(q, 'worked', {});
  handleQuestEvent(q, 'worked', {});
  assert.equal(q.tasks[1].count, 2);
  assert.ok(q.tasks[1].done);
});

test('quests: match filters by payload fields', () => {
  const q = createQuestState();
  // Advance to green-fingers (index 1) by completing quest 0.
  for (let i = 0; i < 3; i++) handleQuestEvent(q, 'ate', {});
  handleQuestEvent(q, 'worked', {});
  handleQuestEvent(q, 'worked', {});
  assert.equal(q.index, 1);

  handleQuestEvent(q, 'arrive', { poiId: 'cafe' }); // wrong place
  assert.equal(q.tasks[0].count, 0);
  handleQuestEvent(q, 'arrive', { poiId: 'garden' });
  assert.equal(q.tasks[0].count, 1);
});

test('quests: completing all quests chains and finishes', () => {
  const q = createQuestState();
  const done = [];

  // Quest 0
  for (let i = 0; i < 3; i++) handleQuestEvent(q, 'ate', {});
  handleQuestEvent(q, 'worked', {});
  handleQuestEvent(q, 'worked', {});
  // Quest 1
  for (let i = 0; i < 3; i++) handleQuestEvent(q, 'arrive', { poiId: 'garden' });
  handleQuestEvent(q, 'arrive', { poiId: 'fountain' });
  // Quest 2
  handleQuestEvent(q, 'party', {});
  for (let i = 0; i < 5; i++) handleQuestEvent(q, 'chatted', {});

  assert.equal(q.allDone, true);
  assert.equal(q.completed.length, 3);
  assert.deepEqual(q.completed.map((c) => c.id), QUEST_DEFS.map((d) => d.id));

  // Events after completion are ignored.
  const before = JSON.stringify(q);
  handleQuestEvent(q, 'ate', {});
  assert.equal(JSON.stringify(q), before);
});

test('quests: completion returns the finished quest with reward', () => {
  const q = createQuestState();
  let finished = [];
  for (let i = 0; i < 3; i++) finished = handleQuestEvent(q, 'ate', {});
  assert.deepEqual(finished, []);
  finished = handleQuestEvent(q, 'worked', {});
  assert.deepEqual(finished, []);
  finished = handleQuestEvent(q, 'worked', {});
  assert.equal(finished.length, 1);
  assert.equal(finished[0].id, 'morning-bloom');
  assert.equal(finished[0].reward, 25);
});
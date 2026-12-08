/**
 * Side panels: villager inspector, town rumor feed, quest tracker and
 * the help modal. All DOM is built from the static skeleton in index.html;
 * dynamic rows are created once and then updated in place.
 */
import { NEED_KEYS } from '../agents/needs.js';
import { JOBS } from '../world/layout.js';
import { QUEST_DEFS } from '../game/quests.js';

const NEED_META = Object.freeze({
  hunger: { label: 'Hunger', color: '#ef8354' },
  social: { label: 'Social', color: '#4cc9f0' },
  rest:   { label: 'Rest',   color: '#9b5de5' },
  fun:    { label: 'Fun',    color: '#ffd166' },
});

export function createPanels({ sim, toast, onDeselect, onHelpToggle }) {
  const $ = (id) => document.getElementById(id);

  const inspector = $('inspector');
  const rumorList = $('rumorList');
  const questPanel = $('questPanel');
  const helpModal = $('helpModal');

  // ---- Inspector need bars (built once) ----
  const needsEl = $('inspNeeds');
  const bars = {};
  for (const k of NEED_KEYS) {
    const meta = NEED_META[k];
    const row = document.createElement('div');
    row.className = 'need';
    const lbl = document.createElement('span');
    lbl.className = 'nlbl';
    lbl.textContent = meta.label;
    const bar = document.createElement('div');
    bar.className = 'bar';
    const fill = document.createElement('i');
    fill.style.background = meta.color;
    bar.appendChild(fill);
    const pct = document.createElement('span');
    pct.className = 'pct';
    row.append(lbl, bar, pct);
    needsEl.appendChild(row);
    bars[k] = { fill, pct };
  }

  // ---- Quest task rows (rebuilt when the quest changes) ----
  const questTitle = $('questTitle');
  const questBlurb = $('questBlurb');
  const questTasks = $('questTasks');
  const questFoot = $('questFoot');
  let questTaskEls = [];

  function renderQuests() {
    const q = sim.quests;
    questTaskEls = [];
    questTasks.textContent = '';
    if (q.allDone) {
      questTitle.textContent = 'All quests complete';
      questBlurb.textContent = 'The town is thriving. Throw a party anyway.';
      questFoot.textContent = `Completed: ${q.completed.map((c) => c.title).join(' · ')}`;
      return;
    }
    const def = QUEST_DEFS[q.index];
    questTitle.textContent = def.title;
    questBlurb.textContent = def.blurb;
    for (const task of q.tasks) {
      const row = document.createElement('div');
      row.className = 'task' + (task.done ? ' done' : '');
      const label = document.createElement('span');
      label.textContent = task.label;
      const count = document.createElement('small');
      count.textContent = `${task.count} / ${task.target}`;
      row.append(label, count);
      questTasks.appendChild(row);
      questTaskEls.push({ task, row, count });
    }
    questFoot.textContent = `Reward: ${def.reward} gold · Quest ${q.index + 1} of ${QUEST_DEFS.length}`;
  }

  function refreshQuestCounts() {
    for (const { task, row, count } of questTaskEls) {
      count.textContent = `${task.count} / ${task.target}`;
      row.classList.toggle('done', task.done);
    }
  }

  // ---- Rumor feed ----
  function addRumor(text, cls = '') {
    const empty = rumorList.querySelector('.empty');
    if (empty) empty.remove();
    const li = document.createElement('li');
    if (cls) li.className = cls;
    li.textContent = text;
    rumorList.prepend(li);
    while (rumorList.children.length > 24) rumorList.lastChild.remove();
  }

  sim.bus.on('rumor', ({ text, day, time }) => {
    addRumor(`${time} · ${text}`);
  });

  sim.bus.on('quest', ({ quest }) => {
    toast.show(`Quest complete: ${quest.title} (+${quest.reward} gold)`);
    addRumor(`Town project "${quest.title}" completed. Reward: ${quest.reward} gold.`, 'gold');
    renderQuests();
  });

  sim.bus.on('reset', () => {
    rumorList.textContent = '';
    renderQuests();
  });

  // ---- Inspector ----
  let selected = null;

  function select(v) {
    selected = v;
    inspector.hidden = !v;
    if (!v) return;
    $('inspName').textContent = v.name;
    $('inspJob').textContent = `${JOBS[v.job] ?? v.job} of Thinkville`;
    $('inspPlace').textContent = `Home: ${v.home.name} · Work: ${v.work ? v.work.name : 'wherever the wind goes'}`;
    refreshInspector();
  }

  function deselect() {
    select(null);
    if (onDeselect) onDeselect();
  }

  function refreshInspector() {
    if (!selected) return;
    const v = selected;
    for (const k of NEED_KEYS) {
      const val = Math.round(v.needs[k]);
      bars[k].fill.style.width = `${val}%`;
      bars[k].pct.textContent = `${val}%`;
    }
    $('inspThought').textContent = v.thought ? `“${v.thought}”` : 'Thinking about nothing in particular…';
    $('inspPlan').textContent = v.plan ? v.plan.label : v.state === 'sleep' ? 'Sleeping at home' : 'Wandering, deciding';
    $('inspMemories').textContent = v.memories.length
      ? v.memories.slice().reverse().join('  ·  ')
      : 'No memories yet. Give it a day.';
  }

  $('inspClose').addEventListener('click', deselect);
  $('btnGreet').addEventListener('click', () => {
    if (selected) sim.greet(selected.id);
  });

  // ---- Help modal ----
  function toggleHelp(force) {
    const show = force ?? helpModal.hidden;
    helpModal.hidden = !show;
    if (onHelpToggle) onHelpToggle(show);
  }
  $('helpClose').addEventListener('click', () => toggleHelp(false));
  $('btnHelp').addEventListener('click', () => toggleHelp());

  // ---- Quest panel visibility ----
  function toggleQuests(force) {
    const show = force ?? questPanel.hidden;
    questPanel.hidden = !show;
    if (show) renderQuests();
  }

  function refresh() {
    refreshInspector();
    if (!questPanel.hidden) refreshQuestCounts();
  }

  renderQuests();

  return {
    select, deselect, refresh, toggleQuests, toggleHelp,
    get selected() { return selected; },
  };
}
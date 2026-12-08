/**
 * Thinkville browser E2E suite.
 *
 * Injected into the page (it defines window.__TV_E2E) and executed
 * against the deterministic __TV control surface. Runs entirely
 * synchronously so it works even in hidden/throttled tabs.
 *
 * Usage (Hermes browser_exec):
 *   src = open('tests/browser/e2e-suite.js').read()
 *   js(src)                      # defines window.__TV_E2E
 *   print(js('JSON.stringify(window.__TV_E2E())'))
 *
 * Or paste into the DevTools console of an open index.html.
 */
window.__TV_E2E = function () {
  const results = [];
  const ok = (name, cond, info = '') =>
    results.push({ name, pass: !!cond, info: String(info) });

  const TV = window.__TV;
  ok('__TV control surface exists', !!TV);
  if (!TV) return { total: results.length, passed: 0, failed: results };

  // Pause the live rAF loop so only our explicit steps advance the sim.
  TV.setSpeed(0);

  ok('no page errors on load',
    (window.__TV_ERRORS || []).length === 0,
    (window.__TV_ERRORS || []).join(' | '));

  // ---- Rendering ----
  TV.stage.render();
  let s = TV.stats();
  ok('renderer produced draw calls', s.draws > 0, `draws=${s.draws}`);
  ok('renderer produced triangles', s.triangles > 1000, `tris=${s.triangles}`);
  ok('draw calls reasonable for a town', s.draws < 400, `draws=${s.draws}`);

  // ---- Simulation stepping ----
  const t0 = s.time;
  const pos0 = s.villagers.map((v) => [v.x, v.z]);
  for (let i = 0; i < 24; i++) TV.step(5); // two game-hours in 5-min chunks
  s = TV.stats();
  ok('clock advanced after step', s.time !== t0, `${t0} -> ${s.time}`);
  const moved = s.villagers.filter((v, i) =>
    Math.hypot(v.x - pos0[i][0], v.z - pos0[i][1]) > 0.5).length;
  ok('villagers moved', moved >= 5, `${moved}/10 moved`);
  ok('needs stay in [0,100]',
    s.villagers.every((v) => Object.values(v.needs).every((n) => n >= 0 && n <= 100)));
  ok('villagers stay inside the world',
    s.villagers.every((v) => Math.abs(v.x) <= 48 && Math.abs(v.z) <= 48));
  ok('villager states are legal',
    s.villagers.every((v) => ['idle', 'walk', 'use'].includes(v.state)));

  // ---- Determinism ----
  TV.reset(1234);
  TV.step(300);
  const a = JSON.stringify(TV.stats().villagers.map((v) => [v.x, v.z, v.state]));
  TV.reset(1234);
  TV.step(300);
  const b = JSON.stringify(TV.stats().villagers.map((v) => [v.x, v.z, v.state]));
  ok('same seed => identical town', a === b);

  // ---- Selection & inspector DOM ----
  // NOTE: check computed style, not just the .hidden property — an ID-level
  // `display:flex` rule can silently override [hidden] (real bug, once).
  const shown = (el) => el && getComputedStyle(el).display !== 'none';
  const hiddenCss = (el) => el && getComputedStyle(el).display === 'none';

  ok('help modal starts hidden (computed)', hiddenCss(document.getElementById('helpModal')));
  ok('error overlay starts hidden (computed)', hiddenCss(document.getElementById('errorOverlay')));

  TV.reset(20261208);
  const v0 = TV.sim.villagers[0];
  ok('select villager by id', TV.select(v0.id) === true);
  const insp = document.getElementById('inspector');
  ok('inspector panel visible', shown(insp));
  ok('inspector shows villager name',
    document.getElementById('inspName').textContent === v0.name,
    document.getElementById('inspName').textContent);
  ok('inspector renders need bars',
    document.querySelectorAll('#inspNeeds .need').length === 4);

  // ---- Greet ----
  TV.greet(v0.id);
  ok('greet raises a thought bubble', !!TV.sim.villagers[0].bubble);
  ok('greet on unknown id fails cleanly', TV.greet(999999) === false);

  // ---- Party economy ----
  TV.sim.quests.allDone = true; // isolate spend from quest rewards
  const g0 = TV.sim.economy.gold;
  ok('party succeeds with gold', TV.party() === true);
  ok('party costs exactly 10 gold',
    TV.sim.economy.gold === g0 - 10, `${g0} -> ${TV.sim.economy.gold}`);
  TV.sim.economy.gold = 0;
  ok('party fails without gold', TV.party() === false);
  ok('failed party charges nothing', TV.sim.economy.gold === 0);

  // ---- Speed controls (real DOM clicks) ----
  document.querySelector('#bottomBar button[data-speed="4"]').click();
  ok('4x speed button works', TV.sim.speed === 4);
  document.querySelector('#bottomBar button[data-speed="0"]').click();
  ok('pause button works', TV.sim.speed === 0);
  const pm = TV.sim.clock.minutes;
  TV.update(5); // 5 real seconds while paused
  ok('paused sim does not advance', TV.sim.clock.minutes === pm);
  document.querySelector('#bottomBar button[data-speed="1"]').click();
  ok('1x speed button works', TV.sim.speed === 1);

  // ---- Quest panel (real DOM) ----
  TV.reset(20261208); // fresh quests (the party test marked allDone)
  ok('inspector hidden after reset', hiddenCss(document.getElementById('inspector')));
  document.getElementById('btnQuests').click();
  const qp = document.getElementById('questPanel');
  ok('quest panel opens', shown(qp));
  ok('quest tasks rendered', qp.querySelectorAll('.task').length >= 2,
    `${qp.querySelectorAll('.task').length} tasks`);
  document.getElementById('btnQuests').click();
  ok('quest panel closes', hiddenCss(qp));

  // ---- Day/night environment ----
  TV.sim.clock.minutes = 12 * 60;
  TV.stage.setEnvironment(TV.sim.clock);
  const dayStars = TV.stage.starMat.opacity;
  const daySun = TV.stage.sun.intensity;
  TV.sim.clock.minutes = 0;
  TV.stage.setEnvironment(TV.sim.clock);
  const nightStars = TV.stage.starMat.opacity;
  const nightSun = TV.stage.sun.intensity;
  ok('stars hidden at noon', dayStars < 0.1, `day stars=${dayStars}`);
  ok('stars visible at midnight', nightStars > 0.5, `night stars=${nightStars}`);
  ok('sun bright at noon, dark at midnight', daySun > nightSun, `${daySun} vs ${nightSun}`);

  // ---- Long-run stability: three full days ----
  TV.reset(20261208);
  const errCount = (window.__TV_ERRORS || []).length;
  for (let i = 0; i < (3 * 1440) / 4; i++) TV.step(4);
  s = TV.stats();
  ok('3-day run raises no errors',
    (window.__TV_ERRORS || []).length === errCount,
    (window.__TV_ERRORS || []).slice(errCount).join(' | '));
  ok('3-day run keeps everyone finite and in-bounds',
    s.villagers.every((v) => Number.isFinite(v.x) && Number.isFinite(v.z)
      && Math.abs(v.x) <= 48 && Math.abs(v.z) <= 48));
  ok('quests progress during play',
    s.quests.completed.length >= 1 || s.quests.index >= 1,
    JSON.stringify(s.quests.completed.map((q) => q.id)));
  ok('rumor feed populated',
    document.getElementById('rumorList').children.length >= 1);

  // ---- Final render sanity ----
  TV.stage.render();
  s = TV.stats();
  ok('still rendering after 3-day run', s.draws > 0, `draws=${s.draws}`);

  const failed = results.filter((r) => !r.pass);
  return {
    total: results.length,
    passed: results.length - failed.length,
    failedCount: failed.length,
    failed,
  };
};
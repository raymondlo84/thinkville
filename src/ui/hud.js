/**
 * HUD: top-left title/clock, top-right stats and the bottom control bar
 * (speed, quests, party, camera, help). Owns all button wiring except
 * the inspector/quest/help panels, which live in panels.js.
 */

export function createHUD({ sim, toast, onCameraReset, onToggleQuests }) {
  const $ = (id) => document.getElementById(id);
  const dayLabel = $('dayLabel');
  const clockLabel = $('clockLabel');
  const goldLabel = $('goldLabel');
  const popLabel = $('popLabel');
  const fpsLabel = $('fpsLabel');
  const speedBtns = [...document.querySelectorAll('#bottomBar button[data-speed]')];

  let prevSpeed = 1;

  function setSpeed(s) {
    if (s > 0) prevSpeed = s;
    sim.speed = s;
    refreshSpeedButtons();
  }

  function refreshSpeedButtons() {
    for (const b of speedBtns) {
      b.classList.toggle('active', Number(b.dataset.speed) === sim.speed);
    }
  }

  for (const b of speedBtns) {
    b.addEventListener('click', () => setSpeed(Number(b.dataset.speed)));
  }

  $('btnParty').addEventListener('click', () => {
    if (!sim.party()) toast.show('Not enough gold for a party!');
  });
  $('btnCam').addEventListener('click', () => onCameraReset());
  $('btnQuests').addEventListener('click', () => onToggleQuests());

  function update() {
    dayLabel.textContent = `Day ${sim.clock.day}`;
    clockLabel.textContent = sim.clock.format();
    goldLabel.textContent = sim.economy.gold;
    popLabel.textContent = sim.villagers.length;
  }

  function updateFps(fps) {
    fpsLabel.textContent = `${fps.value} fps · ${fps.ms} ms`;
  }

  /** Space bar toggles pause without losing the current speed. */
  function togglePause() {
    setSpeed(sim.speed === 0 ? prevSpeed : 0);
  }

  function keySpeed(n) {
    setSpeed(n);
  }

  refreshSpeedButtons();
  return { update, updateFps, setSpeed, togglePause, keySpeed, get speed() { return sim.speed; } };
}
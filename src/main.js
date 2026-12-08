/**
 * Thinkville entry point: wires simulation, stage, world, meshes, UI
 * and input together, then runs the render loop.
 *
 * Exposes window.__TV — a deterministic control surface used by the
 * headless browser test suite (and handy for debugging).
 */
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { RNG } from './core/rng.js';
import { Simulation } from './game/simulation.js';
import { Stage } from './engine/stage.js';
import { buildWorld } from './world/world.js';
import { createVillagerMeshes } from './agents/villagerMesh.js';
import { createBubbleLayer } from './ui/bubbles.js';
import { createHUD } from './ui/hud.js';
import { createPanels } from './ui/panels.js';
import { createToast } from './ui/toast.js';
import { createConfetti } from './ui/confetti.js';

function boot() {
  const canvas = document.getElementById('scene');

  const sim = new Simulation({ seed: CONFIG.seed });
  const stage = new Stage(canvas, CONFIG.seed);
  const world = buildWorld(stage.scene, new RNG(CONFIG.seed ^ 0xa5a5));
  const meshes = createVillagerMeshes(stage.scene, sim.villagers);
  const bubbles = createBubbleLayer(stage.scene);
  const confetti = createConfetti(stage.scene);
  const toast = createToast();

  const panels = createPanels({
    sim,
    toast,
    onDeselect: () => meshes.setSelected(-1),
  });

  const hud = createHUD({
    sim,
    toast,
    onCameraReset: () => stage.resetCamera(),
    onToggleQuests: () => panels.toggleQuests(),
  });

  sim.bus.on('toast', ({ text }) => toast.show(text));
  sim.bus.on('party', () => confetti.burst(new THREE.Vector3(0, 1.2, 0)));

  // ---- Picking: click a villager to inspect them ----
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let downPos = null;

  canvas.addEventListener('pointerdown', (e) => {
    downPos = { x: e.clientX, y: e.clientY };
  });

  canvas.addEventListener('pointerup', (e) => {
    if (!downPos) return;
    const moved = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
    downPos = null;
    if (moved > 6) return; // camera drag, not a click

    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(pointer, stage.camera);
    const hits = raycaster.intersectObjects(meshes.entries.map((en) => en.group), true);
    if (hits.length) {
      let obj = hits[0].object;
      while (obj && obj.userData.villagerIndex === undefined) obj = obj.parent;
      if (obj) {
        const i = obj.userData.villagerIndex;
        meshes.setSelected(i);
        panels.select(sim.villagers[i]);
        return;
      }
    }
    meshes.setSelected(-1);
    panels.deselect();
  });

  // ---- Keyboard shortcuts ----
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
      e.preventDefault();
      hud.togglePause();
    } else if (e.key === '1') {
      hud.keySpeed(1);
    } else if (e.key === '2') {
      hud.keySpeed(2);
    } else if (e.key === '3' || e.key === '4') {
      hud.keySpeed(4);
    } else if (e.key === 'Escape') {
      panels.deselect();
      panels.toggleQuests(false);
      panels.toggleHelp(false);
    }
  });

  // ---- Main loop ----
  let last = performance.now();
  let firstFrame = true;

  function frame(now) {
    const dReal = Math.min((now - last) / 1000, 0.1);
    last = now;

    sim.update(dReal);
    world.update(dReal, sim.clock);
    stage.setEnvironment(sim.clock);
    stage.updateClouds(dReal);
    meshes.sync(sim.villagers, dReal, now / 1000);
    bubbles.sync(sim.villagers);
    confetti.update(dReal);
    hud.update();
    panels.refresh();
    stage.render();
    hud.updateFps(stage.fps);

    if (firstFrame) {
      firstFrame = false;
      const loading = document.getElementById('loading');
      if (loading) loading.remove();
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // ---- Deterministic control surface for bot testing ----
  window.__TV = {
    version: CONFIG.version,
    ready: true,
    sim,
    stage,
    /** Advance the simulation an exact number of game-minutes. */
    step(minutes) { sim.step(minutes); },
    /** Advance by real seconds at the current speed. */
    update(seconds) { sim.update(seconds); },
    setSpeed(s) { hud.setSpeed(s); },
    select(id) {
      const v = sim.villagerById(id);
      if (!v) return false;
      meshes.setSelected(sim.villagers.indexOf(v));
      panels.select(v);
      return true;
    },
    deselect() {
      meshes.setSelected(-1);
      panels.deselect();
    },
    party() { return sim.party(); },
    greet(id) { return sim.greet(id); },
    reset(seed) {
      sim.reset(seed);
      meshes.setSelected(-1);
      panels.deselect();
    },
    stats() {
      return {
        ...sim.stats(),
        fps: stage.fps.value,
        draws: stage.renderer.info.render.calls,
        triangles: stage.renderer.info.render.triangles,
        errors: window.__TV_ERRORS ? window.__TV_ERRORS.length : 0,
        villagers: sim.villagers.map((v) => ({
          id: v.id, name: v.name, state: v.state,
          x: +v.x.toFixed(2), z: +v.z.toFixed(2),
          needs: { ...v.needs },
        })),
      };
    },
  };
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
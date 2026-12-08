/**
 * World assembler: terrain + town + nature, and the per-frame update
 * that animates windmill, water, particles and night lights.
 */
import { buildTerrain } from './terrain.js';
import { buildTown } from './buildings.js';
import { buildNature } from './nature.js';
import { nightFactor } from '../engine/daynight.js';

export function buildWorld(scene, rng) {
  buildTerrain(scene, rng);
  const townRefs = buildTown(scene, rng);
  const natureRefs = buildNature(scene, rng, townRefs.smokeOrigins);

  return {
    update(dReal, clock) {
      if (townRefs.windmill) {
        townRefs.windmill.blades.rotation.z += dReal * 0.7;
      }
      natureRefs.update(dReal);
      const nf = nightFactor(clock.sunAltitude);
      for (const mat of townRefs.nightMats) {
        mat.emissiveIntensity = nf * 2.4;
      }
    },
  };
}
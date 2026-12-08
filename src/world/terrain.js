/**
 * Terrain: grass ground, plaza, paths and visit-spot pads.
 * All geometry is deterministic given the seeded RNG.
 */
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { POIS, PATHS } from './layout.js';

function grassTexture(rng) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#69a24e';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2800; i++) {
    const x = rng.next() * 256;
    const y = rng.next() * 256;
    const s = rng.next() < 0.5 ? 1 : 2;
    g.fillStyle = rng.next() < 0.5 ? 'rgba(88, 148, 68, 0.5)' : 'rgba(126, 182, 96, 0.45)';
    g.fillRect(x, y, s, s);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(26, 26);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildTerrain(scene, rng) {
  const group = new THREE.Group();
  group.name = 'terrain';

  // Ground
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(CONFIG.world.size, CONFIG.world.size),
    new THREE.MeshStandardMaterial({ map: grassTexture(rng), roughness: 1, metalness: 0 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // Plaza disc + rim
  const plaza = new THREE.Mesh(
    new THREE.CircleGeometry(13, 56),
    new THREE.MeshStandardMaterial({ color: 0xc9b48a, roughness: 0.95 }),
  );
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.y = 0.02;
  plaza.receiveShadow = true;
  group.add(plaza);

  const rim = new THREE.Mesh(
    new THREE.RingGeometry(12.3, 13, 56),
    new THREE.MeshStandardMaterial({ color: 0x9a8a68, roughness: 1 }),
  );
  rim.rotation.x = -Math.PI / 2;
  rim.position.y = 0.035;
  rim.receiveShadow = true;
  group.add(rim);

  // Paths from plaza to each spot
  const pathMat = new THREE.MeshStandardMaterial({ color: 0xc4ae83, roughness: 0.95 });
  for (const p of PATHS) {
    const dx = p.to.x - p.from.x;
    const dz = p.to.z - p.from.z;
    const len = Math.hypot(dx, dz);
    const path = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.05, len), pathMat);
    path.position.set((p.from.x + p.to.x) / 2, 0.03, (p.from.z + p.to.z) / 2);
    path.rotation.y = Math.atan2(dx, dz);
    path.receiveShadow = true;
    group.add(path);
  }

  // Small pads at every visit spot
  const padMat = new THREE.MeshStandardMaterial({ color: 0xbfa87e, roughness: 1 });
  for (const poi of POIS) {
    if (poi.id === 'plaza') continue;
    const pad = new THREE.Mesh(new THREE.CircleGeometry(2.1, 24), padMat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(poi.spot.x, 0.045, poi.spot.z);
    pad.receiveShadow = true;
    group.add(pad);
  }

  scene.add(group);
  return group;
}
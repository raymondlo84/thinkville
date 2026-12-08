/**
 * Nature & atmosphere: instanced trees, flowers, bushes, rocks,
 * the shader-driven pond, fountain jet particles and chimney smoke.
 */
import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { POIS, PATHS } from './layout.js';

const WATER_VERT = /* glsl */ `
  uniform float uTime;
  varying vec3 vPos;
  void main() {
    vec3 p = position;
    p.y += sin(p.x * 2.1 + uTime * 1.6) * 0.045 + cos(p.z * 1.7 + uTime * 1.2) * 0.045;
    vPos = p;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const WATER_FRAG = /* glsl */ `
  uniform vec3 uDeep;
  uniform vec3 uShallow;
  uniform float uTime;
  varying vec3 vPos;
  void main() {
    // Smooth overlapping waves — no high-frequency dot patterns.
    float w1 = sin(vPos.x * 2.3 + uTime * 1.7);
    float w2 = cos(vPos.z * 1.9 - uTime * 1.3);
    float w = (w1 + w2) * 0.5;
    vec3 col = mix(uDeep, uShallow, 0.5 + 0.45 * w);
    // One broad, soft moving sheen instead of sparkles.
    float band = smoothstep(0.72, 1.0, sin(vPos.x * 0.8 + vPos.z * 0.6 + uTime * 0.9));
    col += band * 0.10;
    gl_FragColor = vec4(col, 0.93);
  }
`;

function softCircleTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function distToSegment(px, pz, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const len2 = dx * dx + dz * dz || 1;
  let t = ((px - ax) * dx + (pz - az) * dz) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

function treeSpots(rng, count) {
  const spots = [];
  const half = CONFIG.world.size / 2 - 3;
  let guard = 0;
  while (spots.length < count && guard++ < 4000) {
    const x = rng.range(-half, half);
    const z = rng.range(-half, half);
    let ok = true;
    for (const poi of POIS) {
      if (Math.hypot(x - poi.x, z - poi.z) < poi.clearR + 1.5) { ok = false; break; }
      if (Math.hypot(x - poi.spot.x, z - poi.spot.z) < 3.2) { ok = false; break; }
    }
    if (ok) {
      for (const p of PATHS) {
        if (distToSegment(x, z, p.from.x, p.from.z, p.to.x, p.to.z) < 2.7) { ok = false; break; }
      }
    }
    if (ok) {
      for (const s of spots) {
        if (Math.hypot(x - s.x, z - s.z) < 2.3) { ok = false; break; }
      }
    }
    if (ok) spots.push({ x, z, s: rng.range(0.8, 1.45), tint: rng.next() });
  }
  return spots;
}

function buildTrees(scene, rng) {
  const spots = treeSpots(rng, 46);
  const trunkGeo = new THREE.CylinderGeometry(0.16, 0.26, 1.5, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7a5a3a, roughness: 1 });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, spots.length);
  trunks.castShadow = true;

  const canopyGeo = new THREE.IcosahedronGeometry(1.15, 0);
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
  const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, spots.length);
  canopies.castShadow = true;

  const dummy = new THREE.Object3D();
  const greens = [new THREE.Color(0x4e8a3f), new THREE.Color(0x5f9e4a), new THREE.Color(0x3f7a38), new THREE.Color(0x6fae54)];
  spots.forEach((sp, i) => {
    dummy.position.set(sp.x, 0.75 * sp.s, sp.z);
    dummy.scale.setScalar(sp.s);
    dummy.rotation.set(0, sp.tint * Math.PI, 0);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(sp.x, (1.5 + 0.85) * sp.s, sp.z);
    dummy.scale.set(sp.s * 1.05, sp.s * 0.92, sp.s * 1.05);
    dummy.updateMatrix();
    canopies.setMatrixAt(i, dummy.matrix);
    canopies.setColorAt(i, greens[Math.floor(sp.tint * greens.length) % greens.length]);
  });
  trunks.instanceMatrix.needsUpdate = true;
  canopies.instanceMatrix.needsUpdate = true;
  if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
  scene.add(trunks, canopies);
}

function buildFlowersAndBushes(scene, rng) {
  const dummy = new THREE.Object3D();

  // Flowers
  const flowerGeo = new THREE.IcosahedronGeometry(0.1, 0);
  const flowerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 });
  const palette = [0xef476f, 0xffd166, 0xf7f7f7, 0x9b5de5, 0xf4a259];
  const positions = [];
  const garden = POIS.find((p) => p.id === 'garden');
  const pond = POIS.find((p) => p.id === 'pond');
  for (let i = 0; i < 30; i++) { // plaza ring
    const a = rng.range(0, Math.PI * 2);
    const r = rng.range(13.8, 15.6);
    positions.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  for (let i = 0; i < 26; i++) { // garden edges
    positions.push([garden.x + rng.range(-7, 7), garden.z + rng.range(-5.5, 5.5)]);
  }
  for (let i = 0; i < 14; i++) { // pond edges
    const a = rng.range(0, Math.PI * 2);
    const r = rng.range(6.4, 7.6);
    positions.push([pond.x + Math.cos(a) * r, pond.z + Math.sin(a) * r]);
  }
  const flowers = new THREE.InstancedMesh(flowerGeo, flowerMat, positions.length);
  positions.forEach(([x, z], i) => {
    dummy.position.set(x, 0.12, z);
    dummy.scale.setScalar(rng.range(0.7, 1.4));
    dummy.rotation.set(rng.range(0, 1), rng.range(0, Math.PI), 0);
    dummy.updateMatrix();
    flowers.setMatrixAt(i, dummy.matrix);
    flowers.setColorAt(i, new THREE.Color(palette[i % palette.length]));
  });
  flowers.instanceMatrix.needsUpdate = true;
  if (flowers.instanceColor) flowers.instanceColor.needsUpdate = true;
  scene.add(flowers);

  // Bushes near houses
  const bushGeo = new THREE.IcosahedronGeometry(0.55, 0);
  const bushMat = new THREE.MeshStandardMaterial({ color: 0x3f7a38, roughness: 1 });
  const homes = POIS.filter((p) => p.kind === 'house');
  const bushes = new THREE.InstancedMesh(bushGeo, bushMat, homes.length * 3);
  let n = 0;
  for (const h of homes) {
    for (let i = 0; i < 3; i++) {
      const a = rng.range(0, Math.PI * 2);
      const r = rng.range(3.4, 5.2);
      dummy.position.set(h.x + Math.cos(a) * r, 0.35, h.z + Math.sin(a) * r);
      dummy.scale.set(rng.range(0.8, 1.5), rng.range(0.6, 1.0), rng.range(0.8, 1.5));
      dummy.rotation.y = rng.range(0, Math.PI);
      dummy.updateMatrix();
      bushes.setMatrixAt(n++, dummy.matrix);
    }
  }
  bushes.instanceMatrix.needsUpdate = true;
  bushes.castShadow = true;
  scene.add(bushes);

  // Rocks around the pond
  const rockGeo = new THREE.DodecahedronGeometry(0.5, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x8d8d84, roughness: 1 });
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, 16);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + rng.range(-0.15, 0.15);
    const r = rng.range(5.6, 6.3);
    dummy.position.set(pond.x + Math.cos(a) * r, rng.range(0.05, 0.2), pond.z + Math.sin(a) * r);
    dummy.scale.set(rng.range(0.5, 1.1), rng.range(0.4, 0.8), rng.range(0.5, 1.1));
    dummy.rotation.set(rng.range(0, 1), rng.range(0, Math.PI), rng.range(0, 1));
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
  }
  rocks.instanceMatrix.needsUpdate = true;
  rocks.castShadow = true;
  scene.add(rocks);
}

function buildPond(scene, pond) {
  const bed = new THREE.Mesh(
    new THREE.CircleGeometry(5.45, 40),
    new THREE.MeshStandardMaterial({ color: 0x27494f, roughness: 1 }),
  );
  bed.rotation.x = -Math.PI / 2;
  bed.position.set(pond.x, 0.015, pond.z);
  scene.add(bed);

  const geo = new THREE.CircleGeometry(5.4, 48);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uDeep: { value: new THREE.Color(0x2a6272) },
      uShallow: { value: new THREE.Color(0x4fa39c) },
    },
    vertexShader: WATER_VERT,
    fragmentShader: WATER_FRAG,
    transparent: true,
  });
  const water = new THREE.Mesh(geo, mat);
  water.position.set(pond.x, 0.09, pond.z);
  scene.add(water);

  // Lily pads
  const padMat = new THREE.MeshStandardMaterial({ color: 0x4a8a3a, roughness: 0.9 });
  for (let i = 0; i < 4; i++) {
    const pad = new THREE.Mesh(new THREE.CircleGeometry(0.42, 12), padMat);
    pad.rotation.x = -Math.PI / 2;
    const a = (i / 4) * Math.PI * 2 + 0.7;
    pad.position.set(pond.x + Math.cos(a) * 3.2, 0.14, pond.z + Math.sin(a) * 2.8);
    scene.add(pad);
  }
  return mat;
}

function buildFountainJet(scene, origin) {
  const N = 220;
  const pos = new Float32Array(N * 3);
  const phase = new Float32Array(N);
  const angle = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    phase[i] = i / N;
    angle[i] = i * 2.399963; // golden angle
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xd6ecff, size: 0.14, map: softCircleTexture(),
    transparent: true, opacity: 0.95, depthWrite: false,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  scene.add(points);

  return (tReal) => {
    for (let i = 0; i < N; i++) {
      const p = (tReal * 0.85 + phase[i]) % 1;
      const y = origin.y + 4.7 * p - 6.0 * p * p;
      const r = 0.05 + 0.55 * p; // tight column that flares gently
      const a = angle[i] + p * 0.8;
      pos[i * 3] = origin.x + Math.cos(a) * r;
      pos[i * 3 + 1] = Math.max(0.5, y);
      pos[i * 3 + 2] = origin.z + Math.sin(a) * r;
    }
    geo.attributes.position.needsUpdate = true;
  };
}

function buildSmoke(scene, origins) {
  if (!origins.length) return () => {};
  const PER = 22;
  const N = origins.length * PER;
  const pos = new Float32Array(N * 3);
  const meta = [];
  for (let o = 0; o < origins.length; o++) {
    for (let i = 0; i < PER; i++) {
      meta.push({ o, phase: i / PER, drift: (i % 5) * 0.12 });
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xd9d9d9, size: 0.85, map: softCircleTexture(),
    transparent: true, opacity: 0.32, depthWrite: false,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  scene.add(points);

  return (tReal) => {
    for (let i = 0; i < N; i++) {
      const m = meta[i];
      const org = origins[m.o];
      const p = (tReal * 0.22 + m.phase) % 1;
      pos[i * 3] = org.x + Math.sin(tReal * 0.7 + m.phase * 12) * 0.4 * p + m.drift * p * 2.2;
      pos[i * 3 + 1] = org.y + 3.8 * p;
      pos[i * 3 + 2] = org.z + Math.cos(tReal * 0.6 + m.phase * 9) * 0.35 * p;
    }
    geo.attributes.position.needsUpdate = true;
  };
}

export function buildNature(scene, rng, smokeOrigins) {
  buildTrees(scene, rng);
  buildFlowersAndBushes(scene, rng);
  const pond = POIS.find((p) => p.id === 'pond');
  const fountain = POIS.find((p) => p.id === 'fountain');
  const waterMat = buildPond(scene, pond);
  const updateJet = buildFountainJet(scene, new THREE.Vector3(fountain.x, 1.85, fountain.z));
  const updateSmoke = buildSmoke(scene, smokeOrigins);

  return {
    update(dReal) {
      const tReal = performance.now() / 1000;
      waterMat.uniforms.uTime.value = tReal;
      updateJet(tReal);
      updateSmoke(tReal);
    },
  };
}
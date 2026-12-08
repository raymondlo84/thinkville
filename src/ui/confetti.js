/**
 * Confetti burst for parties: a pooled Points system with gravity,
 * per-particle colours and a soft fade-out.
 */
import * as THREE from 'three';

const N = 260;
const GRAVITY = -7.5;
const LIFE = 2.4;

export function createConfetti(scene) {
  const pos = new Float32Array(N * 3);
  const col = new Float32Array(N * 3);
  const vel = new Float32Array(N * 3);
  const life = new Float32Array(N); // -1 = dead

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({
    size: 0.22, vertexColors: true, transparent: true, opacity: 0.95,
    depthWrite: false,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.visible = false;
  scene.add(points);

  const palette = [0xef476f, 0xffd166, 0x4cc9f0, 0x9b5de5, 0x7bb661, 0xff9f1c];
  const tmp = new THREE.Color();
  let age = LIFE; // start "finished"

  function burst(origin) {
    age = 0;
    points.visible = true;
    for (let i = 0; i < N; i++) {
      pos[i * 3] = origin.x + (Math.random() - 0.5) * 2;
      pos[i * 3 + 1] = origin.y + Math.random() * 0.5;
      pos[i * 3 + 2] = origin.z + (Math.random() - 0.5) * 2;
      const a = Math.random() * Math.PI * 2;
      const speed = 2.5 + Math.random() * 5.5;
      vel[i * 3] = Math.cos(a) * speed * 0.55;
      vel[i * 3 + 1] = 4.5 + Math.random() * 5.5;
      vel[i * 3 + 2] = Math.sin(a) * speed * 0.55;
      life[i] = 1;
      tmp.setHex(palette[i % palette.length]);
      col[i * 3] = tmp.r;
      col[i * 3 + 1] = tmp.g;
      col[i * 3 + 2] = tmp.b;
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
  }

  function update(dReal) {
    if (age >= LIFE) return;
    age += dReal;
    const t = age / LIFE;
    mat.opacity = 0.95 * (1 - t * t);
    for (let i = 0; i < N; i++) {
      if (life[i] <= 0) continue;
      vel[i * 3 + 1] += GRAVITY * dReal;
      pos[i * 3] += vel[i * 3] * dReal;
      pos[i * 3 + 1] += vel[i * 3 + 1] * dReal;
      pos[i * 3 + 2] += vel[i * 3 + 2] * dReal;
      if (pos[i * 3 + 1] < 0.05) {
        pos[i * 3 + 1] = 0.05;
        vel[i * 3 + 1] = 0;
        vel[i * 3] *= 0.9;
        vel[i * 3 + 2] *= 0.9;
      }
    }
    geo.attributes.position.needsUpdate = true;
    if (age >= LIFE) points.visible = false;
  }

  return { burst, update };
}
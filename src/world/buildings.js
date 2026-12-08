/**
 * Town buildings: houses, café, shop, windmill, garden, fountain,
 * street lamps and the town sign.
 *
 * Returns references the world update loop needs:
 *  - nightMats: emissive materials switched on after dusk
 *  - smokeOrigins: world-space chimney tips for the smoke particles
 *  - windmill: { blades } group rotated each frame
 */
import * as THREE from 'three';
import { POIS } from './layout.js';

function std(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.92, metalness: 0, ...opts });
}

function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function cyl(rt, rb, h, seg, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function signTexture(text, bg = '#2b2118', fg = '#f4e9c8') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, 512, 128);
  g.strokeStyle = fg;
  g.lineWidth = 6;
  g.strokeRect(10, 10, 492, 108);
  g.fillStyle = fg;
  g.font = '700 52px Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 256, 68);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function makeSign(text, w = 3.6, h = 0.9, bg, fg) {
  const mat = new THREE.MeshStandardMaterial({
    map: signTexture(text, bg, fg), roughness: 0.85,
  });
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), mat);
  m.castShadow = true;
  return m;
}

/** Window material that lights up at night. */
function windowMat(nightMats) {
  const mat = std(0x39424e, { emissive: 0xffc978, emissiveIntensity: 0 });
  nightMats.push(mat);
  return mat;
}

function faceSpot(group, poi) {
  group.position.set(poi.x, 0, poi.z);
  group.rotation.y = Math.atan2(poi.spot.x - poi.x, poi.spot.z - poi.z);
}

function makeHouse(poi, rng, nightMats) {
  const g = new THREE.Group();
  const walls = [0xf1e6c8, 0xe7dfce, 0xefe3c0, 0xe4d8bd];
  const roofs = [0xb03a2e, 0x3f5a7a, 0x6e4a5e, 0x4a6e50];
  const wall = std(walls[rng.int(0, walls.length - 1)]);
  const roof = std(roofs[rng.int(0, roofs.length - 1)]);

  g.add(box(5.6, 3.0, 4.6, wall, 0, 1.5, 0));
  const roofMesh = new THREE.Mesh(new THREE.ConeGeometry(4.5, 2.3, 4), roof);
  roofMesh.rotation.y = Math.PI / 4;
  roofMesh.position.y = 4.15;
  roofMesh.castShadow = true;
  g.add(roofMesh);

  g.add(box(1.0, 1.9, 0.14, std(0x5a3d2b), 0, 0.95, 2.32)); // door
  const wm = windowMat(nightMats);
  g.add(box(0.95, 0.95, 0.1, wm, -1.7, 1.75, 2.32));
  g.add(box(0.95, 0.95, 0.1, wm, 1.7, 1.75, 2.32));
  g.add(box(0.6, 1.5, 0.6, std(0x8a8378), 1.9, 3.9, -1.0)); // chimney
  faceSpot(g, poi);
  return g;
}

function makeCafe(poi, nightMats) {
  const g = new THREE.Group();
  g.add(box(10, 3.6, 7, std(0xf3e7c9), 0, 1.8, 0));
  const roof = new THREE.Mesh(new THREE.ConeGeometry(7.4, 2.6, 4), std(0xb03a2e));
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 4.9;
  roof.castShadow = true;
  g.add(roof);

  // Awning mounted high under the roof eave so it never crosses the sign.
  const awning = box(6.4, 0.14, 1.8, std(0xe23b3b), 0, 3.4, 4.3);
  awning.rotation.x = 0.25;
  g.add(awning);
  g.add(cyl(0.07, 0.07, 3.2, 8, std(0x6e5a44), -3.0, 1.6, 5.0));
  g.add(cyl(0.07, 0.07, 3.2, 8, std(0x6e5a44), 3.0, 1.6, 5.0));

  g.add(box(1.5, 2.3, 0.14, std(0x5a3d2b), 0, 1.15, 3.52)); // door
  const wm = windowMat(nightMats);
  g.add(box(2.7, 1.7, 0.1, wm, -3.0, 1.9, 3.52));
  g.add(box(2.7, 1.7, 0.1, wm, 3.0, 1.9, 3.52));

  const sign = makeSign('THE DAILY GRIND', 4.6, 0.9, '#7c2d24', '#f7e8c8');
  sign.position.set(0, 2.75, 3.56);
  g.add(sign);

  g.add(box(0.8, 2.0, 0.8, std(0x8a8378), -3.2, 5.0, -1.6)); // chimney
  faceSpot(g, poi);
  return { group: g, chimney: new THREE.Vector3(-3.2, 6.1, -1.6) };
}

function makeShop(poi, nightMats) {
  const g = new THREE.Group();
  g.add(box(8, 3.4, 6, std(0xe7dfce), 0, 1.7, 0));
  g.add(box(8.8, 0.5, 6.8, std(0x3f3a5e), 0, 3.65, 0)); // flat roof slab
  const awning = box(5.4, 0.14, 1.7, std(0x574f7a), 0, 2.6, 3.7);
  awning.rotation.x = 0.26;
  g.add(awning);

  g.add(box(1.4, 2.2, 0.14, std(0x4a3f5e), 0, 1.1, 3.02));
  const wm = windowMat(nightMats);
  g.add(box(2.2, 1.5, 0.1, wm, -2.4, 1.8, 3.02));
  g.add(box(2.2, 1.5, 0.1, wm, 2.4, 1.8, 3.02));

  const sign = makeSign('THINKY SHOP', 3.8, 0.95, '#2e2a4a', '#e8dfc8');
  sign.position.set(0, 3.0, 3.12);
  g.add(sign);
  faceSpot(g, poi);
  return g;
}

function makeWindmill(poi) {
  const g = new THREE.Group();
  g.add(cyl(1.7, 2.5, 7.5, 14, std(0xd9cbb2), 0, 3.75, 0));
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.1, 1.7, 14), std(0x6e4a3a));
  roof.position.y = 8.3;
  roof.castShadow = true;
  g.add(roof);
  g.add(box(1.1, 1.9, 0.14, std(0x5a3d2b), 0, 0.95, 2.42));

  // Blade hub on the front, spinning around local z
  const hub = new THREE.Group();
  hub.position.set(0, 6.3, 2.1);
  const axle = cyl(0.16, 0.16, 0.7, 10, std(0x4a3a2a), 0, 0, 0);
  axle.rotation.x = Math.PI / 2;
  hub.add(axle);
  const blades = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i * Math.PI) / 2;
    const blade = box(0.42, 4.6, 0.1, std(0xe8dcc0), 0, 2.5, 0.18);
    const spar = box(0.12, 4.8, 0.12, std(0x6e5a44), 0, 2.4, 0.08);
    arm.add(blade, spar);
    blades.add(arm);
  }
  hub.add(blades);
  g.add(hub);
  faceSpot(g, poi);
  return { group: g, blades };
}

function makeGarden(poi, rng) {
  const g = new THREE.Group();
  g.add(box(11, 0.26, 7.5, std(0x6b4a30), 0, 0.13, 0));

  // Crop rows (instanced)
  const cropGeo = new THREE.IcosahedronGeometry(0.3, 0);
  const cropMat = std(0x7bb661);
  const rows = 4;
  const cols = 9;
  const crops = new THREE.InstancedMesh(cropGeo, cropMat, rows * cols);
  crops.castShadow = true;
  const dummy = new THREE.Object3D();
  let n = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      dummy.position.set(-4.4 + c * 1.1 + rng.range(-0.12, 0.12), 0.42, -2.6 + r * 1.7 + rng.range(-0.12, 0.12));
      const s = rng.range(0.75, 1.25);
      dummy.scale.set(s, s * rng.range(0.8, 1.2), s);
      dummy.rotation.y = rng.range(0, Math.PI);
      dummy.updateMatrix();
      crops.setMatrixAt(n++, dummy.matrix);
    }
  }
  crops.instanceMatrix.needsUpdate = true;
  g.add(crops);

  // Fence posts around the plot
  const postGeo = new THREE.BoxGeometry(0.16, 1.0, 0.16);
  const postMat = std(0x8a6f4d);
  const posts = [];
  for (let x = -5.5; x <= 5.5; x += 1.375) {
    posts.push([x, -3.9]);
    posts.push([x, 3.9]);
  }
  for (let z = -2.6; z <= 2.6; z += 1.3) {
    posts.push([-5.6, z]);
    posts.push([5.6, z]);
  }
  const fence = new THREE.InstancedMesh(postGeo, postMat, posts.length);
  fence.castShadow = true;
  posts.forEach(([x, z], i) => {
    dummy.position.set(x, 0.5, z);
    dummy.scale.set(1, 1, 1);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    fence.setMatrixAt(i, dummy.matrix);
  });
  fence.instanceMatrix.needsUpdate = true;
  g.add(fence);

  faceSpot(g, poi);
  return g;
}

function makeFountain(poi) {
  const g = new THREE.Group();
  const stone = std(0xb9b2a5);
  g.add(cyl(1.8, 2.0, 0.55, 18, stone, 0, 0.27, 0));
  g.add(cyl(0.3, 0.42, 1.15, 12, stone, 0, 1.05, 0));
  g.add(cyl(0.95, 0.72, 0.32, 16, stone, 0, 1.62, 0));
  const pool = new THREE.Mesh(
    new THREE.CircleGeometry(1.62, 24),
    std(0x4f9fe8, { transparent: true, opacity: 0.85, roughness: 0.25 }),
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.5;
  g.add(pool);
  const bowlWater = new THREE.Mesh(
    new THREE.CircleGeometry(0.82, 18),
    std(0x6fb2ef, { transparent: true, opacity: 0.9, roughness: 0.2 }),
  );
  bowlWater.rotation.x = -Math.PI / 2;
  bowlWater.position.y = 1.74;
  g.add(bowlWater);
  g.position.set(poi.x, 0, poi.z);
  return { group: g, jetOrigin: new THREE.Vector3(poi.x, 1.85, poi.z) };
}

function makeLamp(x, z, nightMats) {
  const g = new THREE.Group();
  g.add(cyl(0.08, 0.12, 3.2, 8, std(0x33393f), 0, 1.6, 0));
  const mat = std(0xfff1cf, { emissive: 0xffd9a0, emissiveIntensity: 0, toneMapped: false });
  nightMats.push(mat);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), mat);
  bulb.position.y = 3.35;
  g.add(bulb);
  g.position.set(x, 0, z);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

export function buildTown(scene, rng) {
  const town = new THREE.Group();
  town.name = 'town';
  const nightMats = [];
  const smokeOrigins = [];
  let windmill = null;

  const byId = Object.fromEntries(POIS.map((p) => [p.id, p]));

  for (const poi of POIS) {
    switch (poi.kind) {
      case 'house':
        town.add(makeHouse(poi, rng, nightMats));
        break;
      case 'cafe': {
        const { group, chimney } = makeCafe(poi, nightMats);
        town.add(group);
        smokeOrigins.push({ local: chimney, group });
        break;
      }
      case 'shop':
        town.add(makeShop(poi, nightMats));
        break;
      case 'mill': {
        const { group, blades } = makeWindmill(poi);
        town.add(group);
        windmill = { blades };
        break;
      }
      case 'garden':
        town.add(makeGarden(poi, rng));
        break;
      case 'fountain': {
        const { group } = makeFountain(poi);
        town.add(group);
        break;
      }
      default:
        break; // plaza handled by terrain
    }
  }

  // Street lamps around the plaza (rotated 22.5° so none crowd the fountain)
  const lampAngles = [0, 1, 2, 3].map((i) => (3 * Math.PI) / 8 + (i * Math.PI) / 2);
  for (const a of lampAngles) {
    town.add(makeLamp(Math.cos(a) * 10.5, Math.sin(a) * 10.5, nightMats));
  }

  // Town sign near the south entrance
  const signGroup = new THREE.Group();
  signGroup.add(cyl(0.09, 0.11, 2.2, 8, std(0x5a4632), -1.5, 1.1, 0));
  signGroup.add(cyl(0.09, 0.11, 2.2, 8, std(0x5a4632), 1.5, 1.1, 0));
  const sign = makeSign('THINKVILLE', 3.9, 1.0, '#2b2118', '#f4e9c8');
  sign.position.y = 2.3;
  signGroup.add(sign);
  signGroup.position.set(1.5, 0, 15.5);
  signGroup.rotation.y = -0.35;
  town.add(signGroup);

  scene.add(town);

  // Resolve chimney smoke origins to world space.
  town.updateMatrixWorld(true);
  const worldSmoke = smokeOrigins.map(({ local, group }) =>
    group.localToWorld(local.clone()));

  return { town, nightMats, smokeOrigins: worldSmoke, windmill };
}
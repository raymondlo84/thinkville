/**
 * Villager 3D meshes: stylised blocky characters with swinging limbs,
 * idle breathing, smooth facing and a selection ring.
 * Meshes are keyed by villager index so a deterministic reset keeps them valid.
 */
import * as THREE from 'three';

function part(geo, mat, x, y, z) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

function nameSprite(name) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(12, 16, 10, 0.55)';
  const w = Math.min(240, 24 + name.length * 17);
  const x0 = (256 - w) / 2;
  g.beginPath();
  g.roundRect(x0, 12, w, 40, 20);
  g.fill();
  g.fillStyle = '#f2f0e2';
  g.font = '600 26px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(name, 128, 33);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: tex, transparent: true, depthWrite: false, depthTest: false,
  }));
  sprite.scale.set(2.2, 0.55, 1);
  sprite.renderOrder = 20;
  return sprite;
}

export function createVillagerMeshes(scene, villagers) {
  const entries = villagers.map((v, i) => {
    const group = new THREE.Group();
    group.userData.villagerIndex = i;

    const shirtMat = new THREE.MeshStandardMaterial({ color: v.shirt, roughness: 0.85 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: v.pants, roughness: 0.9 });
    const skinMat = new THREE.MeshStandardMaterial({ color: v.skin, roughness: 0.8 });
    const hairMat = new THREE.MeshStandardMaterial({ color: v.hair, roughness: 0.95 });

    // Legs pivot at the hips so the swing looks right.
    const legGeo = new THREE.BoxGeometry(0.17, 0.55, 0.19);
    const legL = new THREE.Group();
    legL.position.set(-0.14, 0.55, 0);
    legL.add(part(legGeo, pantsMat, 0, -0.27, 0));
    const legR = new THREE.Group();
    legR.position.set(0.14, 0.55, 0);
    legR.add(part(legGeo, pantsMat, 0, -0.27, 0));
    group.add(legL, legR);

    const torso = part(new THREE.BoxGeometry(0.54, 0.62, 0.34), shirtMat, 0, 0.86, 0);
    group.add(torso);

    const armGeo = new THREE.BoxGeometry(0.14, 0.5, 0.16);
    // Slightly darker than the torso + set outward in an A-pose + skin hands,
    // so arms read as separate limbs instead of merging into the body.
    const armMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(v.shirt).multiplyScalar(0.72), roughness: 0.85,
    });
    const handGeo = new THREE.BoxGeometry(0.13, 0.13, 0.16);
    const armL = new THREE.Group();
    armL.position.set(-0.36, 1.1, 0);
    armL.rotation.z = -0.14;
    armL.add(part(armGeo, armMat, 0, -0.24, 0));
    armL.add(part(handGeo, skinMat, 0, -0.52, 0));
    const armR = new THREE.Group();
    armR.position.set(0.36, 1.1, 0);
    armR.rotation.z = 0.14;
    armR.add(part(armGeo, armMat, 0, -0.24, 0));
    armR.add(part(handGeo, skinMat, 0, -0.52, 0));
    group.add(armL, armR);

    group.add(part(new THREE.SphereGeometry(0.25, 16, 12), skinMat, 0, 1.42, 0));
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.265, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
      hairMat,
    );
    hair.position.y = 1.45;
    hair.castShadow = true;
    group.add(hair);

    const label = nameSprite(v.name);
    label.position.y = 2.0;
    group.add(label);

    // Selection ring (hidden until selected)
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.8, 32),
      new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.13; // above path/pad tops (0.095) so it never hides
    ring.visible = false;
    group.add(ring);

    group.position.set(v.x, 0, v.z);
    scene.add(group);

    return { group, legL, legR, armL, armR, torso, ring, seed: i * 1.7 };
  });

  let selectedIndex = -1;

  function setSelected(index) {
    selectedIndex = index;
    entries.forEach((e, i) => { e.ring.visible = i === index; });
  }

  function sync(villagers, dReal, tReal) {
    for (let i = 0; i < entries.length; i++) {
      const v = villagers[i];
      const e = entries[i];
      if (!v) continue;

      e.group.position.set(v.x, 0, v.z);

      // Smooth facing (shortest angular path)
      const diff = Math.atan2(Math.sin(v.facing - e.group.rotation.y), Math.cos(v.facing - e.group.rotation.y));
      e.group.rotation.y += diff * Math.min(1, dReal * 12);

      const walking = v.state === 'walk';
      if (walking) {
        const ph = v.walkPhase;
        const swing = Math.sin(ph) * 0.65;
        e.legL.rotation.x = swing;
        e.legR.rotation.x = -swing;
        e.armL.rotation.x = -swing * 0.8;
        e.armR.rotation.x = swing * 0.8;
        e.torso.position.y = 0.86 + Math.abs(Math.sin(ph)) * 0.045;
      } else {
        // Settle limbs and breathe.
        const k = Math.min(1, dReal * 8);
        e.legL.rotation.x += (0 - e.legL.rotation.x) * k;
        e.legR.rotation.x += (0 - e.legR.rotation.x) * k;
        e.armL.rotation.x += (0 - e.armL.rotation.x) * k;
        e.armR.rotation.x += (0 - e.armR.rotation.x) * k;
        const breathe = 1 + Math.sin(tReal * 2 + e.seed) * 0.015;
        e.torso.scale.y = breathe;
        e.torso.position.y = 0.86;
      }

      if (e.ring.visible) {
        e.ring.material.opacity = 0.75 + Math.sin(tReal * 4) * 0.25;
      }
    }
  }

  return { entries, sync, setSelected, get selectedIndex() { return selectedIndex; } };
}
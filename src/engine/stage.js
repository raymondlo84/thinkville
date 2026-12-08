/**
 * The rendering stage: renderer, camera rig, lights, sky dome, stars,
 * sun/moon discs and drifting clouds. Owns everything that is not the
 * town itself or the villagers.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CONFIG } from '../config.js';
import { sampleDayNight, nightFactor } from './daynight.js';
import { RNG } from '../core/rng.js';

const SKY_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAG = /* glsl */ `
  uniform vec3 uTop;
  uniform vec3 uHorizon;
  varying vec3 vDir;
  void main() {
    float h = clamp(vDir.y, 0.0, 1.0);
    float t = pow(h, 0.55);
    vec3 col = mix(uHorizon, uTop, t);
    gl_FragColor = vec4(col, 1.0);
    // Match the standard material pipeline (tone mapping + output colour
    // space) so the sky and the fog-blended ground meet seamlessly.
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export class Stage {
  constructor(canvas, seed = CONFIG.seed) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, CONFIG.render.maxPixelRatio));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0xbcd7ea, CONFIG.render.fogDensity);

    this.camera = new THREE.PerspectiveCamera(50, 1, 0.1, 600);
    this.camera.position.set(30, 26, 40);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.target.set(0, 1, 0);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.maxPolarAngle = Math.PI * 0.47;
    this.controls.minDistance = 10;
    this.controls.maxDistance = 110;
    this.controls.update();
    this.controls.saveState();

    this._buildLights();
    this._buildSky();
    this._buildStars(seed);
    this._buildDiscs();
    this._buildClouds(seed);

    this.fps = { frames: 0, last: performance.now(), value: 60, ms: 16 };

    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);
    this.resize();
  }

  _buildLights() {
    this.hemi = new THREE.HemisphereLight(0xcfe4ff, 0x5a7a4a, 0.7);
    this.scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight(0xffffff, 2.2);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(CONFIG.render.shadowMapSize, CONFIG.render.shadowMapSize);
    this.sun.shadow.camera.left = -62;
    this.sun.shadow.camera.right = 62;
    this.sun.shadow.camera.top = 62;
    this.sun.shadow.camera.bottom = -62;
    this.sun.shadow.camera.near = 20;
    this.sun.shadow.camera.far = 400;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.05;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);

    this.moon = new THREE.DirectionalLight(0x9db4ff, 0.0);
    this.scene.add(this.moon);
    this.scene.add(this.moon.target);
  }

  _buildSky() {
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: {
        uTop: { value: new THREE.Color(0.27, 0.56, 0.9) },
        uHorizon: { value: new THREE.Color(0.78, 0.88, 0.96) },
      },
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(320, 32, 16), this.skyMat);
    this.scene.add(this.sky);
  }

  _buildStars(seed) {
    const rng = new RNG(seed ^ 0x5eed);
    const N = 760;
    const pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      // random direction, upper hemisphere bias
      const u = rng.next() * 2 - 1;
      const a = rng.next() * Math.PI * 2;
      const y = Math.abs(u) * 0.95 + 0.05;
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      pos[i * 3] = Math.cos(a) * r * 300;
      pos[i * 3 + 1] = y * 300;
      pos[i * 3 + 2] = Math.sin(a) * r * 300;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.starMat = new THREE.PointsMaterial({
      color: 0xf5f2ff, size: 2.5, sizeAttenuation: false,
      transparent: true, opacity: 0, depthWrite: false, fog: false,
    });
    this.stars = new THREE.Points(geo, this.starMat);
    this.scene.add(this.stars);
  }

  _buildDiscs() {
    this.sunDisc = new THREE.Mesh(
      new THREE.SphereGeometry(7, 20, 20),
      new THREE.MeshBasicMaterial({ color: 0xfff2c4, toneMapped: false, fog: false }),
    );
    this.moonDisc = new THREE.Mesh(
      new THREE.SphereGeometry(4.5, 20, 20),
      new THREE.MeshBasicMaterial({ color: 0xe4ebff, toneMapped: false, fog: false }),
    );
    this.scene.add(this.sunDisc, this.moonDisc);
  }

  _buildClouds(seed) {
    const rng = new RNG(seed ^ 0xc10d5);
    this.cloudMat = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      fog: false,
      // A whisper of emissive so night clouds read as dark blue-grey
      // silhouettes instead of pure-black blobs.
      emissive: 0x151b28,
    });
    this.clouds = new THREE.Group();
    this.cloudData = [];
    const puff = new THREE.SphereGeometry(1, 10, 8);
    for (let c = 0; c < 7; c++) {
      const cluster = new THREE.Group();
      const n = 3 + Math.floor(rng.next() * 3);
      for (let i = 0; i < n; i++) {
        const m = new THREE.Mesh(puff, this.cloudMat);
        const s = 2.6 + rng.next() * 3.4;
        m.scale.set(s * 1.5, s * 0.5, s);
        m.position.set((i - n / 2) * 3.4 + rng.next(), rng.next() * 0.8, rng.next() * 2 - 1);
        cluster.add(m);
      }
      cluster.position.set(rng.range(-120, 120), 40 + rng.range(0, 18), rng.range(-110, 110));
      this.clouds.add(cluster);
      this.cloudData.push({ group: cluster, speed: 0.7 + rng.next() * 1.1 });
    }
    this.scene.add(this.clouds);
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  resetCamera() {
    this.controls.reset();
  }

  /** Drive sun/moon/sky/stars/fog from the game clock. */
  setEnvironment(clock) {
    const hour = clock.hour + clock.minute / 60;
    const env = sampleDayNight(hour);
    const nf = nightFactor(clock.sunAltitude);

    this.skyMat.uniforms.uTop.value.setRGB(...env.top, THREE.SRGBColorSpace);
    this.skyMat.uniforms.uHorizon.value.setRGB(...env.horizon, THREE.SRGBColorSpace);

    this.hemi.intensity = env.hemiI;
    this.hemi.color.setRGB(
      0.5 + env.top[0] * 0.5, 0.6 + env.top[1] * 0.4, 0.7 + env.top[2] * 0.3,
    );

    // Sun rides an arc: east at 06:00, overhead at noon, west at 18:00.
    const a = ((clock.minutes - 360) / 1440) * Math.PI * 2;
    const R = 150;
    const sx = Math.cos(a) * R * 0.9;
    const sy = Math.sin(a) * R;
    const sz = R * 0.35;
    this.sun.position.set(sx, sy, sz);
    this.sun.intensity = Math.max(0, env.sunI) * Math.max(0.05, Math.min(1, clock.sunAltitude * 2.2 + 0.55));
    this.sun.color.setRGB(...env.sun);

    this.moon.position.set(-sx, -sy, -sz);
    this.moon.intensity = nf * 0.30;

    this.sunDisc.position.set(sx * 1.9, sy * 1.9, sz * 1.9);
    this.sunDisc.visible = sy > -12;
    this.moonDisc.position.set(-sx * 1.9, -sy * 1.9, -sz * 1.9);
    this.moonDisc.visible = -sy > -12;

    this.starMat.opacity = env.star;

    // Fog mostly matches the horizon colour so the far ground melts into
    // the sky without a hard band at dusk/dawn.
    const fogMix = [
      env.fog[0] * 0.15 + env.horizon[0] * 0.85,
      env.fog[1] * 0.15 + env.horizon[1] * 0.85,
      env.fog[2] * 0.15 + env.horizon[2] * 0.85,
    ];
    this.scene.fog.color.setRGB(...fogMix, THREE.SRGBColorSpace);
    this.renderer.setClearColor(new THREE.Color(...env.horizon));

    // Clouds tint with the sky.
    const tint = 0.55 + 0.45 * Math.max(0, clock.sunAltitude);
    this.cloudMat.color.setRGB(tint, tint, Math.min(1, tint + 0.03));
    this._nightFactor = nf;
  }

  get nightLightFactor() {
    return this._nightFactor ?? 0;
  }

  updateClouds(dReal) {
    for (const c of this.cloudData) {
      c.group.position.x += c.speed * dReal;
      if (c.group.position.x > 140) c.group.position.x = -140;
    }
  }

  render() {
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    // FPS bookkeeping (smoothed over ~0.5s windows).
    const f = this.fps;
    f.frames += 1;
    const now = performance.now();
    if (now - f.last >= 500) {
      f.value = Math.round((f.frames * 1000) / (now - f.last));
      f.ms = +((now - f.last) / f.frames).toFixed(2);
      f.frames = 0;
      f.last = now;
    }
  }
}
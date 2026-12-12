/*
  The couch: three guys sitting on it, one with a mixer on his lap.
  Nothing else in the frame. The camera frames the whole group and keeps it
  in the middle of the screen at any size, so on a phone it sits centred.
*/
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { createDitherSurface } from './shaders/dither.js';
import { createCarpet } from './carpet.js';
import { createLens } from './shaders/lens.js';
import { createCutout, measureCoverage, traceOutlines } from './cutout.js';

/* ── Settings ─────────────────────────────────────────────── */
// Colour sets. Each one colours everything:
// the background, the cut-out (cutout2 is the second colour of its 'double'
// and 'shadow' styles) and every model's dither dots as [dark, light].
const PALETTES = {
  salvia: {   // dusty blue
    background: '#97acc8', cutout: '#ffffff', cutout2: '#12354e',
    couch:   ['#12354e', '#fcc79b'],
    person2: ['#a36aa5', '#f8b6ba'],
    person3: ['#ae5224', '#fdbf68'],
    person1: ['#a62c37', '#ffffff'],
    mixer:   ['#1a7444', '#b5decc'],
    carpet:  ['#40456a', '#b5b1d8'],
  },
  riso: {   // pink and yellow, like a riso print
    background: '#f37f94', cutout: '#f8ed43', cutout2: '#1e0e3f',
    couch:   ['#1c4286', '#bce4e5'],
    person2: ['#111314', '#f8ed43'],
    person3: ['#4f4086', '#f9c1ce'],
    person1: ['#cc1236', '#ffffff'],
    mixer:   ['#00978d', '#ffffff'],
    carpet:  ['#1e0e3f', '#f8b6ba'],
  },
  olive: {   // olive green, 70s
    background: '#c1c494', cutout: '#253122', cutout2: '#fbe6a0',
    couch:   ['#a84222', '#fbe6a0'],
    person2: ['#6450a1', '#bce4e5'],
    person3: ['#644b1e', '#e2b540'],
    person1: ['#ab2439', '#fdd4bd'],
    mixer:   ['#111314', '#f37420'],
    carpet:  ['#437742', '#ebd3a2'],
  },
  lavender: {   // soft lavender
    background: '#b5b1d8', cutout: '#501345', cutout2: '#f5ecc2',
    couch:   ['#00978d', '#f5ecc2'],
    person2: ['#dd4027', '#fcc79b'],
    person3: ['#704357', '#ca92a8'],
    person1: ['#005b8d', '#ffffff'],
    mixer:   ['#cc1236', '#f9c1ce'],
    carpet:  ['#6450a1', '#bce4e5'],
  },
  mint: {   // mint green
    background: '#96d1aa', cutout: '#7d133a', cutout2: '#ffefae',
    couch:   ['#704357', '#e0b3b6'],
    person2: ['#006eb8', '#ffefae'],
    person3: ['#4b3317', '#f3a257'],
    person1: ['#e31f26', '#ffffff'],
    mixer:   ['#112f2c', '#afd472'],
    carpet:  ['#59256a', '#f48067'],
  },
  coral: {   // coral pink with cobalt
    background: '#f58e84', cutout: '#1c4286', cutout2: '#f5ecc2',
    couch:   ['#00978d', '#f5ecc2'],
    person2: ['#6450a1', '#b5b1d8'],
    person3: ['#82241f', '#fdd4bd'],
    person1: ['#111314', '#ffffff'],
    mixer:   ['#6b7140', '#afd472'],
    carpet:  ['#005b8d', '#a7d4e4'],
  },
  concrete: {   // cool grey with red
    background: '#b6bfc1', cutout: '#dd4027', cutout2: '#111314',
    couch:   ['#34454c', '#ffffff'],
    person2: ['#111314', '#ffefae'],
    person3: ['#4b3317', '#eeb480'],
    person1: ['#cc1236', '#ffffff'],
    mixer:   ['#112f2c', '#b5decc'],
    carpet:  ['#051230', '#a5c8d1'],
  },
  night: {   // deep blue, bright yellow
    background: '#12354e', cutout: '#f99d1b', cutout2: '#f27291',
    couch:   ['#00939b', '#bce4e5'],
    person2: ['#bf5892', '#f9c1ce'],
    person3: ['#ae5224', '#fdbf68'],
    person1: ['#a62c37', '#ffffff'],
    mixer:   ['#34454c', '#afd472'],
    carpet:  ['#111314', '#a5c8d1'],
  },
  sienna: {   // the first one: warm ochre
    background: '#bb7125', cutout: '#2b3a6b', cutout2: '#ebdfcc',
    couch:   ['#077783', '#ebdfcc'],
    person2: ['#a36aa5', '#f8b6ba'],
    person3: ['#4b1306', '#cc4306'],
    person1: ['#981518', '#fcf5f8'],
    mixer:   ['#6fa86f', '#fcf5f8'],
    carpet:  ['#2b3a6b', '#ebdfcc'],
  },
};
const LOOK = { palette: 'olive' };   // chosen 2026-12-12, for now
const look = () => PALETTES[LOOK.palette];

// Camera. The group is fitted to the screen first (width / height: how much
// of half the screen it may take, 1 = edge to edge; whichever runs out
// first wins), then the rest moves the camera from that shot.
const FRAME = {
  width:  0.9,
  height: 0.67,
  tilt:   40.5,   // degrees the camera looks down at the couch
  orbit:  1,      // degrees round the couch, + to the right
  fov:    114,    // lens: low = long lens, flatter; high = wide, more depth
  zoom:   2.565,  // 1 = the fitted shot; 2 = twice as close
  shiftX: -0.09,  // moves the group on screen, 1 = half the screen
  shiftY: -0.19,
  roll:   -7.5,   // degrees the picture is tipped
  sway:      0,     // degrees the camera drifts left and right, 0 = still
  swaySpeed: 0.05,  // drifts per second
  fisheye:     0,   // bulge of the lens, 0 = none
  fisheyeZoom: 1,   // crops in to hide the bent corners
};

/* ── Phone preview (temporary, for working on the laptop) ─── */
// On a screen bigger than a phone, the page is drawn at the size an iPhone 13
// shows it in Safari and shown in a frame, scaled down to fit if the window
// is short. That is 390 × 664: the screen is 844 tall, but Safari's address
// and tab bars take the rest. Same size, same picture as on the phone. Set
// to false to turn off.
const PHONE_PREVIEW = true;
const PHONE = { width: 390, height: 664, pixelRatio: 1.5 };

const realPhone = Math.min(window.innerWidth, window.innerHeight) < 768;
const preview = PHONE_PREVIEW && !realPhone;
if (preview) document.documentElement.classList.add('phone-preview');

// The size the page is drawn at, in CSS pixels.
function viewSize() {
  return preview
    ? { w: PHONE.width, h: PHONE.height }
    : { w: window.innerWidth, h: window.innerHeight };
}

function fitPreview() {
  if (!preview) return;
  const s = Math.min(1, (window.innerHeight - 40) / PHONE.height, (window.innerWidth - 40) / PHONE.width);
  document.documentElement.style.setProperty('--preview-scale', s);
}
fitPreview();

/* ── Renderer, scene, camera ──────────────────────────────── */
const canvas = document.getElementById('scene');

// See-through round the models: the cut-out shape and background are
// painted on a flat canvas behind this one.
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setClearColor(0x000000, 0);
renderer.setPixelRatio(preview ? PHONE.pixelRatio : Math.min(window.devicePixelRatio, realPhone ? 1.5 : 2));
renderer.setSize(viewSize().w, viewSize().h, false);

const scene = new THREE.Scene();

const lens = createLens(renderer, look().background);

// The cut-out behind the group (rug, couch, guys, mixer): one flat shape
// following the group's outline in its original pose, with a band round it
// and hard, straight cuts. It does not move.
// Its colours come from the palette. width: the band round the group, in CSS px, the
// same all round; cut: how far a straight cut may stand off the group's
// edge, in CSS px (higher = fewer, longer, blockier cuts); breaks: CSS px
// between extra corners that break up long cuts (0 = none, for now); jag:
// CSS px those corners stick out, for an uneven, hand-cut edge; follow: how
// many times a second the shape is re-cut to follow the guys (0 = it stays
// still, cut round the original pose).
// style: one of CUTOUT_STYLES (cutout.js); opacity: 0 = see-through, 1 = solid.
const CUTOUT = { style: 'blocky', opacity: 0.13, width: 8.5, cut: 6, breaks: 0, jag: 0, follow: 3 };

const cutoutCanvas = document.querySelector('.cutout');
const cutout = createCutout(cutoutCanvas);

function drawCutout() {
  const pr = renderer.getPixelRatio();
  cutout.draw({
    background: look().background,
    style: CUTOUT.style,
    color: look().cutout,
    color2: look().cutout2,
    width: CUTOUT.width * pr,
    cut: CUTOUT.cut * pr,
    breaks: CUTOUT.breaks * pr,
    jag: CUTOUT.jag * pr,
    opacity: CUTOUT.opacity,
  });
}

// Colours everything from the chosen palette: background (also round the
// lens, on the page and the phone's toolbar tint), cut-out and models.
function applyPalette() {
  const p = look();
  for (const [id, model] of Object.entries(looks)) {
    [model.params.colorBack, model.params.colorFront] = p[id];
    model.apply();
  }
  lens.setOutside(p.background);
  if (!preview) document.body.style.background = p.background;   // the preview keeps its grey surround
  document.querySelector('meta[name="theme-color"]').setAttribute('content', p.background);
  drawCutout();
}

lens.setSize();

// Each model is drawn in dither dots of two colours of its own, from the
// Sloboda palette (names in assets/palette.js).
const surface = createDitherSurface({ pixelRatio: renderer.getPixelRatio() });
// Two looks the user liked. DITHER picks which one the page uses.
const DITHER_LOOKS = {
  // First version: same settings on every model.
  first: {
    couch:   { colorBack: 'teal',    colorFront: 'bone',   type: '4x4', size: 2, brightness: 0, contrast: 1 },
    person2: { colorBack: 'orange',  colorFront: 'yellow', type: '4x4', size: 2, brightness: 0, contrast: 1 },
    person3: { colorBack: 'umber',   colorFront: 'orange', type: '4x4', size: 2, brightness: 0, contrast: 1 },
    person1: { colorBack: 'crimson', colorFront: 'white',  type: '4x4', size: 2, brightness: 0, contrast: 1 },
    mixer:   { colorBack: 'green',   colorFront: 'white',  type: '4x4', size: 2, brightness: 0, contrast: 1 },
    carpet:  { colorBack: 'indigo',  colorFront: 'bone',    type: '4x4', size: 2, brightness: 0, contrast: 1 },
  },
  // Tuned per model with the sliders (2026-12-11).
  tuned: {
    couch:   { colorBack: 'teal',    colorFront: 'bone',   type: '4x4', size: 2,   brightness: 0,     contrast: 1 },
    person2: { colorBack: 'violet',  colorFront: 'corinthian', type: '4x4', size: 1.5, brightness: 0, contrast: 0.69 },   // was orange / yellow
    person3: { colorBack: 'umber',   colorFront: 'orange', type: '4x4', size: 1.5, brightness: -0.17, contrast: 1 },
    person1: { colorBack: 'crimson', colorFront: 'white',  type: '4x4', size: 2,   brightness: -0.17, contrast: 1.49 },
    mixer:   { colorBack: 'green',   colorFront: 'white',  type: '4x4', size: 1.5, brightness: -0.19, contrast: 1.03 },
    carpet:  { colorBack: 'indigo',  colorFront: 'bone',    type: '4x4', size: 2,  brightness: -0.38, contrast: 2.86 },
  },
};
const DITHER = 'tuned';

// person1 = guy on the right, person2 = left, person3 = middle.
// Colours are set by the palette (applyPalette); the rest from here.
const looks = {};   // each model's live dither settings
function paint(id, root) {
  looks[id] = surface.cover(root, { ...DITHER_LOOKS[DITHER][id] });
}

/* ── Carpet ───────────────────────────────────────────────── */
// A flat rug on the floor under the couch.
const carpet = createCarpet('../assets/images/carpet.webp');
paint('carpet', carpet.mesh);
scene.add(carpet.mesh);

const camera = new THREE.PerspectiveCamera(FRAME.fov, viewSize().w / viewSize().h, 0.1, 500);

/* ── Light ────────────────────────────────────────────────── */
// Fill: flat, from everywhere, so the shadow side is not pure black.
const ambient = new THREE.AmbientLight(0xffffff, 1);
scene.add(ambient);

// Key: one light from a direction, aimed at the middle of the couch.
// x, y, z are measured from the couch's centre.
const LIGHT = { x: 29, y: 26, z: 40, intensity: 10, color: '#ffffff', ambient: 2 };

const keyLight = new THREE.DirectionalLight(LIGHT.color, LIGHT.intensity);
scene.add(keyLight, keyLight.target);

function applyLight() {
  const c = groupBox.isEmpty() ? new THREE.Vector3() : groupBox.getCenter(new THREE.Vector3());
  keyLight.target.position.copy(c);
  keyLight.position.set(c.x + LIGHT.x, c.y + LIGHT.y, c.z + LIGHT.z);
  keyLight.intensity = LIGHT.intensity;
  keyLight.color.set(LIGHT.color);
  ambient.intensity = LIGHT.ambient;
}

/* ── Models ───────────────────────────────────────────────── */
// The models are packed with meshopt (tools/optimize-models.mjs).
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const load = (src) => loader.loadAsync(src);

const MODELS = '../assets/models/';

// Everything is placed inside one group, so the whole couch moves together.
const couchGroup = new THREE.Group();
couchGroup.position.set(-0.72, 0, -10.75);
couchGroup.scale.setScalar(1.21);
scene.add(couchGroup);

const PLACE = {
  couch:   { x: -0.6,  y: -0.1, z: 4,    rotY: 45,  scale: [231, 231, 231 * 1.31] },
  person1: { x: 4.34,  y: 0,    z: 7.11, rotY: -8,  scale: 0.151 },
  person2: { x: -4.27, y: 2.49, z: 3.02, rotY: 27,  scale: 0.146 },
  person3: { x: 0.36,  y: 0,    z: 5.33, rotY: -10, scale: 0.155 },
  mixer:   { x: -0.05, y: 3.95, z: 8.6,  rotX: 1, rotY: 167, rotZ: 2, scale: 0.06 },
};

const deg = (d) => d * Math.PI / 180;
function place(obj, p) {
  obj.position.set(p.x, p.y, p.z);
  obj.rotation.set(deg(p.rotX || 0), deg(p.rotY || 0), deg(p.rotZ || 0));
  if (Array.isArray(p.scale)) obj.scale.set(...p.scale);
  else obj.scale.setScalar(p.scale);
  couchGroup.add(obj);
}

const mixers = [];
/* ── Mixer disks ──────────────────────────────────────────── */
// The mixer is one solid piece, so the two disks are cut out of it here and
// turned on their own. Centres and radius are in the model's own units,
// measured from the original file. The packed file stores the points in a
// shrunk box and scales them back up, so they are converted into that box.
const DISKS = {
  centres: [[-26.19, 0.81], [26.35, 0.81]],
  radius: 8.6,
  rpm: 33.3,           // turns per minute, like a record
};
const disks = [];

function cutDisks(root) {
  let body = null;
  root.traverse((c) => {
    if (c.isMesh && (!body || c.geometry.attributes.position.count > body.geometry.attributes.position.count)) body = c;
  });
  if (!body || !body.geometry.index) return;

  const geo = body.geometry;
  const pos = geo.attributes.position;
  const index = geo.index.array;
  const keep = [];
  const parts = DISKS.centres.map(() => []);

  // From the model's units into the mesh's own (packed) units.
  body.updateMatrix();
  const toLocal = body.matrix.clone().invert();
  const centres = DISKS.centres.map(([x, y]) => new THREE.Vector3(x, y, 0).applyMatrix4(toLocal));
  const radius = DISKS.radius / body.scale.x;
  const r2 = radius * radius;
  const inside = (i, { x: cx, y: cy }) => {
    const dx = pos.getX(i) - cx, dy = pos.getY(i) - cy;
    return dx * dx + dy * dy < r2;
  };

  // A triangle belongs to a disk only if all three corners are on it.
  for (let k = 0; k < index.length; k += 3) {
    const a = index[k], b = index[k + 1], c = index[k + 2];
    const d = centres.findIndex((ctr) => inside(a, ctr) && inside(b, ctr) && inside(c, ctr));
    (d === -1 ? keep : parts[d]).push(a, b, c);
  }
  geo.setIndex(keep);

  centres.forEach((centre, d) => {
    // Same points as the body, its own triangles.
    const part = new THREE.BufferGeometry();
    for (const [name, attr] of Object.entries(geo.attributes)) part.setAttribute(name, attr);
    part.setIndex(parts[d]);

    // Turn round the disk's own centre: the pivot sits on the centre and
    // the disk is shifted back by the same amount inside it.
    const pivot = new THREE.Object3D();
    pivot.position.copy(centre);
    const disk = new THREE.Mesh(part, body.material);
    disk.position.copy(centre).negate();
    pivot.add(disk);
    body.add(pivot);
    disks.push(pivot);
  });
}

function spinDisks(dt) {
  const turn = dt * DISKS.rpm / 60 * Math.PI * 2;
  for (const pivot of disks) pivot.rotation.z += turn;
}

async function loadAll() {
  const [couch, mixer, p1, p2, p3] = await Promise.all([
    load(MODELS + 'couch.glb'),
    load(MODELS + 'mixer.glb'),
    load(MODELS + 'person1-sit.glb'),
    load(MODELS + 'person2-sit.glb'),
    load(MODELS + 'person3-sit.glb'),
  ]);

  paint('couch', couch.scene);
  place(couch.scene, PLACE.couch);

  cutDisks(mixer.scene);
  paint('mixer', mixer.scene);
  place(mixer.scene, PLACE.mixer);

  [['person1', p1], ['person2', p2], ['person3', p3]].forEach(([id, gltf]) => {
    paint(id, gltf.scene);
    place(gltf.scene, PLACE[id]);
    if (gltf.animations.length) {
      const m = new THREE.AnimationMixer(gltf.scene);
      m.clipAction(gltf.animations[0]).play();
      mixers.push(m);
    }
  });
}

/* ── Framing ──────────────────────────────────────────────── */
// Measured once, in the sitting pose, so the box follows the bodies rather
// than the models' rest pose.
const groupBox = new THREE.Box3();

function measure() {
  mixers.forEach((m) => m.update(0));
  scene.updateMatrixWorld(true);
  groupBox.makeEmpty().expandByObject(couchGroup, true);
}

const corners = Array.from({ length: 8 }, () => new THREE.Vector3());
const ndc = new THREE.Vector3();

function projectedBounds() {
  const { min, max } = groupBox;
  let i = 0;
  for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) {
    corners[i++].set(x, y, z);
  }
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const c of corners) {
    ndc.copy(c).project(camera);
    x0 = Math.min(x0, ndc.x); x1 = Math.max(x1, ndc.x);
    y0 = Math.min(y0, ndc.y); y1 = Math.max(y1, ndc.y);
  }
  return { x0, x1, y0, y1 };
}

// Point the camera at the group, then move it back or forward until the
// group fills FRAME, and shift it so the group sits in the middle.
const shot = { target: new THREE.Vector3(), dist: 1 };

function direction(orbitDeg) {
  const t = deg(FRAME.tilt), o = deg(orbitDeg);
  return new THREE.Vector3(Math.sin(o) * Math.cos(t), Math.sin(t), Math.cos(o) * Math.cos(t));
}

function frame() {
  const { w, h } = viewSize();
  camera.aspect = w / h;
  camera.fov = FRAME.fov;
  camera.clearViewOffset();
  camera.updateProjectionMatrix();
  if (groupBox.isEmpty()) return;

  const target = groupBox.getCenter(new THREE.Vector3());
  const dir = direction(FRAME.orbit);
  let dist = groupBox.getSize(new THREE.Vector3()).length() * 2;

  for (let pass = 0; pass < 4; pass++) {
    camera.position.copy(target).addScaledVector(dir, dist);
    camera.lookAt(target);
    camera.updateMatrixWorld();

    const b = projectedBounds();
    const halfW = (b.x1 - b.x0) / 2, halfH = (b.y1 - b.y0) / 2;
    const midX = (b.x0 + b.x1) / 2, midY = (b.y0 + b.y1) / 2;

    // Re-centre: slide the target by the off-centre amount, in world units
    // at the target's distance.
    const viewH = Math.tan(deg(camera.fov) / 2) * dist;
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
    target.addScaledVector(right, midX * viewH * camera.aspect);
    target.addScaledVector(up, midY * viewH);

    dist *= Math.max(halfW / FRAME.width, halfH / FRAME.height);
  }

  shot.target.copy(target);
  shot.dist = dist;

  // Shift slides the picture, not the camera, so the view does not change.
  camera.setViewOffset(w, h, -FRAME.shiftX * w / 2, FRAME.shiftY * h / 2, w, h);
  placeCamera(0);
}

// Puts the camera on the shot, plus the sway at this moment.
function placeCamera(time) {
  const sway = FRAME.sway * Math.sin(time * FRAME.swaySpeed * Math.PI * 2);
  camera.position.copy(shot.target).addScaledVector(direction(FRAME.orbit + sway), shot.dist / Math.max(FRAME.zoom, 0.01));
  camera.lookAt(shot.target);
  camera.rotateZ(deg(FRAME.roll));
}

// Measures the cut-out from the group: as it stands right now when it
// follows them, otherwise in its original pose (the start of the animation).
function measureCutout() {
  const buffer = renderer.getDrawingBufferSize(new THREE.Vector2());
  if (cutoutCanvas.width !== buffer.x || cutoutCanvas.height !== buffer.y) cutout.setSize(buffer.x, buffer.y);
  const times = mixers.map((m) => m.time);
  const coverage = measureCoverage(renderer, scene, camera, 1, () => {
    if (!CUTOUT.follow) mixers.forEach((m) => m.setTime(0));
  });
  if (!CUTOUT.follow) mixers.forEach((m, i) => m.setTime(times[i]));   // carry on where they were
  cutout.setOutlines(traceOutlines(coverage), buffer.x / coverage.w);
  drawCutout();
}

let sinceCut = 0;

let remeasure = 0;
function resize() {
  fitPreview();
  renderer.setSize(viewSize().w, viewSize().h, false);
  lens.setSize();
  frame();
  // Measuring takes a moment: wait until the resizing stops.
  clearTimeout(remeasure);
  if (mixers.length) remeasure = setTimeout(measureCutout, 200);
}
window.addEventListener('resize', resize);

/* ── Loop ─────────────────────────────────────────────────── */
const clock = new THREE.Clock();

function tick() {
  const dt = Math.min(clock.getDelta(), 0.1);
  if (FRAME.sway) placeCamera(clock.elapsedTime);

  mixers.forEach((m) => m.update(dt));
  spinDisks(dt);

  // Re-cut the shape round them a few times a second.
  sinceCut += dt;
  if (CUTOUT.follow > 0 && sinceCut >= 1 / CUTOUT.follow) {
    sinceCut = 0;
    measureCutout();
  }

  lens.render((target) => {
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
  }, FRAME.fisheye, FRAME.fisheyeZoom);
}

loadAll().then(() => {
  measure();
  frame();
  applyLight();
  applyPalette();
  measureCutout();
  renderer.setAnimationLoop(tick);
  canvas.classList.add('is-ready');
  cutoutCanvas.classList.add('is-ready');

}).catch((err) => console.error('Couch scene failed to load:', err));

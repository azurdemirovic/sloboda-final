/*
  Morning at Sloboda: grandpa reading the newspaper at a table outside.
  The other side of the turning stage from the couch (kauc/); built here
  on its own first, to be joined with the couch later.

  The camera is the couch scene's: the same settings (FRAME), fitted to the
  same box (FRAME_BOX, where the couch group stands), so the two scenes are
  seen from exactly the same place.
*/
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { createDitherSurface } from '../kauc/shaders/dither.js';
import { createLens } from '../kauc/shaders/lens.js';
import { createCameraPanel } from '../kauc/camera-panel.js';
import { createLooksPanel } from './looks-panel.js';

/* ── Settings ─────────────────────────────────────────────── */
// Colours: the background and every model's dither dots as [dark, light].
const PALETTE = {
  background: '#000000',
  table:     ['#077783', '#ebdfcc'],
  chair:     ['#2b3a6b', '#002aff'],
  grandpa:   ['#4b1306', '#cc4306'],
  newspaper: ['#4b1306', '#fcf5f8'],
};

// The couch scene's camera (kauc/scene.js, FRAME).
const FRAME = {
  width:  0.9,
  height: 0.67,
  tilt:   40.5,
  orbit:  1,
  fov:    117,   // the couch scene has 114
  zoom:   2.565,
  shiftX: -0.09,
  shiftY: -0.19,
  roll:   -7.5,
  sway:      0,
  swaySpeed: 0.05,
  fisheye:     0,
  fisheyeZoom: 1,
};

// Where the couch group stands (its box, measured in the couch scene). The
// camera is fitted to this, not to what is here, so it stays put.
const FRAME_BOX = new THREE.Box3(
  new THREE.Vector3(-11.09, -0.121, -13.356),
  new THREE.Vector3(8.761, 10.148, 2.885),
);

// Sizes: the models are in metres; the couch scene is about 7.8 units to a
// metre (from the people sitting on the couch).
const METRE = 7.8;

// Where everything stands (rotations in degrees), set with the sliders
// (2026-12-16).
const PLACE = {
  table:     { x: -4.75, y: -0.25, z: -0.5,  rotX: 0,   rotY: -45,   rotZ: 0,    scale: 6.8 },
  chair:     { x: -3.4,  y: 0.2,   z: -1.25, rotX: 105, rotY: 28,    rotZ: -118, scale: 7.8 },
  grandpa:   { x: -0.75, y: -0.7,  z: -2.55, rotX: 0,   rotY: -64.5, rotZ: 0,    scale: 6.8 },
  newspaper: { x: -4.15, y: 5.95,  z: -0.5,  rotX: 92,  rotY: -3,    rotZ: -121, scale: 3.55 },   // between his hands
};

// All of it together, moved as one: from where PLACE puts it, turned and
// sized round its middle (GROUP_MIDDLE).
const GROUP = { x: -3.2, y: -0.95, z: -3.2, rotX: 0, rotY: 47.5, rotZ: 0, scale: 1.365 };
const GROUP_MIDDLE = new THREE.Vector3(-2.8, 0, -1);

// Grandpa's arms: turned on top of his sitting idle, in degrees, round each
// joint's own axes (Mixamo's bones). 0 = as the idle has them. Set with the
// sliders (2026-12-16) to hold the newspaper open. The two sides' joints are
// mirror images, so the same pose on the other side is x, -y, -z.
const POSE = {
  LeftShoulder:  { x: -1, y: 0,   z: 0 },
  LeftArm:       { x: -5, y: 0,   z: 13 },
  LeftForeArm:   { x: 75, y: -56, z: 114 },
  LeftHand:      { x: 0,  y: 0,   z: 0 },
  RightShoulder: { x: -1, y: 0,   z: 0 },
  RightArm:      { x: -5, y: 0,   z: -13 },
  RightForeArm:  { x: 75, y: 56,  z: -114 },
  RightHand:     { x: 0,  y: 0,   z: 0 },
};
// Grandpa's idle plays at this speed (1 = as made).
const IDLE_SPEED = 0.5;

// The newspaper goes along with his hands as they move in the idle: how
// much of their moving (0 = stays put, 1 = all of it) and of their turning.
// It stands where PLACE says when the hands are where they are on average.
const HOLD = { move: 0.8, turn: 0.6 };

// Left out for now (still in PLACE and PALETTE, to come back).
const HIDDEN = [];

// The light, aimed at the middle of the box; x, y, z from there. Set with
// the sliders (2026-12-16).
const LIGHT = { x: -8, y: 26, z: 24, intensity: 12.1, color: '#ffffff', ambient: 1.3 };

/* ── Phone preview (temporary, for working on the laptop) ─── */
// As in the couch scene: drawn at an iPhone 13's size in Safari.
const PHONE_PREVIEW = true;
const PHONE = { width: 390, height: 664, pixelRatio: 1.5 };

const realPhone = Math.min(window.innerWidth, window.innerHeight) < 768;
const preview = PHONE_PREVIEW && !realPhone;
if (preview) document.documentElement.classList.add('phone-preview');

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
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setClearColor(0x000000, 0);
renderer.setPixelRatio(preview ? PHONE.pixelRatio : Math.min(window.devicePixelRatio, realPhone ? 1.5 : 2));
renderer.setSize(viewSize().w, viewSize().h, false);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(FRAME.fov, viewSize().w / viewSize().h, 0.1, 500);
const lens = createLens(renderer, PALETTE.background);
lens.setSize();

if (!preview) document.body.style.background = PALETTE.background;
document.querySelector('.stage').style.background = PALETTE.background;
document.querySelector('meta[name="theme-color"]').setAttribute('content', PALETTE.background);

/* ── Dots ─────────────────────────────────────────────────── */
const surface = createDitherSurface({ pixelRatio: renderer.getPixelRatio() });
// Each model's dots: type (random, 2x2, 4x4, 8x8), size (screen pixels),
// brightness (towards the light colour +, the dark -), contrast.
// Set with the sliders (2026-12-16).
const DOTS = {
  table:     { type: '4x4', size: 2,   brightness: -0.59, contrast: 1.01 },
  chair:     { type: '4x4', size: 1.5, brightness: -0.36, contrast: 0.06 },
  grandpa:   { type: '4x4', size: 1.5, brightness: -0.5,  contrast: 0.99 },
  newspaper: { type: '4x4', size: 1.5, brightness: -0.5,  contrast: 0.72 },
};
const looks = {};   // each model's live dither settings
function paint(id, root) {
  const [colorBack, colorFront] = PALETTE[id];
  looks[id] = surface.cover(root, { ...DOTS[id], colorBack, colorFront });
}

// Colours and dots everything from PALETTE and DOTS again (after the
// sliders change them).
function applyLooks() {
  const bg = PALETTE.background;
  lens.setOutside(bg);
  if (!preview) document.body.style.background = bg;
  document.querySelector('.stage').style.background = bg;
  document.querySelector('meta[name="theme-color"]').setAttribute('content', bg);
  for (const [id, look] of Object.entries(looks)) {
    Object.assign(look.params, DOTS[id]);
    [look.params.colorBack, look.params.colorFront] = PALETTE[id];
    look.apply();
  }
}

/* ── Light ────────────────────────────────────────────────── */
const ambient = new THREE.AmbientLight(0xffffff, LIGHT.ambient);
const keyLight = new THREE.DirectionalLight(LIGHT.color, LIGHT.intensity);
const middle = FRAME_BOX.getCenter(new THREE.Vector3());
keyLight.target.position.copy(middle);
scene.add(ambient, keyLight, keyLight.target);
function applyLight() {
  keyLight.position.set(middle.x + LIGHT.x, middle.y + LIGHT.y, middle.z + LIGHT.z);
  keyLight.intensity = LIGHT.intensity;
  keyLight.color.set(LIGHT.color);
  ambient.intensity = LIGHT.ambient;
}
applyLight();

/* ── Guides (temporary, for placing) ──────────────────────── */
// The couch's box, and the floor.
const guides = new THREE.Group();
guides.add(new THREE.Box3Helper(FRAME_BOX, 0xff3366));
const grid = new THREE.GridHelper(60, 60, 0x888888, 0x444444);
grid.position.set(middle.x, 0, middle.z);
guides.add(grid);
scene.add(guides);

/* ── Models ───────────────────────────────────────────────── */
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const MODELS = '../assets/models/';
const FILES = { table: 'table', chair: 'chair', grandpa: 'grandpa-sit', newspaper: 'newspaper' };

const deg = (d) => d * Math.PI / 180;
const items = {};
const mixers = [];   // grandpa's idle, on a loop
let idle = null;     // and the idle itself

// The group: the outer one sits on the middle and turns and sizes; the inner
// one moves everything back by the middle, so with GROUP at 0 nothing moves.
const group = new THREE.Group();
const inner = new THREE.Group();
inner.position.copy(GROUP_MIDDLE).negate();
group.add(inner);
scene.add(group);
function placeGroup() {
  const g = GROUP;
  group.position.set(GROUP_MIDDLE.x + g.x, GROUP_MIDDLE.y + g.y, GROUP_MIDDLE.z + g.z);
  group.rotation.set(deg(g.rotX), deg(g.rotY), deg(g.rotZ));
  group.scale.setScalar(g.scale);
}
placeGroup();

// Grandpa's arm joints, found by name once he has loaded.
const joints = {};
const turn = new THREE.Quaternion();
const euler = new THREE.Euler();
function poseArms() {
  for (const [name, bone] of Object.entries(joints)) {
    const p = POSE[name];
    if (!p.x && !p.y && !p.z) continue;
    turn.setFromEuler(euler.set(deg(p.x), deg(p.y), deg(p.z)));
    bone.quaternion.multiply(turn);
  }
}
function place(id) {
  const obj = items[id], p = PLACE[id];
  obj.position.set(p.x, p.y, p.z);
  obj.rotation.set(deg(p.rotX), deg(p.rotY), deg(p.rotZ));
  obj.scale.setScalar(p.scale);
}

async function loadAll() {
  const shown = Object.entries(FILES).filter(([id]) => !HIDDEN.includes(id));
  await Promise.all(shown.map(async ([id, file]) => {
    const gltf = await loader.loadAsync(MODELS + file + '.glb');
    items[id] = gltf.scene;
    paint(id, gltf.scene);
    place(id);
    inner.add(gltf.scene);
    gltf.scene.traverse((c) => {
      const name = c.isBone && c.name.replace(/^mixamorig:?/, '');
      if (name in POSE) joints[name] = c;
    });
    if (gltf.animations.length) {
      const m = new THREE.AnimationMixer(gltf.scene);
      idle = m.clipAction(gltf.animations[0]).setEffectiveTimeScale(IDLE_SPEED).play();   // loops by itself
      mixers.push(m);
    }
  }));
}

/* ── The newspaper in his hands ───────────────────────────── */
// Where the hands are (in the group, where PLACE measures), the point
// between them and the line from one to the other.
const handL = new THREE.Vector3(), handR = new THREE.Vector3();
function hands(mid, line) {
  items.grandpa.updateMatrixWorld(true);
  joints.LeftHand.getWorldPosition(handL);
  joints.RightHand.getWorldPosition(handR);
  inner.worldToLocal(handL);
  inner.worldToLocal(handR);
  mid.copy(handL).add(handR).multiplyScalar(0.5);
  line.copy(handR).sub(handL).normalize();
}

// The hands on average, over the whole idle: where the paper stands as
// PLACE has it.
const restMid = new THREE.Vector3(), restLine = new THREE.Vector3();
let holding = false;
function measureHands() {
  if (!items.newspaper || !joints.LeftHand || !mixers.length) return;
  scene.updateMatrixWorld(true);
  const mixer = mixers[0];
  const action = idle;
  const length = action.getClip().duration;
  const mid = new THREE.Vector3(), line = new THREE.Vector3();
  const SAMPLES = 40;
  for (let i = 0; i < SAMPLES; i++) {
    action.time = (i / SAMPLES) * length;
    mixer.update(0);
    poseArms();
    hands(mid, line);
    restMid.add(mid);
    restLine.add(line);
  }
  restMid.divideScalar(SAMPLES);
  restLine.normalize();
  action.time = 0;
  mixer.update(0);
  holding = true;
}

// Each frame: moved and turned by HOLD's share of how far the hands are
// from their average.
const nowMid = new THREE.Vector3(), nowLine = new THREE.Vector3();
const follow = new THREE.Quaternion(), still = new THREE.Quaternion();
const paperTurn = new THREE.Quaternion(), paperEuler = new THREE.Euler();
function holdPaper() {
  if (!holding) return;
  const paper = items.newspaper, p = PLACE.newspaper;
  hands(nowMid, nowLine);
  paper.position.set(p.x, p.y, p.z).addScaledVector(nowMid.sub(restMid), HOLD.move);
  follow.setFromUnitVectors(restLine, nowLine);
  still.identity().slerp(follow, HOLD.turn);
  paperTurn.setFromEuler(paperEuler.set(deg(p.rotX), deg(p.rotY), deg(p.rotZ)));
  paper.quaternion.copy(still).multiply(paperTurn);
}

/* ── Framing (as in the couch scene) ──────────────────────── */
const corners = Array.from({ length: 8 }, () => new THREE.Vector3());
const ndc = new THREE.Vector3();

function projectedBounds() {
  const { min, max } = FRAME_BOX;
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

  const target = FRAME_BOX.getCenter(new THREE.Vector3());
  const dir = direction(FRAME.orbit);
  let dist = FRAME_BOX.getSize(new THREE.Vector3()).length() * 2;

  for (let pass = 0; pass < 4; pass++) {
    camera.position.copy(target).addScaledVector(dir, dist);
    camera.lookAt(target);
    camera.updateMatrixWorld();

    const b = projectedBounds();
    const halfW = (b.x1 - b.x0) / 2, halfH = (b.y1 - b.y0) / 2;
    const midX = (b.x0 + b.x1) / 2, midY = (b.y0 + b.y1) / 2;

    const viewH = Math.tan(deg(camera.fov) / 2) * dist;
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
    target.addScaledVector(right, midX * viewH * camera.aspect);
    target.addScaledVector(up, midY * viewH);

    dist *= Math.max(halfW / FRAME.width, halfH / FRAME.height);
  }

  shot.target.copy(target);
  shot.dist = dist;

  camera.setViewOffset(w, h, -FRAME.shiftX * w / 2, FRAME.shiftY * h / 2, w, h);
  placeCamera(0);
}

function placeCamera(time) {
  const sway = FRAME.sway * Math.sin(time * FRAME.swaySpeed * Math.PI * 2);
  camera.position.copy(shot.target).addScaledVector(direction(FRAME.orbit + sway), shot.dist / Math.max(FRAME.zoom, 0.01));
  camera.lookAt(shot.target);
  camera.rotateZ(deg(FRAME.roll));
}

function resize() {
  fitPreview();
  renderer.setSize(viewSize().w, viewSize().h, false);
  lens.setSize();
  frame();
}
window.addEventListener('resize', resize);

/* ── Loop ─────────────────────────────────────────────────── */
const clock = new THREE.Clock();

function tick() {
  const dt = Math.min(clock.getDelta(), 0.1);
  mixers.forEach((m) => m.update(dt));
  poseArms();   // after the idle has set the joints for this frame
  holdPaper();  // and then the paper follows his hands
  if (FRAME.sway) placeCamera(clock.elapsedTime);
  lens.render((target) => {
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
  }, FRAME.fisheye, FRAME.fisheyeZoom);
}

frame();
loadAll().then(() => {
  measureHands();
  createCameraPanel(FRAME, frame);                // temporary: trying camera positions
  document.querySelector('.camera-panel').classList.add('is-folded');
  const shownIds = Object.keys(PLACE).filter((id) => !HIDDEN.includes(id));
  createLooksPanel({                               // temporary: how the models look
    ids: shownIds, dots: DOTS, colours: PALETTE, light: LIGHT, group: GROUP,
    applyLooks, applyLight, placeGroup, guides,
  });
  renderer.setAnimationLoop(tick);
  canvas.classList.add('is-ready');
}).catch((err) => console.error('Morning scene failed to load:', err));

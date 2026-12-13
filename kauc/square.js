/*
  Behind the couch: a busy square, shown in short acts on a loop. People pop
  in for a few seconds and pop out again: two talking, somebody walking by,
  two dancing, a pair chatting on the other side, somebody walking back.
  One act at a time, always in this order, with a short gap between.

  Coming and going, they are a flat silhouette in their dark colour for a
  couple of jumps.

  Everyone is simplified, in coarse dots, in two colours of the palette,
  and moves in jumps, like a cut-out moved by hand: the pose holds, then
  everyone jumps on together, several times a second, unevenly, with a
  little shake. Popping in and out, and the walker's steps, happen on the
  jumps.

  createSquare({ loader, surface, camera, renderer, colours })
    → { group, update(dt) → true when they jumped, recolour(colours) }
  colours: { near: [[dark, light], …] } handed out to the people in turn
*/
import * as THREE from 'three';
import { clone as cloneRigged } from 'three/addons/utils/SkeletonUtils.js';

const CROWD = '../assets/models/crowd/';

// Where people stand: the band behind the couch (feet height, distance),
// and how tall everyone is.
const GROUND = { y: -14.4, z: -36, height: 32.5 };

// The acts, in the order they play. time: [shortest, longest] seconds it
// stays. Each person: body (crowd character, with its own movement), x, z
// (default GROUND.z), turn (degrees, 0 = facing the camera), speed of the
// movement. A walker has walk: [from x, to x] instead of x, and turns to
// face the way they go.
const ACTS = [
  { name: 'talk', time: [3, 4.5], people: [
    { body: 'two',  x: -16.9, z: -37.1, turn: 147, speed: 1.1 },
    { body: 'four', x: -7.1,  z: -34.5, turn: -127, speed: 1.25 },
  ] },
  { name: 'walk by', time: [2.6, 3.2], people: [
    { body: 'three', walk: [-34, 30], z: -40, speed: 1 },
  ] },
  { name: 'dance', time: [3, 4], people: [
    { body: 'ten',      x: -14, z: -37, turn: 55,  speed: 1 },
    { body: 'thirteen', x: -5,  z: -35, turn: -55, speed: 1.05 },
  ] },
  { name: 'chat', time: [3, 4.5], people: [
    { body: 'six',   x: 7,  z: -35, turn: -60, speed: 1.1 },
    { body: 'seven', x: 16, z: -37, turn: 70,  speed: 1 },
  ] },
  { name: 'walk back', time: [2.6, 3.2], people: [
    { body: 'three', walk: [30, -34], z: -43, speed: 1.1 },
  ] },
];

// The empty gap between acts, in seconds: [shortest, longest].
const GAP = [0.2, 1];

// How many jumps people are a silhouette when they come and when they go.
const SILHOUETTE = 2;

// Their dots (colours come from the palette).
const DOTS = { type: '4x4', size: 1, brightness: 0, contrast: 3.5 };

// Jumps: how many a second, how uneven their timing (0 = like a clock),
// and how far each pose is knocked off its place: shake (world units),
// shakeTurn and shakeLean (degrees; lean = tipping to the side).
const JUMP = { rate: 8.5, uneven: 0.42, shake: 0.35, shakeTurn: 1.5, shakeLean: 0 };

// The height of a model in its first pose.
function heightOf(gltf) {
  const mixer = new THREE.AnimationMixer(gltf.scene);
  if (gltf.animations[0]) mixer.clipAction(gltf.animations[0]).play();
  mixer.update(0);
  gltf.scene.updateMatrixWorld(true);
  const h = new THREE.Box3().setFromObject(gltf.scene, true).getSize(new THREE.Vector3()).y;
  mixer.stopAllAction();
  return h || 1;
}

// How tall the body is in its own units (the biggest mesh, at rest).
function restHeight(gltf) {
  let rest = 0;
  gltf.scene.traverse((c) => {
    if (!c.isMesh) return;
    c.geometry.computeBoundingBox();
    rest = Math.max(rest, c.geometry.boundingBox.getSize(new THREE.Vector3()).y);
  });
  return rest || 1;
}

const between = ([a, b]) => a + Math.random() * (b - a);
const nextJump = () => (1 / JUMP.rate) * (1 + JUMP.uneven * (Math.random() * 1.6 - 0.6));

export async function createSquare({ loader, surface, camera, renderer, colours }) {
  const group = new THREE.Group();
  group.name = 'square';
  const deg = THREE.MathUtils.degToRad;

  // Each character once; everyone in the acts is a copy.
  const bodies = [...new Set(ACTS.flatMap((a) => a.people.map((p) => p.body)))];
  const models = Object.fromEntries(await Promise.all(bodies.map(async (name) => {
    const gltf = await loader.loadAsync(CROWD + name + '.glb');
    gltf.height = heightOf(gltf);
    gltf.rest = restHeight(gltf);
    return [name, gltf];
  })));

  // Everyone in every act, made once, hidden until their act.
  const everyone = [];
  const acts = ACTS.map((act) => ({
    time: act.time,
    cast: act.people.map((p) => {
      const gltf = models[p.body];
      const root = cloneRigged(gltf.scene);
      const [colorBack, colorFront] = colours.near[everyone.length % colours.near.length];
      // Coarse dots on the body itself, so they move with it.
      const look = surface.cover(root, { colorBack, colorFront, ...DOTS }, { stick: true });
      root.scale.setScalar(GROUND.height / gltf.height);
      root.visible = false;
      const mixer = new THREE.AnimationMixer(root);
      let clip = gltf.animations[0];
      // A walker walks on the spot; they are moved across here.
      if (clip && p.walk) {
        clip = clip.clone();
        clip.tracks = clip.tracks.filter((t) => !/Hips\.position$/.test(t.name));
      }
      const action = clip ? mixer.clipAction(clip).play() : null;
      if (action) action.timeScale = p.speed ?? 1;
      group.add(root);
      const person = { p, root, look, mixer, action, rest: gltf.rest };
      everyone.push(person);
      return person;
    }),
  }));

  // Sets a person on their spot (a walker: `along` of the way, 0..1),
  // knocked off it a little.
  function place(person, along) {
    const { p, root } = person;
    const off = () => Math.random() * 2 - 1;
    const x = p.walk ? p.walk[0] + (p.walk[1] - p.walk[0]) * along : p.x;
    const turn = p.walk ? (p.walk[1] > p.walk[0] ? 90 : -90) : p.turn;
    root.position.set(x + off() * JUMP.shake, GROUND.y, (p.z ?? GROUND.z) + off() * JUMP.shake);
    // Turned first, then tilted (as seen from the front of the scene).
    root.rotation.set(0, deg(turn + off() * JUMP.shakeTurn), deg(off() * JUMP.shakeLean), 'ZXY');
  }

  /* The loop: the act on now (or none, in a gap), and when the next comes. */
  let clock = 0;
  let next = 0;          // index of the next act
  let nextStart = 0.5;
  let shown = null;      // { act, start, end, step (jumps since it came), out (jumps since it began to go, or -1) }

  function begin() {
    const act = acts[next];
    next = (next + 1) % acts.length;
    shown = { act, start: clock, end: clock + between(act.time), step: 0, out: -1 };
    // Each time from somewhere else in their movements.
    for (const one of act.cast) {
      if (one.action) one.action.time = Math.random() * one.action.getClip().duration;
    }
  }

  // Screen pixels one of a person's own units takes, from how far away
  // they stand (so their dots stay `size` pixels big).
  const where = new THREE.Vector3();
  const screen = new THREE.Vector2();
  function scaleDots() {
    renderer.getDrawingBufferSize(screen);
    const view = 2 * Math.tan(deg(camera.fov / 2)) / (camera.zoom || 1);
    for (const one of everyone) {
      if (!one.root.visible) continue;
      const distance = one.root.getWorldPosition(where).distanceTo(camera.position);
      one.look.setScale(screen.y / (view * distance) * GROUND.height / one.rest);
    }
  }

  // One clock for all the jumps: time since the last one, and to the next.
  let held = 0;
  let wait = nextJump();

  return {
    group,

    update(dt) {
      clock += dt;
      if (!shown && clock >= nextStart) begin();
      // Movements go on, but are only shown at each jump.
      held += dt;
      const jumped = held >= wait;
      if (jumped && shown) {
        const { act, start, end } = shown;
        if (shown.out < 0 && clock >= end) shown.out = 0;
        let solid = shown.step < SILHOUETTE;   // coming
        if (shown.out >= 0) {                  // going
          solid = true;
          if (shown.out >= SILHOUETTE) {       // gone
            act.cast.forEach((one) => { one.root.visible = false; });
            shown = null;
            nextStart = clock + between(GAP);
          } else shown.out++;
        }
        if (shown) {
          shown.step++;
          for (const one of act.cast) {
            one.root.visible = true;
            one.look.setSolid(solid);
            one.mixer.update(held);
            place(one, Math.min((clock - start) / (end - start), 1));
          }
        }
      }
      if (jumped) {
        held = 0;
        wait = nextJump();
      }
      scaleDots();
      return jumped;
    },

    recolour(c) {
      everyone.forEach((one, i) => {
        [one.look.params.colorBack, one.look.params.colorFront] = c.near[i % c.near.length];
        one.look.apply();
      });
    },
  };
}

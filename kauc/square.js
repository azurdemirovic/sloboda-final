/*
  Behind the couch: a busy square, shown in short acts on a loop. People pop
  in for a few seconds and pop out again: people talking, walking by,
  dancing, a big crowd, a dancer with people watching (ACTS), always in
  this order.

  From one act to the next is a cut on the beat: on one jump the old act
  pops out and the new one pops in, all at once, so it is never empty. No
  fades.

  Everyone is simplified, in coarse dots, in two colours of the palette,
  and moves in jumps, like a cut-out moved by hand: the pose holds, then
  everyone jumps on together, on a steady beat. Each jump shows one of the
  strong poses of their movement (where it turns round or holds, found
  once when the characters load), not just any moment of it, so each held
  pose reads clearly. They are knocked about a little only as they arrive,
  then stand still in place. Popping in and out, and the walker's steps,
  happen on the jumps.

  The jumps can be turned off (JUMP.on): then they move smoothly, and
  acts change the moment their time is up.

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
  { name: 'talk', time: [2, 3], people: [
    { body: 'two',  x: -16.9, z: -37.1, turn: 147, speed: 1.1 },
    { body: 'four', x: -7.1,  z: -34.5, turn: -127, speed: 1.25 },
  ] },
  { name: 'walk by', time: [2, 2.4], people: [
    { body: 'three', walk: [-34, 30], z: -40, speed: 1 },
  ] },
  { name: 'dance', time: [2, 2.8], people: [
    { body: 'ten',      x: -14, z: -37, turn: 55,  speed: 1 },
    { body: 'thirteen', x: -5,  z: -35, turn: -55, speed: 1.05 },
  ] },
  { name: 'chat', time: [2, 3], people: [
    { body: 'six',   x: 7,  z: -35, turn: -60, speed: 1.1 },
    { body: 'seven', x: 16, z: -37, turn: 70,  speed: 1 },
  ] },
  { name: 'walk back', time: [2, 2.4], people: [
    { body: 'three', walk: [30, -34], z: -43, speed: 1.1 },
  ] },
  // A big crowd all round behind the couch.
  { name: 'crowd', time: [3, 4], people: [
    { body: 'two',      x: -30, z: -40, turn: 30 },
    { body: 'eleven',   x: -23, z: -36, turn: 10 },
    { body: 'one',      x: -17, z: -44, turn: 160 },
    { body: 'nine',     x: -11, z: -38, turn: -15 },
    { body: 'five',     x: -5,  z: -46, turn: -160 },
    { body: 'fourteen', x: 1,   z: -36, turn: 20 },
    { body: 'ten',      x: 8,   z: -42, turn: -30 },
    { body: 'six',      x: 14,  z: -37, turn: -100 },
    { body: 'thirteen', x: 20,  z: -44, turn: 15 },
    { body: 'seven',    x: 27,  z: -39, turn: -60 },
  ] },
  // Two walking along together.
  { name: 'walking together', time: [2.2, 2.6], people: [
    { body: 'three', walk: [-36, 28], z: -38, speed: 1 },
    { body: 'three', walk: [-41, 23], z: -42, speed: 1.05 },
  ] },
  // Three standing in a ring, talking.
  { name: 'three talking', time: [2.5, 3.5], people: [
    { body: 'one',  x: -14, z: -36, turn: 120 },
    { body: 'five', x: -4,  z: -35, turn: -120 },
    { body: 'six',  x: -9,  z: -43, turn: 180 },
  ] },
  // Three dancing side by side.
  { name: 'dance trio', time: [2, 3], people: [
    { body: 'eleven',  x: -12, z: -37, turn: 15 },
    { body: 'fifteen', x: -2,  z: -36, turn: 0 },
    { body: 'nine',    x: 8,   z: -37, turn: -15 },
  ] },
  // One dancing, two watching.
  { name: 'dancer and watchers', time: [2.5, 3.5], people: [
    { body: 'eight', x: 0,   z: -38, turn: 0 },
    { body: 'one',   x: -14, z: -36, turn: 70 },
    { body: 'seven', x: 13,  z: -36, turn: -70 },
  ] },
];


// Their dots (colours come from the palette).
const DOTS = { type: '4x4', size: 1, brightness: 0, contrast: 3.5 };

// Jumps: `on` false and they move smoothly instead, with no shake, and
// acts change the moment their time is up. When on: how many a second (a
// steady beat), and, as people arrive, how far each pose is knocked off its
// place: shake (world units), shakeTurn and shakeLean (degrees; lean =
// tipping to the side), over the first `settle` jumps, less each time; then
// they stand still.
const JUMP = { on: true, rate: 8.5, shake: 0.35, shakeTurn: 1.5, shakeLean: 0, settle: 3 };

// Strong poses: the movement is looked at this many times a second, and
// poses closer together than `apart` seconds count as one; where there is
// a long smooth stretch with none, one is added every `most` seconds.
const POSES = { look: 30, apart: 0.12, most: 0.45 };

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

// The strong poses of a movement: the moments where the body moves least
// (it turns round, lands, or holds), as times in the clip.
function strongPoses(gltf) {
  const clip = gltf.animations[0];
  if (!clip) return [0];
  const mixer = new THREE.AnimationMixer(gltf.scene);
  const action = mixer.clipAction(clip).play();
  const bones = [];
  gltf.scene.traverse((c) => { if (c.isBone) bones.push(c); });
  const steps = Math.max(2, Math.round(clip.duration * POSES.look));
  const before = bones.map((b) => b.quaternion.clone());
  const speed = [];
  for (let i = 0; i <= steps; i++) {
    action.time = (i / steps) * clip.duration;
    mixer.update(0);
    let moved = 0;
    bones.forEach((b, k) => { moved += b.quaternion.angleTo(before[k]); before[k].copy(b.quaternion); });
    speed.push(moved);
  }
  mixer.stopAllAction();
  mixer.uncacheRoot(gltf.scene);
  speed[0] = speed[1];
  // Where it moves least, compared with the moments either side.
  const times = [];
  for (let i = 1; i < steps; i++) {
    if (speed[i] <= speed[i - 1] && speed[i] < speed[i + 1]) {
      const t = (i / steps) * clip.duration;
      if (!times.length || t - times[times.length - 1] >= POSES.apart) times.push(t);
    }
  }
  if (!times.length) times.push(0);
  // Fill long smooth stretches (round the loop too).
  const filled = [];
  times.forEach((t, i) => {
    filled.push(t);
    const to = i + 1 < times.length ? times[i + 1] : times[0] + clip.duration;
    const extra = Math.floor((to - t) / POSES.most);
    for (let k = 1; k <= extra; k++) filled.push((t + ((to - t) * k) / (extra + 1)) % clip.duration);
  });
  return filled.sort((a, b) => a - b);
}

// The strong pose nearest to a moment of the movement (looping round).
function nearestPose(poses, t, duration) {
  let best = poses[0];
  let gap = Infinity;
  for (const pose of poses) {
    const d = Math.min(Math.abs(pose - t), duration - Math.abs(pose - t));
    if (d < gap) { gap = d; best = pose; }
  }
  return best;
}

const between = ([a, b]) => a + Math.random() * (b - a);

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
    gltf.poses = strongPoses(gltf);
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
      // The movement runs on in `playing` (seconds into it); the body only
      // ever shows the strong pose nearest to it.
      const action = clip ? mixer.clipAction(clip).play() : null;
      group.add(root);
      const person = { p, root, look, mixer, action, rest: gltf.rest, poses: gltf.poses, playing: 0 };
      everyone.push(person);
      return person;
    }),
  }));

  // Sets a person on their spot (a walker: `along` of the way, 0..1),
  // knocked off it by `shake` (0..1) of JUMP's amounts.
  function place(person, along, shake) {
    const { p, root } = person;
    const off = () => (Math.random() * 2 - 1) * shake;
    const x = p.walk ? p.walk[0] + (p.walk[1] - p.walk[0]) * along : p.x;
    const turn = p.walk ? (p.walk[1] > p.walk[0] ? 90 : -90) : p.turn;
    root.position.set(x + off() * JUMP.shake, GROUND.y, (p.z ?? GROUND.z) + off() * JUMP.shake);
    // Turned first, then tilted (as seen from the front of the scene).
    root.rotation.set(0, deg(turn + off() * JUMP.shakeTurn), deg(off() * JUMP.shakeLean), 'ZXY');
  }

  /* The loop: the act on now, and when it ends. */
  let clock = 0;
  let next = 0;          // index of the next act
  const firstAt = 0;     // seconds before the first act: there from the start
  let shown = null;      // { act, end }

  function begin() {
    const act = acts[next];
    next = (next + 1) % acts.length;
    const length = between(act.time);
    shown = { act, end: clock + length };
    for (const one of act.cast) {
      one.root.visible = true;
      one.start = clock;      // a walker sets off when the act begins
      one.length = length;    // and is across when it ends
      one.since = 0;          // jumps since they popped in
      // Each time from somewhere else in their movements.
      if (one.action) one.playing = Math.random() * one.action.getClip().duration;
    }
  }

  // A person's next jump: on to the strong pose nearest to where their
  // movement has got to, and onto their spot, knocked about as they arrive
  // (less each jump, then still). With jumps off: just where their
  // movement has got to, on their spot.
  function jump(one) {
    if (one.action) {
      const duration = one.action.getClip().duration;
      one.playing = (one.playing + held * (one.p.speed ?? 1)) % duration;
      one.action.time = JUMP.on ? nearestPose(one.poses, one.playing, duration) : one.playing;
      one.mixer.update(0);
    }
    const shake = JUMP.on ? Math.max(0, 1 - one.since / JUMP.settle) : 0;
    place(one, Math.min((clock - one.start) / one.length, 1), shake);
    one.since++;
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

  // One beat for all the jumps, counted in whole screen frames, so every
  // pose holds for exactly as long as the others (in seconds, the beat would
  // fall between frames and the holds would come out uneven, which reads as
  // lag). The screen's refresh rate is worked out from the frame times and
  // snapped to a usual one; a jump comes every `every` frames, the nearest
  // to JUMP.rate, and the movements go on by exactly that much each jump.
  const RATES = [30, 60, 72, 90, 100, 120, 144, 165, 240];
  let frameTime = 1 / 60;   // smoothed
  let frames = Infinity;    // frames since the last jump (the first frame jumps)
  let held = 0;             // time since the last jump (jumps off)
  function refresh() {
    const hz = 1 / frameTime;
    return RATES.reduce((a, b) => (Math.abs(b - hz) < Math.abs(a - hz) ? b : a));
  }

  return {
    group,

    update(dt) {
      clock += dt;
      // Movements go on, but are only shown at each jump, on the beat.
      if (dt > 0 && dt < 0.1) frameTime += (dt - frameTime) * 0.05;
      frames++;
      let jumped = true;
      if (JUMP.on) {
        const hz = refresh();
        const every = Math.max(1, Math.round(hz / JUMP.rate));
        jumped = frames >= every;
        held = every / hz;
      } else {
        held += dt;
      }
      if (jumped) {
        frames = 0;
        // Time for the next act: the cut, all on this jump (or frame).
        if (shown ? clock >= shown.end : clock >= firstAt) {
          shown?.act.cast.forEach((one) => { one.root.visible = false; });
          begin();
        }
        if (shown) shown.act.cast.forEach(jump);
        if (!JUMP.on) held = 0;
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

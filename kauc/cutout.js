/*
  Cut-out backdrop: one flat shape in a single colour behind the whole
  group (rug, couch, guys, mixer), with a thick band round it and hard,
  straight cuts and sharp corners, like a figure cut out of a printed page
  with scissors.

  The shape is measured from the group as it stands: either once, in its
  original pose, or again a few times a second so it follows them in
  steps, like paper re-cut frame by frame. It is drawn on a flat canvas behind the 3D canvas, which is
  see-through round the models.

  measure(): renders the scene at a number of moments into a small,
             see-through picture and keeps every pixel any model covered.
  draw():    paints the shape with its band (the rest stays see-through, so
             what is behind shows), solid in the background colour under it,
             so the shape hides what is behind it.
*/
import * as THREE from 'three';

/* ── Measuring ────────────────────────────────────────────── */

// Kept between measurements, so measuring often costs no new memory.
let kept = null;

// Renders the scene at `moments` points in time (pose(i) sets each one up)
// and returns the pixels covered at any of them, at half the canvas size.
export function measureCoverage(renderer, scene, camera, moments, pose) {
  const buffer = renderer.getDrawingBufferSize(new THREE.Vector2());
  const w = Math.max(1, Math.round(buffer.x / 2));
  const h = Math.max(1, Math.round(buffer.y / 2));
  if (!kept || kept.w !== w || kept.h !== h) {
    kept?.target.dispose();
    kept = { w, h, target: new THREE.WebGLRenderTarget(w, h), pixels: new Uint8Array(w * h * 4) };
  }
  const { target, pixels } = kept;
  const covered = new Uint8Array(w * h);

  const clear = new THREE.Color();
  renderer.getClearColor(clear);
  const alpha = renderer.getClearAlpha();
  renderer.setClearColor(0x000000, 0);

  for (let i = 0; i < moments; i++) {
    pose(i);
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.readRenderTargetPixels(target, 0, 0, w, h, pixels);
    for (let p = 0; p < w * h; p++) if (pixels[p * 4 + 3] > 127) covered[p] = 1;
  }

  renderer.setRenderTarget(null);
  renderer.setClearColor(clear, alpha);

  // The picture's rows run bottom to top: flip them to read top to bottom.
  const mask = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) mask.set(covered.subarray((h - 1 - y) * w, (h - y) * w), y * w);
  return { mask, w, h };
}

/* ── Outline of the covered area ──────────────────────────── */

const STEPS = [[-1, 0], [-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1]];

// The outer edge of every separate patch of the mask, as point lists.
// Patches smaller than minPixels are left out.
export function traceOutlines({ mask, w, h }, minPixels = 40) {
  const label = new Int32Array(w * h);
  const outlines = [];
  const at = (x, y) => x >= 0 && y >= 0 && x < w && y < h && mask[y * w + x];

  let next = 0;
  for (let i = 0; i < w * h; i++) {
    if (!mask[i] || label[i]) continue;

    // Mark the whole patch, counting its size.
    next++;
    const stack = [i];
    label[i] = next;
    let size = 0;
    while (stack.length) {
      const p = stack.pop();
      size++;
      const x = p % w, y = (p / w) | 0;
      for (const [dx, dy] of STEPS) {
        const q = (y + dy) * w + (x + dx);
        if (at(x + dx, y + dy) && !label[q]) { label[q] = next; stack.push(q); }
      }
    }
    if (size < minPixels) continue;

    // Walk round its outer edge clockwise. The first pixel met scanning row
    // by row always has open space to its left, so the walk starts there,
    // each time looking round the current pixel from the last open pixel it
    // checked. It stops when, back at the start, it would set off the same
    // way again.
    const sx = i % w, sy = (i / w) | 0;
    const inPatch = (px, py) => at(px, py) && label[py * w + px] === next;
    const points = [[sx, sy]];
    let x = sx, y = sy, bx = sx - 1, by = sy;
    let firstX = null, firstY = null;
    for (let guard = 0; guard < w * h * 4; guard++) {
      const from = STEPS.findIndex(([dx, dy]) => dx === bx - x && dy === by - y);
      let nx = null, ny = null, nbx = 0, nby = 0;
      for (let k = 1; k <= 8; k++) {
        const d = (from + k) % 8;
        const cx = x + STEPS[d][0], cy = y + STEPS[d][1];
        if (inPatch(cx, cy)) {
          const back = STEPS[(d + 7) % 8];
          nx = cx; ny = cy; nbx = x + back[0]; nby = y + back[1];
          break;
        }
      }
      if (nx === null) break;                                  // a single pixel
      if (x === sx && y === sy && nx === firstX && ny === firstY) break;
      if (firstX === null) { firstX = nx; firstY = ny; }
      x = nx; y = ny; bx = nbx; by = nby;
      if (!(x === sx && y === sy)) points.push([x, y]);
    }
    outlines.push(points);
  }
  return outlines;
}

// Straightens an outline into a few long, straight cuts: points that lie
// within `tolerance` of a straight line between two others are dropped.
// Returns the indices of the points kept.
function simplify(points, tolerance) {
  if (points.length < 4) return points.map((_, i) => i);
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = points[a], [bx, by] = points[b];
    const len = Math.hypot(bx - ax, by - ay) || 1;
    let far = -1, worst = tolerance;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = points[i];
      const d = Math.abs((bx - ax) * (ay - py) - (ax - px) * (by - ay)) / len;
      if (d > worst) { worst = d; far = i; }
    }
    if (far !== -1) {
      keep[far] = 1;
      stack.push([a, far], [far, b]);
    }
  }
  const kept = [];
  keep.forEach((k, i) => { if (k) kept.push(i); });
  return kept;
}

// Blocky outline: the outline in long straight cuts, each one moved out just
// far enough that no part of the shape sticks out past it. The cuts never
// cut into the shape, so a band drawn round them is never thinner than its
// width anywhere.
function blocky(points, tolerance, snap = false) {
  const kept = simplify(points, tolerance);
  const n = kept.length;
  if (n < 3) return kept.map((i) => points[i]);

  // Which side is outside: the outline may run either way round.
  let area = 0;
  for (let i = 0; i < points.length; i++) {
    const [ax, ay] = points[i], [bx, by] = points[(i + 1) % points.length];
    area += ax * by - bx * ay;
  }
  const side = area >= 0 ? 1 : -1;

  // Each cut as a line: a point on it, its direction, pushed outward.
  const lines = [];
  for (let k = 0; k < n; k++) {
    const i = kept[k], j = kept[(k + 1) % n];
    const [ax, ay] = points[i], [bx, by] = points[j];
    const len = Math.hypot(bx - ax, by - ay) || 1;
    let dx = (bx - ax) / len, dy = (by - ay) / len;
    if (snap) {   // only level, upright and 45-degree cuts
      const angle = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
      dx = Math.cos(angle); dy = Math.sin(angle);
    }
    const nx = dy * side, ny = -dx * side;
    let push = 0;
    for (let m = i; ; m = (m + 1) % points.length) {
      const [px, py] = points[m];
      push = Math.max(push, (px - ax) * nx + (py - ay) * ny);
      if (m === j) break;
    }
    lines.push({ x: ax + nx * push, y: ay + ny * push, dx, dy, nx, ny, push });
  }

  // Corners where neighbouring cuts meet. Nearly parallel cuts, or corners
  // that would shoot far out, fall back to the original point pushed out.
  const corners = [];
  for (let k = 0; k < n; k++) {
    const a = lines[(k - 1 + n) % n], b = lines[k];
    const [ox, oy] = points[kept[k]];
    const cross = a.dx * b.dy - a.dy * b.dx;
    let cx = ox + b.nx * Math.max(a.push, b.push), cy = oy + b.ny * Math.max(a.push, b.push);
    if (Math.abs(cross) > 1e-3) {
      const t = ((b.x - a.x) * b.dy - (b.y - a.y) * b.dx) / cross;
      const ix = a.x + a.dx * t, iy = a.y + a.dy * t;
      if (Math.hypot(ix - ox, iy - oy) < tolerance * 4 + 2) { cx = ix; cy = iy; }
    }
    corners.push([cx, cy]);
  }
  return corners;
}

// Breaks long straight cuts into shorter ones at uneven angles, like a
// hand cut: every `every` px (give or take) a corner is added and pushed
// out from the shape by up to `jag` px (a little inward now and then).
// The same shape always gets the same breaks.
function roughen(points, every, jag) {
  if (every <= 0 || jag <= 0) return points;
  let seed = 7;
  const random = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const out = [];
  for (let i = 0; i < points.length; i++) {
    const [ax, ay] = points[i];
    const [bx, by] = points[(i + 1) % points.length];
    out.push([ax, ay]);
    const len = Math.hypot(bx - ax, by - ay);
    // Going clockwise on screen, the outside of the shape is to the left.
    const nx = (by - ay) / (len || 1), ny = -(bx - ax) / (len || 1);
    let along = every * (0.5 + random());
    while (along < len - every * 0.4) {
      const t = along / len;
      const push = jag * (random() * 1.25 - 0.25);
      out.push([ax + (bx - ax) * t + nx * push, ay + (by - ay) * t + ny * push]);
      along += every * (0.5 + random());
    }
  }
  return out;
}

// Pinking-shears edge: small even teeth all along the outline.
function teeth(points, size) {
  let area = 0;
  for (let i = 0; i < points.length; i++) {
    const [ax, ay] = points[i], [bx, by] = points[(i + 1) % points.length];
    area += ax * by - bx * ay;
  }
  const side = area >= 0 ? 1 : -1;
  const out = [];
  for (let i = 0; i < points.length; i++) {
    const [ax, ay] = points[i], [bx, by] = points[(i + 1) % points.length];
    const len = Math.hypot(bx - ax, by - ay);
    if (len < 1e-6) continue;
    const nx = ((by - ay) / len) * side, ny = (-(bx - ax) / len) * side;
    const count = Math.max(1, Math.round(len / size));
    for (let k = 0; k < count; k++) {
      const t0 = k / count, t1 = (k + 0.5) / count;
      out.push([ax + (bx - ax) * t0, ay + (by - ay) * t0]);
      out.push([ax + (bx - ax) * t1 + nx * size * 0.6, ay + (by - ay) * t1 + ny * size * 0.6]);
    }
  }
  return out;
}

/* ── Drawing ──────────────────────────────────────────────── */

// The outline variants to choose from.
export const CUTOUT_STYLES = [
  'blocky',    // straight cuts, sharp corners
  'angles',    // only level, upright and 45-degree cuts (skyline)
  'chunky',    // a few big cuts
  'stairs',    // square steps, like pixels
  'torn',      // straight cuts broken up unevenly, hand cut
  'pinking',   // small even teeth, pinking shears
  'smooth',    // follows them closely, rounded (sticker)
  'double',    // two bands: the colour, then the second colour round it
  'shadow',    // the shape lifted off the page, second colour as its shadow
];

export function createCutout(canvas) {
  const ctx = canvas.getContext('2d');
  const small = document.createElement('canvas');   // for 'stairs'
  const layer = document.createElement('canvas');   // the shape, before it is laid on with its opacity
  const lctx = layer.getContext('2d');
  let outlines = [];
  let scale = 2;   // canvas pixels per measured pixel

  // The outline of each patch for a style, in canvas pixels.
  function shapes(style, width, cut, breaks, jag) {
    return outlines.map((points) => {
      const tolerance = cut / scale;
      let poly;
      if (style === 'smooth') poly = simplify(points, 0.6).map((i) => points[i]);
      else if (style === 'chunky') poly = blocky(points, tolerance * 4 + 2);
      else if (style === 'angles') poly = blocky(points, tolerance + 1, true);
      else poly = blocky(points, tolerance);
      poly = poly.map(([x, y]) => [(x + 0.5) * scale, (y + 0.5) * scale]);
      if (style === 'torn') poly = roughen(poly, breaks || width * 2.5, jag || width * 0.6);
      if (style === 'pinking') poly = teeth(poly, Math.max(4, width * 0.8));
      return poly;
    });
  }

  // Fills the shapes and draws a band of `band` px round them.
  function paint(c, list, fill, band, join = 'miter', dx = 0, dy = 0) {
    c.fillStyle = fill;
    c.strokeStyle = fill;
    c.lineWidth = band * 2;   // half of it lands outside the shape
    c.lineJoin = join;
    c.miterLimit = 4;
    c.beginPath();
    for (const poly of list) {
      poly.forEach(([x, y], i) => {
        if (i === 0) c.moveTo(x + dx, y + dy);
        else c.lineTo(x + dx, y + dy);
      });
      c.closePath();
    }
    c.fill();
    if (band > 0) c.stroke();
  }

  return {
    // Takes the traced outlines; maskScale = canvas pixels per mask pixel.
    setOutlines(traced, maskScale) {
      outlines = traced;
      scale = maskScale;
    },

    // Sizes the canvas in device pixels for its CSS size.
    setSize(width, height) {
      canvas.width = Math.max(1, Math.round(width));
      canvas.height = Math.max(1, Math.round(height));
    },

    // settings: background, color and color2 ('#rrggbb'; color2 is used by
    // 'double' and 'shadow'), style (one of CUTOUT_STYLES), width (canvas
    // px, the band round the shape), cut (canvas px, how far a cut may
    // stand off the edge: higher = fewer, longer, blockier cuts; for
    // 'stairs' the step size), breaks and jag (canvas px, for 'torn': how
    // far apart its extra corners are and how far they stick out, 0 = auto),
    // opacity (0 = see-through, 1 = solid; the whole shape at once).
    draw({ background, color, color2 = color, style = 'blocky', width, cut, breaks = 0, jag = 0, opacity = 1 }) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (!outlines.length) return;
      // The shape laid on: solid in the background colour first, then in
      // its own colour with its opacity.
      const layOn = (image, w, h) => {
        ctx.drawImage(image, 0, 0, w, h);
        ctx.globalCompositeOperation = 'source-atop';
        ctx.fillStyle = background;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = opacity;
        ctx.drawImage(image, 0, 0, w, h);
        ctx.globalAlpha = 1;
      };
      const list = shapes(style, width, cut, breaks, jag);

      if (style === 'stairs') {
        // Drawn small, then blown up without smoothing: every pixel a step.
        const step = Math.max(4, cut * 1.5);
        const w = Math.ceil(canvas.width / step), h = Math.ceil(canvas.height / step);
        if (small.width !== w || small.height !== h) { small.width = w; small.height = h; }
        const s = small.getContext('2d', { willReadFrequently: true });
        s.setTransform(1, 0, 0, 1, 0, 0);
        s.clearRect(0, 0, w, h);
        s.setTransform(1 / step, 0, 0, 1 / step, 0, 0);
        paint(s, list, color, width);
        s.setTransform(1, 0, 0, 1, 0, 0);
        const image = s.getImageData(0, 0, w, h);
        for (let i = 3; i < image.data.length; i += 4) image.data[i] = image.data[i] > 100 ? 255 : 0;
        s.putImageData(image, 0, 0);
        ctx.imageSmoothingEnabled = false;
        layOn(small, w * step, h * step);
        ctx.imageSmoothingEnabled = true;
        return;
      }
      // Painted solid on its own layer first, so where the fill and band
      // overlap it does not get darker, then laid on with its opacity.
      if (layer.width !== canvas.width || layer.height !== canvas.height) {
        layer.width = canvas.width;
        layer.height = canvas.height;
      } else {
        lctx.clearRect(0, 0, layer.width, layer.height);
      }
      if (style === 'shadow') paint(lctx, list, color2, width, 'miter', width * 0.9, width * 0.9);
      if (style === 'double') paint(lctx, list, color2, width * 1.7);
      paint(lctx, list, color, width, style === 'smooth' ? 'round' : 'miter');
      layOn(layer, layer.width, layer.height);
    },
  };
}

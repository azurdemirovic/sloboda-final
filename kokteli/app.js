import { cocktails, MENU, FLUID, GLASS } from './kokteli-data.js';
import { createFluid, hexToRgb } from './fluid.js';
import { GLASS_SHAPES } from './glasses.js';

const $ = (id) => document.getElementById(id);
const N = cocktails.length;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

const formatPrice = (p) => `${MENU.currency} ${p.toFixed(2)}`;

const nameEl = $('name');
const ingredientsEl = $('ingredients');
const track = $('track');
const scroller = $('scroller');

/* ── Scroll track: one snapping screen per cocktail ──── */

cocktails.forEach((c, i) => {
  const li = document.createElement('li');
  li.id = `koktel-${i + 1}`;            // deep link: kokteli/#koktel-4
  const text = document.createElement('p');
  text.className = 'sr-only';
  text.textContent = `${c.name}, ${formatPrice(c.price)}: ${c.ingredients.join(', ')}`;
  li.append(text);
  track.append(li);
});

let step = 1;                            // height of one cocktail screen, in px
function measure() { step = scroller.clientHeight || window.innerHeight; }
measure();
window.addEventListener('resize', measure);

const scrollIndex = () => Math.min(Math.max(scroller.scrollTop / step, 0), N - 1);

// Deep link (kokteli/#koktel-4) opens on that cocktail.
const linked = /^#koktel-(\d+)$/.exec(location.hash);
if (linked) scroller.scrollTop = (Math.min(Math.max(+linked[1], 1), N) - 1) * step;

// Arrow keys and Page Up/Down work without clicking first.
scroller.focus({ preventScroll: true });

/* ── Stretched text: the name and the ingredients ───── */

const NAME_WEIGHT = 700;                 // keep in step with --name-weight
const INGREDIENTS_WEIGHT = 400;          // keep in step with --ingredients-weight
const FONT_PX = 100;                     // measuring size; the SVG scales it
const SVG_NS = 'http://www.w3.org/2000/svg';
const ruler = document.createElement('canvas').getContext('2d');

// One SVG per row of text. Its viewBox is the text's exact ink box (not the
// font's line box), and preserveAspectRatio="none" lets CSS stretch it to
// fill its row, so the letters run edge to edge in both directions.
function stretchedRow(word, weight) {
  ruler.font = `${weight} ${FONT_PX}px ${getComputedStyle(nameEl).fontFamily}`;
  const m = ruler.measureText(word);
  const left = m.actualBoundingBoxLeft;
  const width = left + m.actualBoundingBoxRight;
  const up = m.actualBoundingBoxAscent;
  const height = up + m.actualBoundingBoxDescent;

  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', `${-left} ${-up} ${width} ${height}`);
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');
  const text = document.createElementNS(SVG_NS, 'text');
  text.setAttribute('font-size', FONT_PX);
  text.textContent = word;
  svg.append(text);
  return svg;
}

// Up to 3 ingredients on one row, 4-5 on two, more on three, split as
// evenly as possible (7 -> 3, 2, 2).
function ingredientRows(list) {
  const count = list.length <= 3 ? 1 : list.length <= 5 ? 2 : 3;
  const rows = [];
  let at = 0;
  for (let r = 0; r < count; r++) {
    const size = Math.floor(list.length / count) + (r < list.length % count ? 1 : 0);
    rows.push(list.slice(at, at + size).join(', ').toUpperCase());
    at += size;
  }
  return rows;
}

/* ── Fade: the text follows the swipe ────────────────── */

/*
  The name and the ingredients each have two slots laid over each other in
  the same place: the cocktail you are on and the next one. Each slot keeps
  its own cocktail's size, so nothing stretches or squashes; the scroll
  position only sets how visible each one is. Let go halfway and the snap
  fades it back. Nothing here runs on a timer: every frame follows the
  scroll position, lightly smoothed (TEXT_FOLLOW) so the motion stays soft.

  The two sides fade on different curves. The incoming text fades in over
  the whole swipe on a soft S-curve; the outgoing text is gone by OUT_BY of
  the way, so it clears out early instead of lingering to the end.
*/

const TEXT_FOLLOW = 5;  // how tightly the text follows the scroll; lower = softer, laggier
const OUT_BY = 0.5;      // share of the swipe by which the outgoing text has vanished

const rootStyle = getComputedStyle(document.documentElement);
const percent = (v) => parseFloat(rootStyle.getPropertyValue(v));
const NAME_HEIGHT = percent('--name-height');
const NAME_HEIGHT_ONE_WORD = percent('--name-height-one-word');
// Ingredient band height for 1, 2 and 3 rows: more rows get thinner rows,
// so three never climb up into the name.
const BAND_HEIGHT = ['--ingredients-1-row', '--ingredients-2-rows', '--ingredients-3-rows'].map(percent);

const ease = (x) => x * x * x * (x * (x * 6 - 15) + 10);   // soft S-curve, flat at both ends

function makeSlots(parent) {
  const slots = [0, 1].map(() => {
    const s = document.createElement('div');
    s.className = 'slot';
    s.setAttribute('aria-hidden', 'true');
    return s;
  });
  parent.append(...slots);
  return slots;
}

const nameLabel = document.createElement('span');   // what screen readers hear
nameLabel.className = 'sr-only';
nameEl.append(nameLabel);
const nameSlots = makeSlots(nameEl);
const ingredientSlots = makeSlots(ingredientsEl);

// Every cocktail's rows, built once (and again once the real font is in).
let built = [];
function buildAll() {
  built = cocktails.map((c) => {
    const words = c.name.toUpperCase().split(/\s+/).filter(Boolean);
    const rows = ingredientRows(c.ingredients).map((r) => stretchedRow(r, INGREDIENTS_WEIGHT));
    return {
      nameRows: words.map((w) => stretchedRow(w, NAME_WEIGHT)),
      ingredientRows: rows,
      nameHeight: words.length === 1 ? NAME_HEIGHT_ONE_WORD : NAME_HEIGHT,
      bandHeight: BAND_HEIGHT[rows.length - 1],
    };
  });
  pair = -1;
  lastPos = -1;
  glassPair = -1;
}

let pair = -1;       // which cocktail sits in the first slot
let lastPos = -1;

function fillSlots(i, j) {
  [i, j].forEach((k, s) => {
    nameSlots[s].replaceChildren(...built[k].nameRows);
    nameSlots[s].style.color = cocktails[k].text;
    nameSlots[s].style.setProperty('--h', `${built[k].nameHeight}%`);
    ingredientSlots[s].replaceChildren(...built[k].ingredientRows);
    ingredientSlots[s].style.color = cocktails[k].ingredientsText;
    ingredientSlots[s].style.setProperty('--h', `${built[k].bandHeight}%`);
  });
}

// v: 0-1, how visible the slot is.
function fade(slot, v) {
  slot.style.opacity = v;
  slot.style.visibility = v < 0.001 ? 'hidden' : '';
}

// p: scroll position in cocktails (2.3 = 30% of the way from 3rd to 4th).
function layoutText(p) {
  if (p === lastPos) return;
  lastPos = p;

  // Always two different cocktails: on the last one this is the pair
  // (second-to-last, last) at f = 1. Putting the same cocktail in both
  // slots would move its rows out of the visible slot and blank the screen.
  const i = Math.min(Math.floor(p), N - 2);
  const j = i + 1;
  const f = Math.min(Math.max(p - i, 0), 1);  // 0 = on cocktail i, 1 = on j
  if (i !== pair) {
    pair = i;
    fillSlots(i, j);
  }

  const fadeIn = ease(f);                             // incoming, over the whole swipe
  const fadeOut = 1 - ease(Math.min(f / OUT_BY, 1));  // outgoing, gone early

  fade(nameSlots[0], fadeOut);
  fade(nameSlots[1], fadeIn);
  fade(ingredientSlots[0], fadeOut);
  fade(ingredientSlots[1], fadeIn);

  glassBetween(i, j, f);
}

/* ── Glass: solid colour around the fluid ────────────── */

/*
  A full-screen layer of solid colour with a hole in the shape of the
  drink's glass, so the fluid only shows inside the glass. The holes are
  drawn into an SVG mask: one path for the cocktail you are on and one for
  the next, crossfaded with the swipe like the text.
*/

const SVG_MASK_ID = 'glass-hole';
const glassLayer = document.createElementNS(SVG_NS, 'svg');
glassLayer.setAttribute('class', 'glass');
glassLayer.setAttribute('aria-hidden', 'true');
glassLayer.innerHTML = `
  <defs>
    <mask id="${SVG_MASK_ID}" maskUnits="userSpaceOnUse">
      <rect width="100%" height="100%" fill="white" />
      <g><path fill="black" /><path fill="black" /></g>
    </mask>
  </defs>
  <rect width="100%" height="100%" fill="${GLASS.color}" mask="url(#${SVG_MASK_ID})" />`;
$('fluid').after(glassLayer);
const glassGroup = glassLayer.querySelector('mask g');
const glassPaths = [...glassGroup.querySelectorAll('path')];

// Centre the 100 x 100 shape box, GLASS.size of the screen tall.
function placeGlass() {
  const w = glassLayer.clientWidth || window.innerWidth;
  const h = glassLayer.clientHeight || window.innerHeight;
  const side = Math.min(h * GLASS.size, w * GLASS.maxWidth);
  const s = side / 100;
  glassGroup.setAttribute('transform', `translate(${(w - side) / 2} ${(h - side) / 2}) scale(${s})`);
}
placeGlass();
window.addEventListener('resize', placeGlass);

let glassPair = -1;
function glassBetween(i, j, f) {
  const a = cocktails[i].glass;
  const b = cocktails[j].glass;
  if (i !== glassPair) {
    glassPair = i;
    glassPaths[0].setAttribute('d', GLASS_SHAPES[a] || GLASS_SHAPES.highball);
    glassPaths[1].setAttribute('d', GLASS_SHAPES[b] || GLASS_SHAPES.highball);
  }
  // Same glass on both sides: keep the hole fully open instead of letting
  // two half-faded copies dim the fluid mid-swipe.
  const open = a === b ? [1, 0] : [1 - ease(f), ease(f)];
  glassPaths[0].setAttribute('fill-opacity', open[0]);
  glassPaths[1].setAttribute('fill-opacity', open[1]);
}

/* ── One cocktail ────────────────────────────────────── */

// What changes only when you land on a cocktail, not every frame.
function show(i) {
  const c = cocktails[i];
  nameLabel.textContent = c.name;
  document.documentElement.style.setProperty(
    '--fallback',
    `radial-gradient(120% 90% at 30% 40%, ${c.colors[1]}, ${c.colors[0]} 55%, ${c.colors[3]})`
  );
}

/* ── Fluid ───────────────────────────────────────────── */

const palettes = cocktails.map((c) => c.colors.map(hexToRgb));

let fluid = null;
try {
  fluid = createFluid($('fluid'), FLUID);
} catch (err) {
  console.error(err);
}
if (!fluid) document.documentElement.classList.add('no-webgl');

const smooth = (x) => x * x * (3 - 2 * x);

// Palette part-way between two cocktails, so colours pour into each other
// while you swipe instead of switching at the end.
function paletteAt(pos) {
  const i = Math.floor(pos);
  const j = Math.min(i + 1, N - 1);
  const f = smooth(pos - i);
  return palettes[i].map((a, k) => {
    const b = palettes[j][k];
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
  });
}

/* ── Loop ────────────────────────────────────────────── */

let active = Math.round(scrollIndex());
let pos = scrollIndex();
let textPos = scrollIndex();
let time = 0;
let last = performance.now();
buildAll();
show(active);
layoutText(scrollIndex());

// The rows may have been measured with the fallback font; once the real
// one is in, measure again so each ink box fits its letters.
Promise.all([NAME_WEIGHT, INGREDIENTS_WEIGHT].map((w) =>
  document.fonts.load(`${w} ${FONT_PX}px 'Neue Haas Grotesk Display'`)))
  .then(() => { buildAll(); layoutText(scrollIndex()); })
  .catch(() => {});

function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  if (!reduceMotion) time += dt * FLUID.speed;

  const target = scrollIndex();
  pos += (target - pos) * (1 - Math.exp(-dt * 8));

  textPos += (target - textPos) * (1 - Math.exp(-dt * TEXT_FOLLOW));
  if (Math.abs(target - textPos) < 0.0005) textPos = target;
  layoutText(textPos);

  const idx = Math.round(target);
  if (idx !== active) {
    active = idx;
    show(idx);
  }

  if (fluid) fluid.draw(time, paletteAt(pos));
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

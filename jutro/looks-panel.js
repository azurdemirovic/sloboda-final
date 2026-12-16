/*
  Temporary: sliders for how the morning scene's models look (scene.js).
  Nothing is saved: a reload goes back to how it is in the code. "reset"
  does the same without reloading; the text at the bottom is the current
  setting, to paste back.

  First the whole scene moved as one (GROUP: where it stands, turned, and
  sized round its middle). Then the background colour, then for each model its two dot colours (dark,
  light), dot pattern, dot size, brightness and contrast (DOTS), then the
  light (LIGHT), which the dots follow: where it is (from the middle of the
  scene), how strong, and the flat light from everywhere (ambient).

  createLooksPanel({ ids, dots, colours, light, group, applyLooks, applyLight, placeGroup, guides })
*/
import { DITHER_TYPES } from '../kauc/shaders/dither.js';

const CSS = `
.looks-panel { position: fixed; top: 10px; left: 10px; z-index: 50; width: 270px;
  max-height: calc(100vh - 20px); overflow: auto; padding: 8px 10px; border-radius: 6px;
  background: rgba(20, 20, 20, 0.9); color: #eee; font: 11px/1.4 ui-monospace, monospace; }
.looks-panel.is-folded > :not(:first-child) { display: none; }
.looks-panel button { width: 100%; font: inherit; cursor: pointer; margin-bottom: 4px; }
.looks-panel h3 { margin: 14px 0 2px; font-size: 12px; color: #fff; border-bottom: 1px solid #555; }
.looks-panel h4 { margin: 10px 0 2px; font-size: 11px; color: #f5c; font-weight: normal; }
.looks-panel label { display: grid; grid-template-columns: 62px 1fr 40px; gap: 6px; align-items: center; margin: 1px 0; }
.looks-panel label.is-check { display: flex; }
.looks-panel label.is-colour { grid-template-columns: 62px 1fr 1fr; }
.looks-panel input[type=color] { width: 100%; height: 18px; padding: 0; border: 0; background: none; }
.looks-panel input[type=range], .looks-panel select { width: 100%; font: inherit; }
.looks-panel textarea { width: 100%; height: 130px; margin-top: 6px; font: 10px/1.3 ui-monospace, monospace; }
`;

// name, key, min, max, step
const DOT_SLIDERS = [
  ['size', 'size', 1, 8, 0.5],
  ['brightness', 'brightness', -1, 1, 0.01],
  ['contrast', 'contrast', 0, 5, 0.01],
];
const GROUP_SLIDERS = [
  ['x', 'x', -40, 40, 0.05],
  ['y', 'y', -10, 30, 0.05],
  ['z', 'z', -40, 40, 0.05],
  ['turn x', 'rotX', -180, 180, 0.5],
  ['turn y', 'rotY', -180, 180, 0.5],
  ['turn z', 'rotZ', -180, 180, 0.5],
  ['size', 'scale', 0.1, 3, 0.005],
];
const LIGHT_SLIDERS = [
  ['x', 'x', -80, 80, 0.5],
  ['y', 'y', -80, 80, 0.5],
  ['z', 'z', -80, 80, 0.5],
  ['strength', 'intensity', 0, 30, 0.1],
  ['ambient', 'ambient', 0, 6, 0.05],
];

export function createLooksPanel({ ids, dots, colours, light, group, applyLooks, applyLight, placeGroup, guides }) {
  const start = structuredClone({ dots, colours, light, group });

  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.append(style);

  const panel = document.createElement('div');
  panel.className = 'looks-panel';
  document.body.append(panel);

  const button = (text, onclick) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    b.onclick = onclick;
    panel.append(b);
  };
  const heading = (tag, text) => {
    const h = document.createElement(tag);
    h.textContent = text;
    panel.append(h);
  };

  const output = document.createElement('textarea');
  output.readOnly = true;
  const shown = (o) => Object.fromEntries(ids.filter((id) => id in o).map((id) => [id, o[id]]));
  const write = () => {
    output.value = [
      'group ' + JSON.stringify(group),
      'colours ' + JSON.stringify({ background: colours.background, ...shown(colours) }),
      'dots ' + JSON.stringify(shown(dots)),
      'light ' + JSON.stringify(light),
    ].join('\n');
  };

  // Each control can put itself back to the value now in the settings.
  const refreshers = [];
  const changed = (after) => { after(); write(); };

  function slider(target, [name, key, min, max, step], after) {
    const label = document.createElement('label');
    const input = document.createElement('input');
    const value = document.createElement('span');
    Object.assign(input, { type: 'range', min, max, step, value: target[key] });
    value.textContent = target[key];
    input.oninput = () => {
      target[key] = Number(input.value);
      value.textContent = input.value;
      changed(after);
    };
    label.append(name, input, value);
    panel.append(label);
    refreshers.push(() => { input.value = target[key]; value.textContent = target[key]; });
  }

  function choice(target, name, key, options, after) {
    const label = document.createElement('label');
    label.className = 'is-colour';
    const select = document.createElement('select');
    for (const o of options) select.append(new Option(o, o));
    select.value = target[key];
    select.onchange = () => { target[key] = select.value; changed(after); };
    label.append(name, select);
    panel.append(label);
    refreshers.push(() => { select.value = target[key]; });
  }

  // Two colour pickers (dark, light), or one for the background.
  function colourRow(id, name) {
    const label = document.createElement('label');
    label.className = 'is-colour';
    label.append(name);
    const pair = Array.isArray(colours[id]);
    (pair ? [0, 1] : [null]).forEach((i) => {
      const input = document.createElement('input');
      input.type = 'color';
      const get = () => (pair ? colours[id][i] : colours[id]);
      input.value = get();
      input.oninput = () => {
        if (pair) colours[id][i] = input.value; else colours[id] = input.value;
        changed(applyLooks);
      };
      label.append(input);
      refreshers.push(() => { input.value = get(); });
    });
    panel.append(label);
  }

  button('Looks ▾', () => panel.classList.toggle('is-folded'));
  button('reset', () => {
    for (const id of ids) Object.assign(dots[id], start.dots[id]);
    for (const [k, v] of Object.entries(start.colours)) colours[k] = structuredClone(v);
    Object.assign(light, start.light);
    Object.assign(group, start.group);
    refreshers.forEach((f) => f());
    applyLooks();
    applyLight();
    placeGroup();
    write();
  });

  const show = document.createElement('label');
  show.className = 'is-check';
  const box = document.createElement('input');
  box.type = 'checkbox';
  box.checked = guides.visible;
  box.onchange = () => { guides.visible = box.checked; };
  show.append(box, ' guides (couch box, floor)');
  panel.append(show);

  heading('h3', 'all together');
  for (const s of GROUP_SLIDERS) slider(group, s, placeGroup);

  heading('h3', 'models');
  colourRow('background', 'background');
  for (const id of ids) {
    heading('h4', id);
    colourRow(id, 'colours');
    choice(dots[id], 'pattern', 'type', DITHER_TYPES, applyLooks);
    for (const s of DOT_SLIDERS) slider(dots[id], s, applyLooks);
  }

  heading('h3', 'light');
  for (const s of LIGHT_SLIDERS) slider(light, s, applyLight);

  panel.append(output);
  write();
}

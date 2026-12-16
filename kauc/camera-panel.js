/*
  Temporary: sliders for the camera (FRAME in scene.js), to experiment.
  Nothing is saved: a reload goes back to the camera as it is. "reset" does
  the same without reloading; the text at the bottom is the current setting.

  createCameraPanel(frame, refit)   frame: FRAME; refit: re-frames the shot
*/
const CSS = `
.camera-panel { position: fixed; top: 10px; right: 10px; z-index: 50; width: 270px;
  max-height: calc(100vh - 20px); overflow: auto; padding: 8px 10px; border-radius: 6px;
  background: rgba(20, 20, 20, 0.9); color: #eee; font: 11px/1.4 ui-monospace, monospace; }
.camera-panel.is-folded > :not(:first-child) { display: none; }
.camera-panel button { width: 100%; font: inherit; cursor: pointer; margin-bottom: 4px; }
.camera-panel h4 { margin: 8px 0 2px; font-size: 10px; color: #aaa; font-weight: normal; }
.camera-panel label { display: grid; grid-template-columns: 70px 1fr 40px; gap: 6px; align-items: center; margin: 1px 0; }
.camera-panel input { width: 100%; }
.camera-panel textarea { width: 100%; height: 70px; margin-top: 4px; font: 10px/1.3 ui-monospace, monospace; }
`;

// name, key, min, max, step, under which heading
const SLIDERS = [
  ['where it looks from'],
  ['tilt', 'tilt', -10, 90, 0.5],
  ['orbit', 'orbit', -180, 180, 0.5],
  ['zoom', 'zoom', 0.2, 6, 0.005],
  ['roll', 'roll', -45, 45, 0.5],
  ['lens'],
  ['fov', 'fov', 10, 150, 0.5],
  ['fisheye', 'fisheye', 0, 2, 0.01],
  ['fish zoom', 'fisheyeZoom', 0.5, 3, 0.01],
  ['on screen'],
  ['shift x', 'shiftX', -1.5, 1.5, 0.005],
  ['shift y', 'shiftY', -1.5, 1.5, 0.005],
  ['fit width', 'width', 0.1, 2, 0.01],
  ['fit height', 'height', 0.1, 2, 0.01],
  ['drift'],
  ['sway', 'sway', 0, 30, 0.1],
  ['sway speed', 'swaySpeed', 0, 1, 0.005],
];

export function createCameraPanel(frame, refit) {
  const start = { ...frame };

  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.append(style);

  const panel = document.createElement('div');
  panel.className = 'camera-panel';
  document.body.append(panel);

  const fold = document.createElement('button');
  fold.type = 'button';
  fold.textContent = 'Camera ▾';
  fold.onclick = () => panel.classList.toggle('is-folded');
  panel.append(fold);

  const reset = document.createElement('button');
  reset.type = 'button';
  reset.textContent = 'reset';
  panel.append(reset);

  const output = document.createElement('textarea');
  output.readOnly = true;
  const write = () => { output.value = 'camera ' + JSON.stringify(frame); };

  const inputs = [];
  for (const [name, key, min, max, step] of SLIDERS) {
    if (!key) {
      const h = document.createElement('h4');
      h.textContent = name;
      panel.append(h);
      continue;
    }
    const label = document.createElement('label');
    const input = document.createElement('input');
    const value = document.createElement('span');
    Object.assign(input, { type: 'range', min, max, step, value: frame[key] });
    value.textContent = frame[key];
    input.oninput = () => {
      frame[key] = Number(input.value);
      value.textContent = input.value;
      refit();
      write();
    };
    label.append(name, input, value);
    panel.append(label);
    inputs.push({ key, input, value });
  }

  reset.onclick = () => {
    Object.assign(frame, start);
    for (const { key, input, value } of inputs) {
      input.value = frame[key];
      value.textContent = frame[key];
    }
    refit();
    write();
  };

  panel.append(output);
  write();
}

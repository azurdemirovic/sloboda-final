/*
  Model surface: soft animated noise, cut into colour bands.

  Each model gets its own copy of the pattern with its own settings, laid
  over it from the front and sized to that model. The scene's light still
  shades it.
  Two layers of noise drifting in different directions are added together.
  The result runs from the first colour to the last, and is cut into
  colorCount × stepsPerColor flat bands. softness blurs the edges between
  bands (0 = hard edges, 1 = smooth gradient).
*/
import * as THREE from 'three';
import { PALETTE } from '../../assets/palette.js';
import { SIMPLEX_GLSL } from './simplex.js';

// Settings every model starts from; colours are picked per model.
export const NOISE_DEFAULTS = {
  colorCount: 5,
  speed: 0.5,
  scale: 0.6,
  stepsPerColor: 2,
  softness: 0,
  rotation: 0,
};

export const NOISE_CONTROLS = [
  { key: 'colorCount', min: 2, max: 5, step: 1 },
  { key: 'color1', type: 'palette', options: PALETTE },
  { key: 'color2', type: 'palette', options: PALETTE },
  { key: 'color3', type: 'palette', options: PALETTE },
  { key: 'color4', type: 'palette', options: PALETTE },
  { key: 'color5', type: 'palette', options: PALETTE },
  { key: 'speed', min: 0, max: 3, step: 0.01 },
  { key: 'scale', min: 0.05, max: 3, step: 0.01 },
  { key: 'stepsPerColor', min: 1, max: 10, step: 1 },
  { key: 'softness', min: 0, max: 1, step: 0.01 },
  { key: 'rotation', min: -180, max: 180, step: 1 },
];

const MAX_COLORS = 5;

const UNIFORMS_GLSL = /* glsl */`
  uniform float uTime;
  uniform vec3  uColors[${MAX_COLORS}];
  uniform float uCount;
  uniform float uSteps;
  uniform float uSoftness;
  uniform float uScale;
  uniform float uRotation;
  uniform vec3  uCenter;
  uniform float uSize;
  uniform float uSeed;
  varying vec3  vNoisePos;
`;

const FUNCTIONS_GLSL = /* glsl */`
${SIMPLEX_GLSL}
  // Colour of band k out of 'bands', spread evenly along the palette.
  vec3 bandColor(float k, float bands) {
    float pos = k / max(bands - 1.0, 1.0) * (uCount - 1.0);
    int a = int(floor(pos));
    int b = min(a + 1, int(uCount) - 1);
    return mix(uColors[a], uColors[b], fract(pos));
  }

  // Colour at a point on a model. The point is measured from the middle of
  // that model, in units of the model's height.
  vec3 noiseColor(vec3 world) {
    vec2 uv = (world.xy - uCenter.xy) / max(uSize, 0.0001);
    float r = radians(uRotation);
    uv = mat2(cos(r), -sin(r), sin(r), cos(r)) * uv;
    vec2 p = uv * 1.5 / max(uScale, 0.01) + uSeed * vec2(13.1, 7.7);

    float t = uTime * 0.25;
    float n = 0.6 * simplex(p * 0.8 + vec2(t, t * 0.6))
            + 0.4 * simplex(p * 1.4 - vec2(t * 0.7, -t) + 11.7);
    float v = clamp(0.5 + 0.6 * n, 0.0, 1.0);

    float bands = max(uCount * uSteps, 2.0);
    float x = v * bands;
    float k = min(floor(x), bands - 1.0);
    float f = x - k;
    float edge = smoothstep(1.0 - max(uSoftness, 0.001), 1.0, f);
    return mix(bandColor(k, bands), bandColor(min(k + 1.0, bands - 1.0), bands), edge);
  }
`;

function hexToVec3(hex, out) {
  const n = parseInt(hex.slice(1), 16);
  return out.set(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

// A model's settings: the defaults plus its five colour names from PALETTE.
export function noiseSettings(colorNames) {
  const params = { ...NOISE_DEFAULTS };
  colorNames.forEach((name, i) => { params['color' + (i + 1)] = name; });
  return params;
}

export function createNoiseSurface() {
  const covered = [];
  const box = new THREE.Box3();

  return {
    // Every mesh of one model gets that model's own pattern instead of its
    // own paint. Returns what the model's slider panel needs.
    cover(root, params) {
      const uniforms = {
        uTime:     { value: 0 },
        uColors:   { value: Array.from({ length: MAX_COLORS }, () => new THREE.Vector3()) },
        uCount:    { value: 5 },
        uSteps:    { value: 2 },
        uSoftness: { value: 0 },
        uScale:    { value: 1 },
        uRotation: { value: 0 },
        uCenter:   { value: new THREE.Vector3() },
        uSize:     { value: 1 },
        uSeed:     { value: covered.length * 3.7 },   // so no two start alike
      };

      const apply = () => {
        for (let i = 0; i < MAX_COLORS; i++) {
          hexToVec3(PALETTE[params['color' + (i + 1)]], uniforms.uColors.value[i]);
        }
        uniforms.uCount.value = params.colorCount;
        uniforms.uSteps.value = params.stepsPerColor;
        uniforms.uSoftness.value = params.softness;
        uniforms.uScale.value = params.scale;
        uniforms.uRotation.value = params.rotation;
      };
      apply();

      const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0 });
      material.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, uniforms);
        shader.vertexShader = 'varying vec3 vNoisePos;\n' + shader.vertexShader.replace(
          '#include <project_vertex>',
          '#include <project_vertex>\nvNoisePos = (modelMatrix * vec4(transformed, 1.0)).xyz;'
        );
        shader.fragmentShader = UNIFORMS_GLSL + FUNCTIONS_GLSL + shader.fragmentShader.replace(
          '#include <color_fragment>',
          // Colours are written as on screen; the lighting works in linear light.
          '#include <color_fragment>\ndiffuseColor.rgb = pow(noiseColor(vNoisePos), vec3(2.2));'
        );
      };
      root.traverse((c) => { if (c.isMesh) c.material = material; });

      covered.push({ root, params, uniforms, phase: 0 });
      return { params, apply };
    },

    // Measure each model where it now sits (in its pose), so its pattern is
    // centred on it and sized to it.
    fit() {
      for (const { root, uniforms } of covered) {
        box.makeEmpty().expandByObject(root, true);
        box.getCenter(uniforms.uCenter.value);
        uniforms.uSize.value = box.max.y - box.min.y;
      }
    },

    update(dt) {
      for (const m of covered) {
        m.phase += dt * m.params.speed;
        m.uniforms.uTime.value = m.phase;
      }
    },
  };
}

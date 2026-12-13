/*
  Model surface: the model itself, made of dither.

  Each model is lit as normal (with its own textures, if it has any). Then,
  pixel by pixel, how bright it came out decides back or front colour: the
  brighter the spot, the more front-colour dots. So the model's form and
  shading are drawn only in dots of two colours.

  type:       the dot pattern. random, or an ordered 2x2 / 4x4 / 8x8 grid.
  size:       how big one dot is, in screen pixels.
  brightness: shifts the whole model towards front (+) or back (-).
  contrast:   pushes light and dark further apart.

  solid: 1 = the model is one flat shape in its back colour, a silhouette
  (0 when not in use).

  The dots normally lie still on the screen and the model moves under them.
  With { stick: true } they lie on the model instead (on its body as it
  stands at rest), so they move with it: setScale() then says how many
  screen pixels one of the model's own units takes, each frame.
*/
import * as THREE from 'three';
import { PALETTE } from '../../assets/palette.js';
import { SIMPLEX_GLSL } from './simplex.js';

export const DITHER_TYPES = ['random', '2x2', '4x4', '8x8'];

// Shared with any other surface that wants the same dots (the background).
export const DITHER_GLSL = /* glsl */`
  uniform vec3  uBack;
  uniform vec3  uFront;
  uniform float uType;
  uniform float uCellPx;
  uniform float uBrightness;
  uniform float uContrast;
  uniform float uSolid;

${SIMPLEX_GLSL}

  // Ordered threshold grids, 0..1. Each size builds on the one below.
  float bayer2(vec2 a) { a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
  float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }
  float bayer8(vec2 a) { return bayer4(0.5 * a) * 0.25 + bayer2(a); }

  float ditherThreshold(vec2 cell) {
    if (uType < 0.5) return hash(cell + 17.0);
    if (uType < 1.5) return bayer2(cell);
    if (uType < 2.5) return bayer4(cell);
    return bayer8(cell);
  }
`;

// Runs on the finished lit colour, just before it is encoded for output.
// Brightness is judged as it will look on screen, and the chosen palette
// colour is handed back in linear light, so it comes out exact whether the
// picture goes straight to the screen or through the lens pass first.
export const DITHER_APPLY = /* glsl */`
  {
    vec3 seen = sRGBTransferOETF(vec4(gl_FragColor.rgb, 1.0)).rgb;
    float lum = dot(seen, vec3(0.2126, 0.7152, 0.0722));
    lum = clamp((lum - 0.5) * uContrast + 0.5 + uBrightness, 0.0, 1.0);
    vec2 cell = floor(gl_FragCoord.xy / max(uCellPx, 1.0));
    vec3 pick = uSolid > 0.5 ? uBack : (lum > ditherThreshold(cell) ? uFront : uBack);
    gl_FragColor.rgb = sRGBTransferEOTF(vec4(pick, 1.0)).rgb;
  }
`;

function hexToVec3(hex, out) {
  const n = parseInt(hex.slice(1), 16);
  return out.set(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

// The uniforms DITHER_GLSL reads, from one set of settings: colorBack,
// colorFront (names from PALETTE), type, size, brightness, contrast.
// pixelRatio: the renderer's, so 'size' stays in screen (CSS) pixels.
export function ditherUniforms(params, pixelRatio) {
  const uniforms = {
    uBack:       { value: new THREE.Vector3() },
    uFront:      { value: new THREE.Vector3() },
    uType:       { value: 2 },
    uCellPx:     { value: 2 },
    uBrightness: { value: 0 },
    uContrast:   { value: 1 },
    uSolid:      { value: 0 },
  };
  setDither(uniforms, params, pixelRatio);
  return uniforms;
}

// A colour by its PALETTE name, or a '#rrggbb' given directly.
const colour = (c) => PALETTE[c] ?? c;

// Writes changed settings into existing uniforms.
export function setDither(uniforms, params, pixelRatio) {
  hexToVec3(colour(params.colorBack), uniforms.uBack.value);
  hexToVec3(colour(params.colorFront), uniforms.uFront.value);
  uniforms.uType.value = DITHER_TYPES.indexOf(params.type);
  uniforms.uCellPx.value = params.size * pixelRatio;
  uniforms.uBrightness.value = params.brightness;
  uniforms.uContrast.value = params.contrast;
}

export function createDitherSurface({ pixelRatio = 1 } = {}) {
  return {
    // Turns every mesh of one model into dither, with that model's settings:
    // colorBack, colorFront (names from PALETTE), type, size, brightness,
    // contrast. Keeps the model's textures, sides and cut-out edges.
    cover(root, params, { stick = false } = {}) {
      const uniforms = ditherUniforms(params, pixelRatio);

      // Dots on the model: from where the point is on the model at rest,
      // seen from the front or the side, whichever it faces more.
      if (stick) uniforms.uPxPerUnit = { value: 1 };
      const stickVertex = /* glsl */`
        #include <begin_vertex>
        vRest = position;
        vRestNormal = normal;
      `;
      const stickCell = /* glsl */`
        vec2 plane = abs(vRestNormal.x) > abs(vRestNormal.z) ? vRest.zy : vRest.xy;
        vec2 cell = floor(plane * uPxPerUnit / max(uCellPx, 1.0));
      `;

      // Plain lit material keeping the model's own textures and colour;
      // the dither is added at the very end.
      const convert = (m) => {
        const material = new THREE.MeshStandardMaterial({
          color: m?.map ? 0xffffff : (m?.color ?? 0xffffff),
          map: m?.map || null,
          normalMap: m?.normalMap || null,
          roughness: m?.roughness ?? 0.8,
          metalness: m?.metalness ?? 0,
          side: m?.side ?? THREE.FrontSide,
          alphaTest: m?.alphaTest ?? 0,
        });
        material.onBeforeCompile = (shader) => {
          Object.assign(shader.uniforms, uniforms);
          let apply = DITHER_APPLY;
          if (stick) {
            apply = apply.replace('vec2 cell = floor(gl_FragCoord.xy / max(uCellPx, 1.0));', stickCell);
            shader.vertexShader = 'varying vec3 vRest;\nvarying vec3 vRestNormal;\n'
              + shader.vertexShader.replace('#include <begin_vertex>', stickVertex);
            shader.fragmentShader = 'uniform float uPxPerUnit;\nvarying vec3 vRest;\nvarying vec3 vRestNormal;\n' + shader.fragmentShader;
          }
          shader.fragmentShader = DITHER_GLSL + shader.fragmentShader.replace(
            '#include <colorspace_fragment>',
            apply + '\n#include <colorspace_fragment>'
          );
        };
        if (stick) material.customProgramCacheKey = () => 'dither-stick';
        return material;
      };

      root.traverse((c) => {
        if (!c.isMesh) return;
        c.material = Array.isArray(c.material) ? c.material.map(convert) : convert(c.material);
      });

      // Call after changing params to show the change.
      return {
        params,
        apply: () => setDither(uniforms, params, pixelRatio),
        setScale: (pxPerUnit) => { if (stick) uniforms.uPxPerUnit.value = pxPerUnit; },
        // A flat silhouette or not.
        setSolid: (on) => { uniforms.uSolid.value = on ? 1 : 0; },
      };
    },
  };
}

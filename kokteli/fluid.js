// Fluid background: one full-screen WebGL shader. The liquid is folded
// noise (domain-warped fbm) coloured from a 4-colour palette, so a new
// cocktail costs nothing but four new colours: no video, no images.

const VERT = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform vec2 uRes;
uniform float uTime;
uniform vec3 uC0;
uniform vec3 uC1;
uniform vec3 uC2;
uniform vec3 uC3;
uniform float uScale;
uniform float uWarp;
uniform float uStreak;
uniform float uGrain;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = m * p;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / min(uRes.x, uRes.y) * uScale;
  float t = uTime;

  // Two rounds of warping: q bends the space, r bends it again through q.
  vec2 q = vec2(fbm(p + vec2(0.0, 0.12 * t)),
                fbm(p + vec2(5.2, 1.3) - 0.10 * t));
  vec2 r = vec2(fbm(p + uWarp * q + vec2(1.7, 9.2) + 0.15 * t),
                fbm(p + uWarp * q + vec2(8.3, 2.8) - 0.126 * t));
  float f = fbm(p + uWarp * r);

  vec3 col = mix(uC0, uC1, smoothstep(0.25, 0.75, f));
  col = mix(col, uC2, smoothstep(0.45, 0.85, r.x) * 0.85);

  // Dark streaks along one contour of the folded field.
  float ridge = 1.0 - smoothstep(0.0, 0.09, abs(f - 0.5 + 0.15 * (q.y - 0.5)));
  col = mix(col, uC3, ridge * uStreak * smoothstep(0.3, 0.7, q.x));

  col += (hash(gl_FragCoord.xy + fract(t) * 100.0) - 0.5) * uGrain;
  gl_FragColor = vec4(col, 1.0);
}
`;

function compile(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(s);
    gl.deleteShader(s);
    throw new Error('Fluid shader failed to compile: ' + log);
  }
  return s;
}

export function hexToRgb(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

// Returns null when WebGL is unavailable; the caller then shows a CSS gradient.
export function createFluid(canvas, settings) {
  const gl = canvas.getContext('webgl', {
    antialias: false,
    alpha: false,
    depth: false,
    stencil: false,
    powerPreference: 'low-power',
  });
  if (!gl) return null;

  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    throw new Error('Fluid shader failed to link: ' + gl.getProgramInfoLog(prog));
  }
  gl.useProgram(prog);

  // One triangle that covers the whole screen.
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const u = {};
  for (const name of ['uRes', 'uTime', 'uC0', 'uC1', 'uC2', 'uC3', 'uScale', 'uWarp', 'uStreak', 'uGrain']) {
    u[name] = gl.getUniformLocation(prog, name);
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr * settings.resolution));
    const h = Math.max(1, Math.round(canvas.clientHeight * dpr * settings.resolution));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
  }

  // palette: four [r, g, b] arrays in 0..1
  function draw(time, palette) {
    resize();
    gl.uniform2f(u.uRes, canvas.width, canvas.height);
    gl.uniform1f(u.uTime, time);
    gl.uniform3fv(u.uC0, palette[0]);
    gl.uniform3fv(u.uC1, palette[1]);
    gl.uniform3fv(u.uC2, palette[2]);
    gl.uniform3fv(u.uC3, palette[3]);
    gl.uniform1f(u.uScale, settings.scale);
    gl.uniform1f(u.uWarp, settings.warp);
    gl.uniform1f(u.uStreak, settings.streaks);
    gl.uniform1f(u.uGrain, settings.grain);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  return { draw };
}

// 2D simplex noise in GLSL, shared by the surface shaders.
// simplex(p) returns roughly -1..1; hash(p) returns 0..1 per cell.
export const SIMPLEX_GLSL = /* glsl */`
  float hash(vec2 p) {
    p = mod(p, 289.0);
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  vec2 gradient(vec2 cell) {
    float a = hash(cell) * 6.2831853;
    return vec2(cos(a), sin(a));
  }

  // 2D simplex noise, roughly -1..1.
  float simplex(vec2 p) {
    const float F2 = 0.3660254038;   // (sqrt(3) - 1) / 2
    const float G2 = 0.2113248654;   // (3 - sqrt(3)) / 6
    vec2 i  = floor(p + (p.x + p.y) * F2);
    vec2 x0 = p - i + (i.x + i.y) * G2;
    vec2 o  = x0.x > x0.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
    vec2 x1 = x0 - o + G2;
    vec2 x2 = x0 - 1.0 + 2.0 * G2;
    vec3 t = max(0.5 - vec3(dot(x0, x0), dot(x1, x1), dot(x2, x2)), 0.0);
    t = t * t; t = t * t;
    vec3 n = t * vec3(
      dot(gradient(i), x0),
      dot(gradient(i + o), x1),
      dot(gradient(i + 1.0), x2)
    );
    return 70.0 * (n.x + n.y + n.z);
  }
`;

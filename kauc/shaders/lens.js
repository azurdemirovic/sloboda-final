/*
  Fisheye lens over the finished picture.

  The finished picture is drawn into a texture first, then laid on the
  screen through a lens that bulges the middle out and pulls the edges in.

  draw:     draws the finished picture into the target it is given
            (null = straight to the screen).
  strength: how strong the bulge is, 0 = off (draw goes straight to the
            screen and this pass is skipped).
  zoom:     crops in, to push the bent corners off the screen.
*/
import * as THREE from 'three';

const vertexShader = /* glsl */`
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const fragmentShader = /* glsl */`
  uniform sampler2D tPicture;
  uniform float uStrength;
  uniform float uZoom;
  uniform float uAspect;
  uniform vec3  uOutside;
  varying vec2 vUv;

  void main() {
    // From the centre, with x scaled so the bulge is round, not oval.
    vec2 p = (vUv - 0.5) * 2.0;
    p.x *= uAspect;
    float r2 = dot(p, p);
    p *= (1.0 + uStrength * r2) / max(uZoom, 0.01);
    p.x /= uAspect;
    vec2 uv = p * 0.5 + 0.5;

    vec4 colour = (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0)
      ? vec4(uOutside, 1.0)
      : texture2D(tPicture, uv);
    gl_FragColor = linearToOutputTexel(colour);
  }
`;

export function createLens(renderer, outsideColor) {
  const picture = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });

  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tPicture:  { value: picture.texture },
      uStrength: { value: 0 },
      uZoom:     { value: 1 },
      uAspect:   { value: 1 },
      uOutside:  { value: new THREE.Color(outsideColor) },
    },
  });

  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  const lensScene = new THREE.Scene();
  lensScene.add(quad);
  const lensCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const size = new THREE.Vector2();

  return {
    // Matches the picture to the canvas; call after the canvas changes size.
    setSize() {
      renderer.getDrawingBufferSize(size);
      picture.setSize(size.x, size.y);
      material.uniforms.uAspect.value = size.x / size.y;
    },
    // The colour drawn outside the bent picture.
    setOutside(color) {
      material.uniforms.uOutside.value.set(color);
    },
    render(draw, strength, zoom) {
      if (strength <= 0 && zoom === 1) {
        draw(null);
        return;
      }
      material.uniforms.uStrength.value = strength;
      material.uniforms.uZoom.value = zoom;
      draw(picture);
      renderer.setRenderTarget(null);
      renderer.render(lensScene, lensCamera);
    },
  };
}

/*
  The carpet: a flat rug lying on the floor under the couch.

  Positions are in the scene's units, the same ones the couch group sits in.
*/
import * as THREE from 'three';

export const CARPET = {
  x: -2.4,      // middle, left / right
  y: 0.2,       // height above the floor
  z: 0,         // middle, back / front
  width: 11.8,  // across
  depth: 20,    // back to front
  turn: 70,     // degrees, turns it on the floor
};

export function createCarpet(textureUrl, params = CARPET) {
  // One flat square, 1 × 1, facing up; the picture's top edge at the back.
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([
    -0.5, 0, -0.5,   0.5, 0, -0.5,   -0.5, 0, 0.5,   0.5, 0, 0.5,
  ], 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute([
    0, 1, 0,   0, 1, 0,   0, 1, 0,   0, 1, 0,
  ], 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute([
    0, 0,   1, 0,   0, 1,   1, 1,
  ], 2));
  geometry.setIndex([0, 2, 1, 1, 2, 3]);

  const texture = new THREE.TextureLoader().load(textureUrl);
  texture.colorSpace = THREE.SRGBColorSpace;

  // The picture has a cut-out edge (transparent), so see-through parts are
  // dropped rather than blended.
  const material = new THREE.MeshStandardMaterial({
    map: texture,
    side: THREE.DoubleSide,
    roughness: 0.9,
    metalness: 0,
    alphaTest: 0.1,
  });

  const mesh = new THREE.Mesh(geometry, material);

  // Puts it where params say; call again after changing them.
  function build() {
    mesh.position.set(params.x, params.y, params.z);
    mesh.rotation.set(0, params.turn * Math.PI / 180, 0);
    mesh.scale.set(params.width, 1, params.depth);
  }
  build();

  return { mesh, build, params };
}

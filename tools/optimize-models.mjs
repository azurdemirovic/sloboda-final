/*
  Makes the small, fast copies of the 3D models the site loads.

    node tools/optimize-models.mjs

  Reads tools/sources/*.glb (the untouched models; never edit or
  overwrite these) and writes assets/models/*.glb. Also shrinks the
  pictures listed in IMAGES (the carpet) into assets/images/.

  The models are drawn in dither dots, so fine detail never reaches the
  screen. What is kept: the shape, the base colour and normal textures
  (they give the dots their light and dark). What goes:
    - textures the site's material never reads (shine, glow)
    - extra data per point the site never uses (tangents, extra UV sets)
    - most of the mixer's triangles (it is small on screen)
    - animation keys that sit on a straight line between their neighbours
    - texture sizes above 512 px
  Everything is then packed with meshopt, which the page unpacks with a
  small decoder (assets/vendor/three/addons/libs/meshopt_decoder.module.js).

  The tools come from the older Sloboda project's node_modules (DEPS below).
*/
import { readdir, stat } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const DEPS = 'C:/PROJEKTI/klijenti/SLOBODA/node_modules/';
const dep = (p) => import(pathToFileURL(DEPS + p).href);

const { NodeIO } = await dep('@gltf-transform/core/dist/index.js');
const { ALL_EXTENSIONS } = await dep('@gltf-transform/extensions/dist/index.js');
const { dedup, prune, weld, simplify, resample, textureCompress, meshopt } =
  await dep('@gltf-transform/functions/dist/index.js');
const { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } = await dep('meshoptimizer/index.js');
const draco3d = (await dep('draco3dgltf/draco3dgltf.js')).default;
const sharp = (await dep('sharp/dist/index.mjs')).default;

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCES = path.join(ROOT, 'tools', 'sources');
const OUT = path.join(ROOT, 'assets', 'models');

await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
await MeshoptSimplifier.ready;

const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({
    'draco3d.decoder': await draco3d.createDecoderModule(),
    'meshopt.encoder': MeshoptEncoder,
    'meshopt.decoder': MeshoptDecoder,
  });

// Per model, on top of what every model gets.
const EXTRA = {
  'mixer.glb': { simplify: 0.25 },
};

function dropUnused(doc) {
  const root = doc.getRoot();
  for (const material of root.listMaterials()) {
    material.setMetallicRoughnessTexture(null);
    material.setEmissiveTexture(null);
    material.setEmissiveFactor([0, 0, 0]);
    material.setOcclusionTexture(null);
  }
  for (const mesh of root.listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      for (const semantic of prim.listSemantics()) {
        if (semantic === 'TANGENT' || /^TEXCOORD_[1-9]/.test(semantic) || semantic === 'COLOR_0') {
          prim.setAttribute(semantic, null);
        }
      }
    }
  }
  // Unpacked here, packed again with meshopt at the end.
  root.listExtensionsUsed()
    .filter((e) => e.extensionName === 'KHR_draco_mesh_compression')
    .forEach((e) => e.dispose());
}

const kb = (bytes) => `${(bytes / 1024).toFixed(0)} KB`;

// Every .glb in tools/sources, and in its crowd folder (the people on the
// square behind) into assets/models/crowd.
const MODELS = [
  ...(await readdir(SOURCES)).filter((f) => f.endsWith('.glb')),
  ...(await readdir(path.join(SOURCES, 'crowd'))).filter((f) => f.endsWith('.glb')).map((f) => 'crowd/' + f),
];

for (const file of MODELS) {
  const src = path.join(SOURCES, file);
  const out = path.join(OUT, file);
  const doc = await io.read(src);
  const extra = EXTRA[file] || {};

  dropUnused(doc);
  const steps = [dedup(), prune()];
  if (extra.simplify) {
    steps.push(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: extra.simplify, error: 0.005 }));
  }
  steps.push(
    resample({ tolerance: 5e-4 }),
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [512, 512], quality: 80 }),
    prune(),
    meshopt({ encoder: MeshoptEncoder, level: 'high' }),
  );
  await doc.transform(...steps);

  await io.write(out, doc);
  console.log(`${file}: ${kb((await stat(src)).size)} -> ${kb((await stat(out)).size)}`);
}

// Pictures used on 3D surfaces: source -> served copy, longest side in px.
const IMAGES = [
  { from: 'carpet.png', to: 'assets/images/carpet.webp', size: 512 },
];

for (const { from, to, size } of IMAGES) {
  const src = path.join(SOURCES, from);
  const out = path.join(ROOT, to);
  await sharp(src).resize(size, size, { fit: 'inside' }).webp({ quality: 80, alphaQuality: 90 }).toFile(out);
  console.log(`${from}: ${kb((await stat(src)).size)} -> ${kb((await stat(out)).size)}`);
}

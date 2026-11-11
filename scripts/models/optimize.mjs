// Optimise Sketchfab GLBs for the web UI: drop extras, simplify, WebP textures, meshopt.
// usage: node optimize.mjs <in.glb> <out.glb> <simplifyRatio> [dropNodeRegex]
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import {
  dedup, prune, weld, simplify, textureCompress, meshopt, resample, flatten, join, quantize,
} from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';

const [input, output, ratioArg, dropArg] = process.argv.slice(2);
const ratio = Number(ratioArg ?? 1);
const drop = dropArg ? new RegExp(dropArg, 'i') : null;

await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
await MeshoptSimplifier.ready;

const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

const doc = await io.read(input);
const root = doc.getRoot();

if (drop) {
  for (const node of root.listNodes()) {
    const meshName = node.getMesh()?.getName() ?? '';
    if (drop.test(node.getName()) || drop.test(meshName)) {
      console.log('  drop node:', node.getName() || meshName);
      node.dispose();
    }
  }
}

// Sketchfab exports carry up to 6 UV sets; only TEXCOORD_0 is referenced by these materials.
for (const mesh of root.listMeshes()) {
  for (const prim of mesh.listPrimitives()) {
    for (const sem of prim.listSemantics()) {
      if (/^TEXCOORD_[1-9]/.test(sem)) prim.setAttribute(sem, null);
    }
  }
}

const steps = [dedup(), flatten(), join(), weld()];
if (ratio < 1) steps.push(simplify({ simplifier: MeshoptSimplifier, ratio, error: 0.002 }));
steps.push(
  resample(),
  prune({ keepAttributes: false }),
  textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [1024, 1024], quality: 82 }),
  meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
);
await doc.transform(...steps);

await io.write(output, doc);
const tris = root.listMeshes().flatMap((m) => m.listPrimitives())
  .reduce((n, p) => n + (p.getIndices()?.getCount() ?? 0) / 3, 0);
console.log(`  ${output}: ${Math.round(tris).toLocaleString()} tris`);

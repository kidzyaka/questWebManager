// Remove triangles whose centroid is below a fraction of the model height (cuts off a display stand).
// usage: node slice.mjs in.glb out.glb <fraction>
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune } from '@gltf-transform/functions';
const [input, output, fracArg] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(input);
// Measure in world space via node world matrices.
const prims = [];
let minY = Infinity, maxY = -Infinity;
for (const node of doc.getRoot().listNodes()) {
  const mesh = node.getMesh(); if (!mesh) continue;
  const m = node.getWorldMatrix();
  for (const p of mesh.listPrimitives()) {
    const pos = p.getAttribute('POSITION'); const ys = new Float32Array(pos.getCount());
    for (let i = 0; i < pos.getCount(); i++) {
      const [x, y, z] = pos.getElement(i, []);
      const wy = m[1] * x + m[5] * y + m[9] * z + m[13];
      ys[i] = wy; minY = Math.min(minY, wy); maxY = Math.max(maxY, wy);
    }
    prims.push({ p, ys });
  }
}
const cut = minY + (maxY - minY) * Number(fracArg);
let removed = 0, kept = 0;
for (const { p, ys } of prims) {
  const idx = p.getIndices(); const src = idx.getArray(); const out = [];
  for (let t = 0; t < src.length; t += 3) {
    const cy = (ys[src[t]] + ys[src[t + 1]] + ys[src[t + 2]]) / 3;
    if (cy < cut) removed++; else { out.push(src[t], src[t + 1], src[t + 2]); kept++; }
  }
  idx.setArray(new Uint32Array(out));
}
await doc.transform(prune());
await io.write(output, doc);
console.log(`y ${minY.toFixed(3)}..${maxY.toFixed(3)} cut<${cut.toFixed(3)} removed ${removed} kept ${kept}`);

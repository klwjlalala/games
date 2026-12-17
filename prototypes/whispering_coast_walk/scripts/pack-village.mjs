// Offline build only. Pass the Standard glTF directory and the parent directory of the three KayKit packs.
import { NodeIO, Document } from '@gltf-transform/core';
import { dedup, mergeDocuments, prune, unpartition } from '@gltf-transform/functions';
import sharp from 'sharp';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';

const output = 'assets/3d';
const catalog = JSON.parse(await readFile(join(output, 'catalog.json')));
const io = new NodeIO();
const doc = new Document();
const scene = doc.createScene('Village');
doc.getRoot().setDefaultScene(scene);
// KayKit publishes both external glTF and self-contained .gltf.glb modules.
for (const [group, entries] of Object.entries(catalog.groups)) {
  const pack = catalog.packs[group];
  const root = pack ? join(process.argv[3], pack.repo + '-main') : process.argv[2];
  const files = await readdir(root, { recursive: true });
  for (const name of Object.keys(entries)) {
    const matches = files.filter((file) =>
      [name + '.gltf', name + '.gltf.glb'].includes(file.split(/[\\/]/).pop()),
    );
    if (matches.length !== 1) throw Error('Expected one model for ' + name);
    const part = await io.read(join(root, matches[0]));
    const original = part.getRoot().getDefaultScene();
    const objects = mergeDocuments(doc, part);
    const imported = objects.get(original);
    const [node] = imported.listChildren();
    if (imported.listChildren().length !== 1 || !node.getMesh()) throw Error('Unexpected hierarchy in ' + name);
    imported.removeChild(node);
    scene.addChild(node.setName(name));
    imported.dispose();
  }
}
for (const mat of doc.getRoot().listMaterials()) {
  mat.setMetallicRoughnessTexture(null).setOcclusionTexture(null).setMetallicFactor(0).setRoughnessFactor(0.85);
}
await doc.transform(prune(), dedup(), unpartition());
for (const map of doc.getRoot().listTextures()) {
  const image = sharp(map.getImage()).resize({ width: 768, withoutEnlargement: true });
  const alpha = (await image.metadata()).hasAlpha && !(await image.stats()).isOpaque;
  const bytes = alpha
    ? await image.png({ palette: true }).toBuffer()
    : await image.jpeg({ quality: 87, chromaSubsampling: '4:4:4' }).toBuffer();
  map
    .setImage(bytes)
    .setMimeType(alpha ? 'image/png' : 'image/jpeg')
    .setURI('');
}
await io.write(join(output, catalog.file), doc);
console.log(scene.listChildren().length, 'modules,', doc.getRoot().listTextures().length, 'shared maps');

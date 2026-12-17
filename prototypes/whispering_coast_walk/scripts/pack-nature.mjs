// Run offline with extracted 1K Poly Haven glTFs, their maps and EZ Tree's leaf folder.
import { Document, NodeIO } from '@gltf-transform/core';
import { MeshoptSimplifier as simplify } from 'meshoptimizer';
import sharp from 'sharp';
import { readFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';

const [source, leaves, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
await simplify.ready;
const doc = new Document(),
  scene = doc.createScene(),
  buffer = doc.createBuffer();
const texture = async (name, file, quality) =>
  doc
    .createTexture(name)
    .setImage(await sharp(file).jpeg({ quality, mozjpeg: true }).toBuffer())
    .setMimeType('image/jpeg');
for (const [name, type, detail, far] of [
  ['boulder_01', 'granite', 4500, 520],
  ['namaqualand_boulder_02', 'slab', 4200, 480],
  ['coast_rocks_05', 'reef', 12500, 1400],
  ['coastal_cliff_02', 'cliff', 9000, 0],
]) {
  const dir = join(source, name);
  const json = JSON.parse(readFileSync(join(dir, name + '.gltf')));
  const data = readFileSync(join(dir, json.buffers[0].uri));
  function read(id) {
    const a = json.accessors[id],
      view = json.bufferViews[a.bufferView];
    if (view.byteStride || ![5123, 5125, 5126].includes(a.componentType)) throw Error('Unsupported scan layout');
    const ArrayType =
      a.componentType === 5123 ? Uint16Array : a.componentType === 5125 ? Uint32Array : Float32Array;
    return new ArrayType(
      data.buffer,
      data.byteOffset + (view.byteOffset ?? 0) + (a.byteOffset ?? 0),
      a.count * { SCALAR: 1, VEC2: 2, VEC3: 3 }[a.type],
    );
  }
  const prim = json.meshes[0].primitives[0],
    { POSITION, NORMAL, TEXCOORD_0 } = prim.attributes;
  const position = read(POSITION),
    normals = read(NORMAL),
    uv = read(TEXCOORD_0),
    indices = Uint32Array.from(read(prim.indices));
  const map = (channel, q) => texture(type + channel, join(dir, 'textures', name + '_' + channel + '_1k.jpg'), q);
  const mat = doc
    .createMaterial(type)
    .setMetallicFactor(0)
    .setRoughnessFactor(0.84)
    .setBaseColorTexture(await map('diff', 88))
    .setNormalTexture(await map('nor_gl', 83));
  const accessor = (array, kind) => doc.createAccessor().setType(kind).setArray(array).setBuffer(buffer);
  for (const target of [detail, far].filter(Boolean)) {
    // Preserve UV seams at close range. A weighted UV error keeps small seams
    // from preventing the reduced shoreline meshes from reaching their budget.
    const [reduced] = simplify.simplifyWithAttributes(
      indices,
      position,
      3,
      uv,
      2,
      [0.08, 0.08],
      null,
      target * 3,
      1,
      ['Permissive', 'Prune'],
    );
    const [remap, count] = simplify.compactMesh(reduced);
    function attribute(src, stride) {
      const dest = new Float32Array(count * stride);
      for (let i = 0; i < remap.length; i++) {
        if (remap[i] >= count) continue;
        for (let j = 0; j < stride; j++) dest[remap[i] * stride + j] = src[i * stride + j];
      }
      return accessor(dest, 'VEC' + stride);
    }
    const key = type + (target === far ? 'Far' : '');
    const p = doc
      .createPrimitive()
      .setMaterial(mat)
      .setIndices(accessor(count < 65536 ? new Uint16Array(reduced) : reduced, 'SCALAR'))
      .setAttribute('POSITION', attribute(position, 3))
      .setAttribute('NORMAL', attribute(normals, 3))
      .setAttribute('TEXCOORD_0', attribute(uv, 2));
    scene.addChild(doc.createNode(key).setMesh(doc.createMesh(key).addPrimitive(p)));
    console.log(key, indices.length / 3, '->', reduced.length / 3, count);
  }
}
await new NodeIO().write(join(out, 'shore.glb'), doc);
for (const [name, key] of [
  ['grass_ground', 'grass'],
  ['coast_sand_01', 'sand'],
  ['japanese_zelkova_bark', 'bark'],
]) {
  for (const channel of ['diff', 'nor_gl']) {
    if (key === 'grass' && channel === 'nor_gl') continue;
    const size = channel === 'diff' || key === 'bark' ? 1024 : 512;
    await sharp(join(source, name, name + '_' + channel + '_1k.jpg'))
      .resize(size)
      .webp({ quality: 85 })
      .toFile(join(out, key + (channel === 'diff' ? '' : 'Normal') + '.webp'));
  }
}
for (const key of ['oak', 'pine', 'ash']) copyFileSync(join(leaves, key + '_color.png'), join(out, key + '.png'));

export function buildArcaneOrb(THREE) {
const root = new THREE.Group();
root.name = "ArcaneOrb_33";
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
function material(name, color, glow, intensity, opacity = 1) {
const m = new THREE.MeshStandardMaterial({
color,
emissive: glow,
emissiveIntensity: intensity,
metalness: 0.02,
roughness: 0.34,
transparent: opacity < 1,
opacity,
depthWrite: opacity === 1,
side: THREE.FrontSide
});
m.name = name;
return m;
}
const shell = material("AzureShell", 0x435ce8, 0x2946cf, 0.65, 0.19);
const field = material("VioletField", 0x5245df, 0x4932dc, 0.8, 0.13);
const band = material("ArcaneBand", 0x527aff, 0x4168ff, 1.1, 0.46);
const cyan = material("CyanEnergy", 0x89dcff, 0x62baff, 1.65);
const violet = material("VioletEnergy", 0x9d72ff, 0x7948ff, 1.3);
const rune = material("RuneLight", 0xc3eaff, 0x94caff, 1.5);
const white = material("CoreLight", 0xdaf7ff, 0xb5edff, 2.0);
function mesh(name, geometry, mat, parent = root) {
const obj = new THREE.Mesh(geometry, mat);
obj.name = name;
parent.add(obj);
return obj;
}
function sphere(name, radius, mat, w = 24, h = 16) {
return mesh(name, new THREE.SphereGeometry(radius, w, h), mat);
}
sphere("OuterEnergyEnvelope", 1.0, shell, 32, 20);
sphere("InnerArcaneField", 0.825, field, 28, 18);
const facets = [
material("CrystalAzure", 0x597cff, 0x4566ff, 1.15),
material("CrystalIndigo", 0x5149e8, 0x4234dc, 0.9),
material("CrystalAmethyst", 0x9864f5, 0x8545ff, 1.15),
material("CrystalIce", 0x8cdfff, 0x70cfff, 1.45),
material("CrystalRose", 0xc48cff, 0xa65cff, 1.2)
];
const levels = [
[-0.65, 0.0, 0],
[-0.40, 0.225, Math.PI / 6],
[-0.03, 0.335, 0],
[0.38, 0.245, Math.PI / 6],
[0.65, 0.0, 0]
];
const sides = 6;
const rings = levels.map(([y, r, phase]) =>
Array.from({ length: sides }, (_, i) => {
const a = phase + TAU * i / sides;
return V(Math.sin(a) * r, y, Math.cos(a) * r);
})
);
const geo = new THREE.BufferGeometry();
const positions = [];
function face(a, b, c, index) {
if (b.clone().sub(a).cross(c.clone().sub(a)).lengthSq() < 1e-12)
return;
const start = positions.length / 3;
for (const p of [a, b, c]) positions.push(p.x, p.y, p.z);
geo.addGroup(start, 3, index);
}
for (let k = 0; k < rings.length - 1; k++) {
for (let i = 0; i < sides; i++) {
const j = (i + 1) % sides;
const a = rings[k][i], b = rings[k][j];
const c = rings[k + 1][i], d = rings[k + 1][j];
const m = (i + k * 2) % facets.length;
face(a, b, c, m);
face(b, d, c, (m + 2) % facets.length);
}
}
geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
geo.computeVertexNormals();
geo.computeBoundingSphere();
mesh("FacetedArcaneCrystal", geo, facets);
function strokes(name, paths, radius, mat, radial = 4) {
const pos = [], idx = [];
for (const path of paths) {
for (let i = 1; i < path.length; i++) {
const a = path[i - 1], b = path[i];
const axis = b.clone().sub(a);
if (axis.lengthSq() < 1e-12) continue;
axis.normalize();
const ref = Math.abs(axis.y) < 0.9 ? V(0, 1, 0) : V(1, 0, 0);
const u = ref.cross(axis).normalize();
const v = axis.clone().cross(u).normalize();
const base = pos.length / 3;
for (const p of [a, b]) {
for (let j = 0; j < radial; j++) {
const t = TAU * j / radial;
const q = p.clone()
.addScaledVector(u, radius * Math.cos(t))
.addScaledVector(v, radius * Math.sin(t));
pos.push(q.x, q.y, q.z);
}
}
for (let j = 0; j < radial; j++) {
const n = (j + 1) % radial;
idx.push(
base + j, base + n, base + radial + j,
base + n, base + radial + n, base + radial + j
);
}
}
}
const g = new THREE.BufferGeometry();
g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
g.setIndex(idx);
g.computeVertexNormals();
g.computeBoundingSphere();
return mesh(name, g, mat);
}
const edges = [];
for (let i = 0; i < sides; i++) {
edges.push(rings.map(r => r[i]));
for (let k = 1; k < rings.length - 1; k++) {
edges.push([rings[k][i], rings[k][(i + 1) % sides]]);
}
}
strokes("CrystalLuminousSeams", edges, 0.012, cyan);
function ring(name, r, thickness, mat, rx, ry, rz, y = 0) {
const obj = mesh(name, new THREE.TorusGeometry(r, thickness, 6, 64), mat);
obj.rotation.set(rx, ry, rz);
obj.position.y = y;
return obj;
}
ring("OuterAzureHalo", 0.954, 0.037, band, 0, 0, 0);
ring("OuterInclinedHalo", 0.936, 0.022, band, 1.02, 0.38, 0.4);
ring("EquatorialEnergy", 0.827, 0.018, band, Math.PI / 2, 0, 0.24);
ring("ObliqueEnergy", 0.837, 0.013, violet, 0.68, -0.72, 0.2);
const glyphs = [
[[[-1,-1],[0,1],[1,-1]], [[-0.5,0],[0.5,0]]],
[[[0,-1],[0,1],[1,0],[0,-0.2],[-1,0.5]]],
[[[-1,1],[1,1],[-0.6,-1],[1,-1]]],
[[[-1,0],[0,1],[1,0],[0,-1],[-1,0]]],
[[[0,-1],[0,1]], [[-1,0.5],[0,0],[1,0.5]]],
[[[-1,-1],[-1,1],[1,0],[-1,-1]]]
];
const marks = [];
for (let row = 0; row < 2; row++) {
const lat = row === 0 ? 0.46 : -0.46;
const tilt = new THREE.Quaternion().setFromEuler(
new THREE.Euler(0.20, 0, row === 0 ? -0.22 : 0.28)
);
for (let i = 0; i < 12; i++) {
const a = TAU * (i + row * 0.5) / 12;
const shape = glyphs[(i * 5 + row) % glyphs.length];
for (const line of shape) {
marks.push(line.map(([x, y]) => {
const t = a + x * 0.068;
const p = lat + y * 0.082;
return V(
Math.sin(t) * Math.cos(p),
Math.sin(p),
Math.cos(t) * Math.cos(p)
).multiplyScalar(0.865).applyQuaternion(tilt);
}));
}
}
}
strokes("ArcaneRuneBelts", marks, 0.011, rune);
const arcs = [];
for (let i = 0; i < 6; i++) {
const path = [];
const q = new THREE.Quaternion().setFromEuler(
new THREE.Euler(0.65 + i * 0.37, i * 1.17, i * 0.53)
);
for (let j = 0; j <= 20; j++) {
const t = j / 20;
const a = i * 0.91 + t * 1.22;
const y = 0.10 * Math.sin(t * Math.PI * 3 + i);
const r = Math.sqrt(0.89 ** 2 - y * y);
path.push(V(r * Math.sin(a), y, r * Math.cos(a)).applyQuaternion(q));
}
arcs.push(path);
}
strokes("CurvedManaStreams", arcs, 0.010, cyan);
const heart = mesh("RadiantHeart", new THREE.OctahedronGeometry(0.13), white);
heart.scale.set(0.70, 1.45, 0.70);
heart.position.set(0, 0.19, 0.294);
const upper = mesh("UpperCrystalFlare", new THREE.OctahedronGeometry(0.075), cyan);
upper.scale.set(0.72, 1.7, 0.72);
upper.position.set(0, 0.51, 0);
const lower = mesh("LowerCrystalFlare", new THREE.OctahedronGeometry(0.065), violet);
lower.scale.set(0.85, 1.6, 0.85);
lower.position.set(0, -0.49, 0.14);
const sparkGeo = new THREE.OctahedronGeometry(0.027);
for (let i = 0; i < 6; i++) {
const a = i * 2.39996323;
const y = 0.48 * Math.sin(i * 1.81);
const r = Math.sqrt(0.70 ** 2 - y * y);
const spark = mesh("ManaSpark_" + i, sparkGeo, i % 2 ? violet : white);
spark.position.set(Math.sin(a) * r, y, Math.cos(a) * r);
spark.scale.y = 1.3;
}
root.updateMatrixWorld(true);
const bounds = new THREE.Box3().setFromObject(root);
const lift = -bounds.min.y;
for (const child of root.children) child.position.y += lift;
root.updateMatrixWorld(true);
return root;
}

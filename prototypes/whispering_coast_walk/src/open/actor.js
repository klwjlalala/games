import * as T from './vendor/three.module.min.js';
import { outfit, pouch } from './outfits.js';
import { portrait, complexion, trim } from './tailoring.js';
import { clamp, ground } from './land.js';

// All parts share one skin and one draw call per character. The bind pose faces -Z.
const ball = new T.SphereGeometry(0.5, 10, 8),
  box = new T.BoxGeometry();
const roll = new T.CylinderGeometry(0.5, 0.5, 1, 12),
  flare = new T.CylinderGeometry(0.36, 0.5, 1, 12);

const apron = new T.CylinderGeometry(0.36, 0.5, 1, 12, 1, true, Math.PI / 2, Math.PI);
const fabric = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
const palette = {
  lina: [0x287e72, 0x82401e, 0xf7cb75],
  horn: [0x783b24, 0x4a3027, 0xc19a65],
  nia: [0xd38b28, 0x663621, 0xefeace],
  finn: [0x126674, 0x31272b, 0xd99f3d],
  orin: [0x76774f, 0xe3d7b9, 0xe9debd],
  mara: [0xb44039, 0x492427, 0xffedcf],
  garrick: [0x344054, 0x392c2b, 0xa2653e],
  barton: [0x213862, 0xcac6bf, 0xd04630],
};
const leather = 0x522b1f,
  buckle = 0xffbf49,
  cream = 0xffe8b3,
  dark = 0x2a2130;
const TAU = 2 * Math.PI;
function tailor() {
  const bones = [],
    positions = [],
    colors = [],
    indices = [],
    weights = [],
    joints = [],
    normals = [];
  function joint(parent, name, x, y, z) {
    const b = new T.Bone();
    b.name = name;
    b.position.set(x, y, z);
    parent?.add(b);
    b.userData.index = bones.length;
    bones.push(b);
    return b;
  }
  const transform = new T.Object3D(),
    v = new T.Vector3(),
    normal = new T.Matrix3();
  function sew(b, geometry, tint, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0, blend = null) {
    b.updateWorldMatrix(true, false);
    transform.position.set(x, y, z);
    transform.scale.set(w, h, d);
    transform.rotation.set(rx, ry, rz);
    transform.updateMatrix();
    const m = transform.matrix.premultiply(b.matrixWorld);
    normal.getNormalMatrix(m);
    const color = new T.Color(tint),
      first = positions.length / 3;
    const attrs = geometry.attributes;
    for (let i = 0; i < attrs.position.count; i++) {
      v.fromBufferAttribute(attrs.position, i).applyMatrix4(m);
      positions.push(v.x, v.y, v.z);
      v.fromBufferAttribute(attrs.normal, i).applyNormalMatrix(normal);
      normals.push(v.x, v.y, v.z);
      const shade = attrs.color?.getX(i) ?? 1;
      colors.push(color.r * shade, color.g * (attrs.color?.getY(i) ?? 1), color.b * (attrs.color?.getZ(i) ?? 1));
      const amount = blend ? clamp((attrs.uv.getY(i) - 0.2) * 1.65, 0, 1) : 0;
      joints.push(b.userData.index, blend?.userData.index ?? 0, 0, 0);
      weights.push(1 - amount, amount, 0, 0);
    }
    if (geometry.index) for (const n of geometry.index.array) indices.push(first + n);
    else for (let i = 0; i < attrs.position.count; i++) indices.push(first + i);
  }
  function fit() {
    const geo = new T.BufferGeometry();
    for (const [name, values] of Object.entries({ position: positions, color: colors, normal: normals }))
      geo.setAttribute(name, new T.Float32BufferAttribute(values, 3));
    geo.setAttribute('skinIndex', new T.Uint16BufferAttribute(joints, 4));
    geo.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4));
    geo.setIndex(indices);
    const mesh = new T.SkinnedMesh(geo, fabric);
    mesh.add(bones[0]);
    mesh.updateMatrixWorld(true);
    mesh.bind(new T.Skeleton(bones));
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.boundingSphere = new T.Sphere(new T.Vector3(0, 1.4, 0), 2.1);
    return mesh;
  }
  return { joint, sew, fit };
}

const travelBlue = 0x135997;
function mantle() {
  const geo = new T.PlaneGeometry(1, 1, 60, 48);
  const { uv, position } = geo.attributes;
  const shades = [];
  const ocean = new T.Color(0x117eae),
    blue = new T.Color(travelBlue),
    cloth = new T.Color(),
    jewel = new T.Color(0x67e4db),
    embroidery = new T.Color(0xf3c657);
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i) * 2 - 1,
      t = uv.getY(i),
      fold = Math.cos(u * 11 + t);
    position.setXYZ(
      i,
      u * (0.29 + 0.215 * t),
      -t * (0.98 - 0.14 * u * u + 0.017 * fold),
      0.07 + t * (0.12 + 0.038 * fold) - u * u * 0.16,
    );
    // Keep the entire compass woven into the fabric, including during jumps.
    const x = Math.abs(u), y = Math.abs(t - 0.77) * 2.1;
    const s = (0.84 + 0.16 * fold) * (0.52 + 0.48 * Math.min(1, t * 1.7));
    const edge = x > 0.946 || t > 0.966 || (t > 0.902 && t < 0.926);
    const points = Math.min(2.5 * x + y, x + 2.5 * y) < 0.267;
    const gem = Math.abs(x - 0.73) + y < 0.128;
    const rim = x + y < 0.185;
    const thread = x + y < 0.102 ? jewel : edge || points || rim || gem ? embroidery : cloth.lerpColors(blue, ocean, t * t);
    shades.push(thread.r * s, thread.g * s, thread.b * s);
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(shades, 3));
  geo.computeVertexNormals();
  return geo;
}
const cape = mantle();
function shadow() {
  const geometry = new T.PlaneGeometry(1.12, 0.78).rotateX(-Math.PI / 2);
  return new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { opacity: { value: 0.54 } },
      vertexShader: `varying vec2 coord;
      void main(){coord=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 coord; uniform float opacity;
      void main(){gl_FragColor=vec4(.095,.052,.023,opacity*pow(max(0.,1.-dot(coord,coord)),2.));}`,
    }),
  );
}

export function figure(id) {
  const { joint, sew, fit } = tailor();
  const skin = complexion(id);
  const [coat, hair, accent] = palette[id] ?? [travelBlue, 0x612e1c, 0xe89c37];
  const root = new T.Group();
  // Adult residents share a rig, with small variations in stature and shoulder width.
  const stature = { nia: 0.89, mara: 0.96, lina: 0.95, barton: 1.026, garrick: 1.047, orin: 1.032 }[id] ?? 1;
  const build = { horn: 1.15, garrick: 1.144, orin: 0.94, finn: 0.97, nia: 0.92 }[id] ?? 1;
  root.scale.set(build, stature, build);
  const hip = joint(null, 'hips', 0, 0.83, 0);
  const spine = joint(hip, 'spine', 0, 0.106, 0);
  const head = joint(spine, 'head', 0, 0.5, 0);
  // The eye pivot avoids allocating a morph texture as wide as the full outfit.
  const eyelids = joint(head, 'eyelids', 0, 0.181, 0);
  const scabbard = id ? null : joint(spine, 'scabbard', -0.312, 0.295, 0.444);
  const neck = joint(spine, 'cape', 0, 0.42, 0.16);
  const hem = joint(neck, 'hem', 0, -0.42, 0.095);
  const oval = (b, c, ...args) => sew(b, ball, c, ...args);
  portrait({ sew, head, eyelids }, id, hair, coat);
  if (id === 'lina') {
    oval(head, 0xf5c564, 0, 0.476, 0, 0.995, 0.078, 0.94);
    sew(head, flare, 0xe7ad4c, 0, 0.566, 0, 0.645, 0.23, 0.606);
    sew(head, roll, coat, 0, 0.521, 0, 0.644, 0.062, 0.609);
  } else if (id === 'finn' || id === 'barton') {
    oval(head, coat, 0, 0.48, 0.02, 0.686, 0.286, 0.65);
    sew(head, roll, accent, 0, 0.449, 0, 0.683, 0.065, 0.669);
    if (id === 'barton') oval(head, dark, 0, 0.444, -0.277, 0.55, 0.047, 0.293);
  } else if (id === 'mara') oval(head, hair, 0, 0.45, 0.248, 0.368, 0.381, 0.363);
  if (id === 'barton' || id === 'orin') oval(head, hair, 0, 0.044, -0.12, 0.42, 0.237, 0.269);
  sew(spine, flare, id ? coat : cream, 0, 0.169, 0, 0.514, 0.61, 0.406);
  sew(spine, roll, leather, 0, 0.006, 0, 0.527, 0.115, 0.409);
  sew(spine, box, buckle, 0, 0, -0.204, 0.106, 0.072, 0.033);
  oval(spine, coat, 0, 0.423, 0, 0.723, 0.204, 0.513);
  outfit({ sew, head, spine, box, roll, scabbard }, id, coat, hair);
  trim({ sew, spine, box, oval }, id, coat, accent);
  if (!id) {
    sew(neck, cape, 0xffffff, 0, 0, 0, 1, 1, 1, 0, 0, 0, hem);

    sew(spine, pouch, leather, 0, 0.173, 0.32, 0.455, 0.404, 0.226);
    sew(spine, pouch, 0x9a4f23, 0, 0.182, 0.358, 0.414, 0.386, 0.18);
    sew(spine, pouch, 0xbf702e, 0, 0.282, 0.402, 0.477, 0.194, 0.144);
    sew(spine, pouch, leather, 0, 0.211, 0.477, 0.088, 0.198, 0.032);
    sew(spine, pouch, buckle, 0, 0.161, 0.503, 0.086, 0.067, 0.023);
    sew(spine, roll, accent, 0, 0.467, 0.32, 0.178, 0.684, 0.178, 0, 0, Math.PI / 2);
    for (const s of [-1, 1]) {
      sew(spine, roll, leather, s * 0.19, 0.467, 0.32, 0.194, 0.049, 0.194, 0, 0, Math.PI / 2);
      sew(spine, roll, 0xffcc78, s * 0.344, 0.467, 0.32, 0.112, 0.02, 0.112, 0, 0, Math.PI / 2);
      sew(spine, box, leather, s * 0.213, 0.244, -0.145, 0.051, 0.41, 0.074, 0, 0, -s * 0.18);
    }
  } else if (['horn', 'garrick', 'mara', 'lina'].includes(id)) {
    sew(spine, apron, accent, 0, 0.064, -0.084, 0.477, 0.616, 0.363);
    sew(spine, box, leather, 0, 0.045, -0.27, 0.262, 0.135, 0.035);
  }
  // Dress each resident for work, retaining their silhouette from the back.
  if (id === 'nia' || id === 'lina') {
    if (id === 'lina') for (const side of [-1, 1]) {
      const locks = 4;
      for (let j = 0; j < locks; j++)
        oval(head, hair, side * (0.203 + 0.019 * (j % 2)), 0.15 - j * 0.071, 0.18, 0.117, 0.159, 0.12);
      sew(head, roll, coat, side * 0.205, 0.206 - locks * 0.071, 0.18, 0.121, 0.049, 0.119);
    }
    sew(spine, flare, coat, 0, -0.118, 0, 0.593, 0.314, 0.454);
    sew(spine, roll, cream, 0, -0.262, 0, 0.598, 0.042, 0.459);
    if (id === 'nia')
      for (let i = 0; i < 10; i++)
        oval(spine, cream, 0.29 * Math.cos(i * 0.63), 0.399, 0.232 * Math.sin(i * 0.63), 0.156, 0.167, 0.165);
  }
  if (id === 'horn' || id === 'orin') {
    for (const sign of [-1, 1]) {
      oval(head, hair, sign * 0.071, 0.091, -0.253, 0.167, 0.065, 0.062, 0, 0, -sign * 0.33);
    }
  }
  if (id === 'mara') {
    sew(spine, flare, coat, 0, -0.153, 0, 0.62, 0.39, 0.51);
    sew(spine, roll, accent, 0, -0.333, 0, 0.625, 0.045, 0.507);
    for (const side of [-1, 1]) {
      oval(head, buckle, 0.264 * side, 0.097, 0, 0.048, 0.082, 0.052);
      oval(head, buckle, 0.023 * side, 0.475, 0.44, 0.078, 0.088, 0.093);
    }
  }
  if (id === 'garrick') {
    sew(head, roll, 0x682d26, 0, 0.393, 0, 0.623, 0.069, 0.614);
    for (let j = 0; j < 9; j++)
      oval(
        head,
        hair,
        0.219 * Math.sin((j - 4) * 0.344),
        0.034 + 0.023 * Math.abs(j - 4),
        -0.191 * Math.cos((j - 4) * 0.344),
        0.121,
        0.168,
        0.115,
      );
    for (const side of [-1, 1])
      sew(spine, box, leather, side * 0.111, 0.232, 0.201, 0.042, 0.465, 0.054, 0, 0, side * 0.568);
  }
  if (id === 'barton' || id === 'finn') {
    for (const side of [-1, 1]) {
      sew(spine, box, accent, side * 0.133, 0.236, -0.199, 0.042, 0.351, 0.041, 0, 0, -side * 0.4);
      oval(spine, buckle, side * 0.095, 0.124, -0.218, 0.036, 0.036, 0.024);
    }
    if (id === 'finn') sew(head, box, cream, 0, 0.458, -0.338, 0.086, 0.069, 0.012, 0, 0, 0.785);
  }
  if (!id) {
    // Rolled map, stitching, shoulder fasteners and layered side-swept fringe.
    for (let k = 0; k < 8; k++) sew(spine, box, cream, -0.177 + k * 0.051, 0.315, 0.478, 0.024, 0.012, 0.01);
    for (const side of [-1, 1]) {
      oval(spine, buckle, side * 0.246, 0.422, -0.178, 0.068, 0.069, 0.048);
      sew(spine, box, 0x773e22, side * 0.151, 0.112, 0.451, 0.037, 0.199, 0.027);
      sew(spine, box, buckle, side * 0.151, 0.114, 0.471, 0.057, 0.046, 0.016);
    }
    sew(spine, roll, cream, 0.273, 0.154, 0.32, 0.09, 0.356, 0.095, -0.18);
    sew(spine, roll, leather, 0.273, 0.168, 0.32, 0.102, 0.066, 0.105, -0.18);
  }
  const limbs = [-1, 1].map((s) => {
    const side = s < 0 ? 'L' : 'R';
    const thigh = joint(hip, 'thigh' + side, s * 0.122, 0, 0);
    const shin = joint(thigh, 'knee' + side, 0, -0.387, 0);
    const foot = joint(shin, 'ankle' + side, 0, -0.387, 0);
    const arm = joint(spine, 'shoulder' + side, s * 0.288, 0.358, 0);
    const elbow = joint(arm, 'elbow' + side, 0, -0.297, 0);
    oval(thigh, 0x303044, 0, -0.188, 0, 0.232, 0.54, 0.233);
    oval(shin, dark, 0, -0.106, 0, 0.186, 0.335, 0.2);
    sew(shin, flare, leather, 0, -0.244, 0, 0.207, 0.308, 0.201);
    sew(shin, roll, 0x995124, 0, -0.126, 0, 0.227, 0.073, 0.234);
    oval(foot, leather, 0, -0.016, -0.055, 0.208, 0.172, 0.35);
    oval(foot, dark, 0, -0.082, -0.058, 0.217, 0.065, 0.369);
    oval(arm, !id || id === 'lina' || id === 'mara' ? cream : coat, 0, -0.137, 0, 0.194, 0.406, 0.207);
    sew(elbow, roll, id ? accent : leather, 0, -0.117, 0, 0.159, 0.205, 0.166);
    sew(elbow, roll, id ? coat : 0xca823d, 0, -0.032, 0, 0.169, 0.055, 0.182);
    oval(elbow, id ? skin : leather, 0, -0.258, -0.01, 0.155, 0.194, 0.172);
    oval(elbow, id ? skin : leather, -s * 0.058, -0.248, -0.065, 0.066, 0.105, 0.069);
    sew(arm, roll, coat, 0, -0.218, 0, 0.202, 0.059, 0.211);
    sew(arm, roll, accent, 0, -0.228, 0, 0.207, 0.017, 0.214);
    sew(shin, box, buckle, s * 0.104, -0.129, -0.037, 0.024, 0.044, 0.062);
    for (const k of [-1, 1]) sew(shin, box, 0xb97442, 0, -0.226, -0.098, 0.112, 0.015, 0.015, 0, 0, k * 0.53);
    return { thigh, shin, foot, arm, elbow };
  });
  const blinkPhase = id ? (Object.keys(palette).indexOf(id) + 1) * 0.613 : 0;
  const mesh = fit(),
    contact = shadow();
  root.add(mesh, contact);
  const parcel = new T.Group();
  if (id) {
    spine.add(parcel);
    for (const [c, y, w, h, d] of [
      [0x955227, 0.077, 0.548, 0.313, 0.39],
      [0xf4c275, 0.154, 0.55, 0.037, 0.396],
      [0x57301e, 0.077, 0.055, 0.326, 0.41],
    ]) {
      const pack = new T.Mesh(box, new T.MeshLambertMaterial({ color: c }));
      pack.position.set(0, y, -0.446);
      pack.scale.set(w, h, d);
      parcel.add(pack);
    }
    parcel.visible = false;
  }
  let cycle = 0,
    motion = 0,
    landing = 0,
    lastAir = 0;
  function animate(dt, speed, time, air = 0, gather = 0, surface = ground, carrying = false) {
    parcel.visible = carrying;
    const blinkTime = (time + blinkPhase) % 4.31;
    eyelids.scale.y = 1 - 0.93 * Math.max(0, 1 - Math.abs(blinkTime - 3.35) / 0.105);
    const { x, z, y } = root.position,
      yaw = root.rotation.y;
    const sin = Math.sin(yaw),
      cos = Math.cos(yaw);
    const running = clamp((speed - 3) / 5, 0, 1);
    const lift = clamp(air * 4, 0, 1);
    if (lastAir > 0 && !air) landing = 0.133;
    lastAir = air;
    landing *= Math.exp(-12 * dt);
    motion += (Math.min(1, speed / 1.6) - motion) * (1 - Math.exp(-16 * dt));
    const stride = 1.6 + running * 1.6;
    cycle = (cycle + (dt * speed) / stride) % 1;
    const swing = Math.cos(TAU * cycle) * motion;
    const bob = Math.sin(2 * TAU * cycle) * motion;
    const crouch = gather * 0.2 + landing;
    hip.position.y = 0.833 + 0.026 * bob + air - crouch;
    spine.rotation.set(-motion * (0.105 + running * 0.17) - gather * 0.75 - landing, 0.126 * swing, 0.037 * swing);
    spine.position.y = 0.106 + 0.011 * Math.sin(3 * time);
    const look = (1 - motion) * (1 - gather) * (1 - lift);
    const idle = time + blinkPhase * 2;
    head.rotation.set(
      -spine.rotation.x * 0.57 + Math.sin(idle * 2.3) * 0.025,
      -0.106 * swing + look * 0.126 * Math.sin(idle * 0.87),
      look * 0.034 * Math.sin(idle * 1.37),
    );
    spine.rotation.y += look * 0.037 * Math.sin(idle * 1.4);
    neck.rotation.x = -0.03 - motion * 0.18 - lift * 0.18;
    hem.rotation.x = -0.19 - motion * 0.46 + 0.117 * Math.sin(5 * time + cycle * TAU);
    if (scabbard) scabbard.rotation.x = -0.32 * motion - 0.14 * running - 0.24 * lift;
    hem.rotation.z = swing * 0.124 + 0.06 * Math.sin(time * 3);
    // Compute both targets before bending the knees. If a planted foot is
    // beyond full extension, let the pelvis follow the slope down.
    for (const [i, limb] of limbs.entries()) {
      const side = i ? 1 : -1;
      const phase = (cycle + i * 0.5) % 1;
      const planted = 0.5 - 0.23 * running;
      const t = clamp((phase - planted) / (1 - planted), 0, 1);
      const forward =
        motion * stride * planted * (phase < planted ? phase / planted - 0.5 : 0.5 - t * t * (3 - 2 * t));
      const reach = forward * (1 - lift) + side * 0.197 * lift;
      const lateral = side * 0.122 * build;
      const floor =
        (surface(x + cos * lateral + sin * reach * build, z - sin * lateral + cos * reach * build) - y) / stature;
      const rise = Math.sin(Math.PI * t) * (0.13 + 0.19 * running) * motion;
      limb.reach = reach;
      limb.rise = rise;
      limb.sole = floor * (1 - lift) + rise * (1 - lift) + lift * (i ? 0.26 : 0.087);
      const maxDrop = Math.sqrt(Math.max(0, 0.772 ** 2 - reach ** 2));
      hip.position.y = Math.min(hip.position.y, air + 0.114 + limb.sole + maxDrop);
    }
    for (const [i, { thigh, shin, foot, arm, elbow, reach, rise, sole }] of limbs.entries()) {
      const side = i ? 1 : -1;
      // Two-link inverse kinematics keep the sole at terrain height on the support leg.
      const down = Math.max(0.18, hip.position.y - air - 0.114 - sole);
      const bend = Math.acos(clamp(Math.hypot(reach, down) / 0.774, 0, 1));
      thigh.rotation.x = Math.atan2(-reach, down) + bend;
      shin.rotation.x = -2 * bend;
      foot.rotation.x = -thigh.rotation.x - shin.rotation.x - 0.31 * rise - lift * 0.42;
      arm.rotation.x = side * swing * (0.51 + running * 0.2) - 0.12 + gather * 0.26;
      arm.rotation.z = side * (0.12 + lift * 0.78 + 0.04 * motion);
      elbow.rotation.x = 0.22 + 0.65 * motion + 0.46 * running + gather * 0.48;
      if (carrying) {
        arm.rotation.set(0.56, 0, -side * 0.041);
        elbow.rotation.x = 1.068;
      }
    }
    const dx = (surface(x + 0.15, z) - surface(x - 0.15, z)) / 0.3;
    const dz = (surface(x, z + 0.15) - surface(x, z - 0.15)) / 0.3;
    contact.quaternion.setFromUnitVectors(
      new T.Vector3(0, 1, 0),
      new T.Vector3(-dx, 1, -dz).normalize().applyAxisAngle(new T.Vector3(0, 1, 0), -yaw),
    );
    contact.position.y = 0.047;
    contact.material.uniforms.opacity.value = 0.64 - air * 0.26;
  }
  return { root, animate };
}

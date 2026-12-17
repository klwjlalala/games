import * as T from './vendor/three.module.min.js';

const oak = 0x713720, tar = 0x372731, enamel = 0x1b656a, brass = 0xf5b04a, chalk = 0xffedc7;
const quarter = Math.PI / 2;

// One patch of linen, laced to six ribs and instanced around the rotating axle.
// The middle of each bay bows forward. Edges meet the wooden rails on both faces.
function stretchedLinen() {
  const geometry = new T.PlaneGeometry(1, 1, 16, 50);
  const { position, uv } = geometry.attributes;
  const dye = new T.Color(), colors = [];
  for (let i = 0; i < position.count; i++) {
    const u = uv.getX(i), v = uv.getY(i);
    const puff = Math.sin(Math.PI * u) * Math.abs(Math.sin(v * Math.PI * 5));
    const tension = Math.sin(Math.PI * v);
    const width = 1.34 - 0.075 * tension;
    position.setXYZ(i, 0.105 + width * u, 2.15 + v * 5.1, -0.068 + 0.214 * puff);
    const band = v > 0.799 || v < 0.201;
    const border = Math.abs(v - 0.76) < 0.011 || Math.abs(v - 0.24) < 0.011;
    const x = Math.abs(u - 0.5), y = Math.abs(Math.max(v, 1 - v) - 0.9) * 4;
    const star = Math.min(2.4 * x + y, x + 2.4 * y) < 0.32;
    dye.set(band ? (star ? brass : enamel) : border ? 0xd7772f : chalk);
    dye.multiplyScalar(0.82 + 0.18 * puff + 0.048 * Math.cos(u * 8 * Math.PI));
    colors.push(dye.r, dye.g, dye.b);
  }
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const sail = new T.InstancedMesh(geometry,
    new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), 4);
  for (let i = 0; i < 4; i++) sail.setMatrixAt(i, new T.Matrix4().makeRotationZ(i * quarter));
  sail.name = 'windmill-linen';
  sail.castShadow = sail.receiveShadow = true;
  return sail;
}

export function millWheel(rotor, blades) {
  rotor.name = 'windmill-wheel';
  rotor.add(stretchedLinen());
  for (let i = 0; i < 4; i++) {
    const a = i * quarter;
    const arm = (color, u, v, z, w, h, d, twist = 0) =>
      blades.add('box', color, u * Math.cos(a) - v * Math.sin(a),
        v * Math.cos(a) + u * Math.sin(a), z, w, h, d, 0, 0, a + twist);
    arm(oak, 0, 3.63, 0, 0.23, 7.56, 0.228);
    arm(tar, 0, 1.12, 0.04, 0.29, 0.39, 0.225);
    for (const v of [0.97, 1.27, 7.31]) arm(brass, 0, v, 0.054, 0.293, 0.073, 0.238);
    for (let j = 0; j <= 5; j++) {
      const v = 2.15 + j * 1.02;
      arm(oak, 0.751, v, 0, 1.596, 0.081, 0.153);
      arm(brass, 0, v, 0.132, 0.084, 0.084, 0.047, Math.PI / 4);
    }
    arm(oak, 1.446, 4.7, -0.048, 0.118, 5.205, 0.15);
    arm(oak, 0.704, 1.747, -0.095, 0.094, 1.53, 0.105, -1.04);
    arm(brass, 0, 0.33, 0.65, 0.118, 0.399, 0.068, 0);
    arm(chalk, 0, 0.268, 0.695, 0.127, 0.127, 0.055, Math.PI / 4);
  }
  for (const [color, z, diameter, depth] of [
    [oak, -0.47, 1.13, 1.81], [tar, 0.417, 1.44, 0.218],
    [brass, 0.531, 1.26, 0.075], [enamel, 0.572, 1.09, 0.088], [brass, 0.68, 0.334, 0.18],
  ]) blades.add('pole', color, 0, 0, z, diameter, depth, diameter, quarter);
  blades.finish();
}

// All parts use the village's existing instanced batches. Lantern panes share
// the emissive window material so the light follows dusk and dawn in both modes.
export function signalTower(part, h, glass) {
  const belt = (color, y, width, height) => part('pole', color, 0, y, 0, width, height, width);
  const red = 0xc14b31;
  belt(red, 8.06, 3.7, 1.86);
  for (const s of [-1, 1]) {
    belt(chalk, 8.06 + s * 0.97, 3.78, 0.139);
    belt(brass, 8.06 + s * 0.837, 3.735, 0.05);
    belt(tar, 8.06 + s * 1.092, 3.704, 0.104);
  }
  belt(tar, h - 0.184, 4.72, 0.31);
  belt(brass, h - 0.022, 4.74, 0.064);
  belt(enamel, h + 0.126, 3.097, 0.246);
  belt(0xffba50, h + 1.051, 2.624, 1.795);
  belt(enamel, h + 1.98, 3.127, 0.221);
  belt(brass, h + 2.113, 3.324, 0.089);
  belt(tar, h + 2.19, 3.587, 0.091);
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI / 5;
    const panel = (tint, r, y, w, height, depth, tilt = 0) =>
      part('box', tint, r * Math.sin(a), y, r * Math.cos(a), w, height, depth, 0, a, tilt);
    const mid = a + Math.PI / 10;
    part('box', glass, 1.26 * Math.sin(mid), h + 1.065, 1.26 * Math.cos(mid), 0.764, 1.741, 0.093, 0, mid);
    panel(tar, 1.356, h + 1.08, 0.102, 1.89, 0.152);
    panel(brass, 1.364, h + 1.767, 0.166, 0.144, 0.171);
    // Yaw the support around the tower after tilting it towards the deck.
    const brace = new T.Euler().setFromRotationMatrix(
      new T.Matrix4().makeRotationY(a).multiply(new T.Matrix4().makeRotationX(0.512)));
    part('box', oak, 1.817 * Math.sin(a), h - 0.816, 1.817 * Math.cos(a), 0.154, 1.411, 0.175,
      brace.x, brace.y, brace.z);
    panel(enamel, 1.857, 8.06, 0.763, 0.763, 0.092, Math.PI / 4);
    panel(brass, 1.917, 8.06, 0.523, 0.523, 0.076, Math.PI / 4);
    panel(chalk, 1.972, 8.06, 0.136, 0.749, 0.048);
    panel(chalk, 1.972, 8.06, 0.636, 0.136, 0.049);
  }
  // A brass pennant above the tiled cap.
  belt(tar, h + 4.04, 0.101, 2.47);
  belt(brass, h + 4.532, 0.239, 0.181);
  part('leaf', brass, 0, h + 5.326, 0, 0.224, 0.286, 0.224);
  for (const s of [-1, 1])
    part('box', s === 1 ? red : 0xe06138, 0.48, h + 4.922 + s * 0.082, 0,
      1.013, 0.237, 0.074, 0, 0, s * 0.161);
}

// A single translucent shell suggests light scattered by sea mist. Keep depth
// testing so the beam disappears behind the roof, trees and balcony posts.
export function beaconBeam(scene, x, y, z) {
  const strength = { value: 0 };
  const geometry = new T.CylinderGeometry(3.65, 0.58, 32, 24, 1, true);
  geometry.translate(0, 16.98, 0).rotateZ(-Math.PI / 2);
  const material = new T.ShaderMaterial({
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    uniforms: { strength },
    vertexShader: `
      varying float t;
      varying vec3 n, eye;
      void main(){
        vec4 view = modelViewMatrix * vec4(position,1.);
        eye = -view.xyz;
        n = normalMatrix * normal;
        t = uv.y;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      varying float t;
      varying vec3 n, eye;
      uniform float strength;
      void main(){
        float soft = max(0., dot(normalize(n),normalize(eye)));
        float alpha = strength * soft * soft * (1.-smoothstep(.0,1.,t)) / (1.+5.*t);
        gl_FragColor = vec4(1.,.77,.43,alpha);
      }`,
  });
  const shell = new T.Mesh(geometry, material);
  shell.name = 'lighthouse-beam';
  shell.position.set(x, y, z);
  scene.add(shell);
  return (time, brightness, cloud, camera) => {
    const distance = camera.position.distanceTo(shell.position);
    strength.value = brightness * (0.49 + 0.32 * cloud) * (1 - T.MathUtils.smoothstep(distance, 44, 109));
    shell.visible = strength.value > 0.005;
    // A regular sweep towards the sea. No real-time shadow light or extra pass.
    shell.rotation.y = -Math.PI / 2 + Math.sin(time * 0.43) * 1.26;
  };
}

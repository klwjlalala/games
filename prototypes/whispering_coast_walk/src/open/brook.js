import * as T from './vendor/three.module.min.js';
import { bridges, height, roadDistance } from './land.js';
import { across, deckY, mouth, spanAt, spring, streamWidth, streamX, waterY } from './watershed.js';
import { lantern } from './frontage.js';

// Use the road's own axes for the bearers, boards, pegs and railings. Each
// plank follows the tangent of the same arch the walker samples for footing.
export function footbridges(add) {
  const timber = 0x613826, iron = 0x37474a, brass = 0xde9f42;
  for (const b of bridges) {
    function part(shape, color, u, y, v, w, h, d, rx = 0, ry = 0, rz = 0) {
      add(shape, color, b.x + b.c * u - b.s * v, y, b.z + b.s * u + b.c * v, w, h, d, rx, ry - b.angle, rz);
    }
    function beam(u, end, y, v, w, h, color) {
      const dy = deckY(b, end) - deckY(b, u);
      part('box', color, (u + end) / 2, deckY(b, u) + dy / 2 + y, v, Math.hypot(end - u, dy) + 0.01,
        h, w, 0, 0, Math.atan2(dy, end - u));
    }
    const step = 2 * b.half / 28;
    for (let i = 0; i < 28; i++) {
      const u = step * (i + 0.5) - b.half, y = deckY(b, u);
      const tilt = Math.atan2(deckY(b, u + step / 2) - deckY(b, u - step / 2), step);
      const wood = [0xb67b48, 0x995a33, 0xb4713d, 0xa96b3a, 0xcb8e56][i % 5];
      part('board', wood, u, y - 0.073, 0, step - 0.012, 0.146, 2 * b.width + 0.044 * Math.cos(i), 0, 0, tilt);
      for (const side of [-1, 1])
        part('pole', iron, u, y, side * 1.19, 0.05, 0.015, 0.05);
    }
    for (const side of [-1, 1]) {
      const v = (b.width - 0.12) * side;
      for (let i = -3; i <= 3; i++) {
        const u = i * (b.half - 0.2) / 3, y = deckY(b, u);
        const end = Math.abs(i) === 3;
        const bottom = end || Math.abs(i) === 2 ? y - 1.57 : y - 0.33;
        part('box', timber, u, (y + 1 + bottom) / 2, v, 0.18, y + 1 - bottom, 0.18);
        part('box', 0x285452, u, y + 0.99, v, 0.242, 0.089, 0.242);
        part('box', brass, u, y + 0.924, v, 0.196, 0.054, 0.196);
        if (end) lantern(part, u, y + 1.25, v, 0.83);
        if (i === 3) break;
        const next = (i + 1) * (b.half - 0.2) / 3;
        beam(u, next, -0.27, side * 1.21, 0.24, 0.29, timber);
        beam(u, next, 0.84, v, 0.137, 0.11, 0x985632);
        beam(u, next, 0.39, v, 0.089, 0.074, timber);
        part('box', iron, u, y + 0.14, v, 0.19, 0.094, 0.19);
      }
    }
  }
}

// Board-local grain follows both bridge directions. Taper the grain around
// knots and darken the edges to keep the joins legible without shadow maps.
export function boardMaterial() {
  const mat = new T.MeshLambertMaterial();
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = 'varying vec3 board;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nboard=vec3(position.xz,instanceMatrix[3].x*13.7);',
    );
    shader.fragmentShader = 'varying vec3 board;\n' + shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      float fibre=board.x+.033*sin(board.y*12.+board.z);
      vec2 knot=vec2(fibre-.19*sin(board.z),6.*(board.y-.31*cos(board.z)));
      float ring=length(knot);
      float phase=36.*fibre+board.z+sin(board.y*8.)+3.2*exp(-ring*ring*6.);
      float grain=.07*sin(phase)+.047*sin(phase*2.83)+.035*sin(phase*5.12+board.z);
      float seam=smoothstep(.423,.5,abs(board.x));
      float growth=(1.-smoothstep(.04,.29,ring))*(.24+.18*cos(ring*80.));
      diffuseColor.rgb*=1.+grain-.37*seam-growth;`,
    );
  };
  return mat;
}

// Cross sections follow the channel, so water flows around each bend.
// The rows extend into the banks and the final rows submerge in the ocean.
export function streamMesh(ocean, lite) {
  const pos = [], uv = [], flow = [], index = [];
  const segments = lite ? 295 : 472, slices = lite ? 10 : 16;
  let length = 0;
  const last = new T.Vector3();
  for (let i = 0; i <= segments; i++) {
    const z = spring + (mouth - spring) * i / segments;
    const x = streamX(z), y = waterY(z), w = streamWidth(z);
    const centre = new T.Vector3(x, y, z);
    if (i) length += centre.distanceTo(last);
    last.copy(centre);
    const slope = (waterY(z - 0.12) - waterY(z + 0.12)) / 0.24;
    const drop = T.MathUtils.clamp((waterY(-13.4) - y) / (waterY(-13.4) - waterY(-10.6)), 0, 1);
    const plunge = Math.exp(-(((z + 10.2) / 1.04) ** 2));
    for (let j = 0; j <= slices; j++) {
      const u = (j * 2 / slices - 1) * 1.23;
      const px = x + u * w;
      const b = spanAt(bridges, px, z, 1);
      const shade = b ? T.MathUtils.smoothstep(b.width + 0.79 - Math.abs(across(b, px, z)), 0, 1.36) : 0;
      // The lip breaks into uneven tongues over the rock shelf, flattening
      // again in the plunge pool. Keep the outer edge buried in the bank.
      const sheet = Math.max(0, 1 - u * u) * 4 * drop * (1 - drop);
      const crest = 0.26 + 0.16 * Math.sin(7 * u + 0.47 * z) + 0.09 * Math.cos(15 * u);
      pos.push(px, y + sheet * crest, z);
      uv.push(u, length);
      flow.push(slope, plunge, shade);
      if (i && j) {
        const k = i * (slices + 1) + j;
        index.push(k - slices - 2, k - 1, k, k - slices - 2, k, k - slices - 1);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setAttribute('flow', new T.Float32BufferAttribute(flow, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  const mat = new T.ShaderMaterial({
    fog: true,
    uniforms: {
      ...T.UniformsUtils.clone(T.UniformsLib.fog),
      tick: ocean.tick, sunDir: ocean.sunDir, reflection: ocean.reflection, light: ocean.light,
    },
    vertexShader: `
      attribute vec3 flow;
      varying vec3 world, face, current;
      varying vec2 river;
      void main(){
        world=position; face=normal; current=flow; river=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform float tick,light,fogDensity;
      uniform vec3 sunDir,reflection;
      varying vec3 world, face, current;
      varying vec2 river;
      float hash(vec2 p){
        vec3 a=fract(vec3(p.xyx)*.1031);
        a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      float noise(vec2 p){
        vec2 q=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(q),hash(q+vec2(1.,0.)),f.x),mix(hash(q+vec2(0.,1.)),hash(q+1.),f.x),f.y);
      }
      void main(){
        float edge=abs(river.x), fall=smoothstep(.27,1.4,current.x);
        vec2 st=vec2(river.x*4.,river.y);
        float bob=noise(st*vec2(1.32,2.8)-vec2(0.,tick*2.2));
        float lines=noise(st*vec2(6.,.81)-vec2(0.,tick*2.7)+bob*.56);
        float ripple=noise(st*vec2(3.6,9.7)-vec2(0.,tick*6.4)+bob);
        vec3 eye=normalize(cameraPosition-world);
        vec3 n=normalize(face+vec3((ripple-.5)*.31,0.,(bob-.5)*.45));
        float fresnel=pow(1.-clamp(dot(n,eye),0.,1.),3.);
        float sun=pow(max(0.,dot(reflect(-sunDir,n),eye)),64.);
        vec3 deep=vec3(.019,.21,.235), shallow=vec3(.18,.50,.37);
        vec3 water=mix(deep,shallow,smoothstep(.13,1.,edge+.21*bob));
        water=mix(water,vec3(.29,.71,.54),smoothstep(36.,41.,world.z));
        water*=.76+.39*bob+.25*ripple;
        water=mix(water*light,reflection,.12+.43*fresnel);
        float riffle=smoothstep(.16,.34,current.x);
        float streak=noise(vec2(st.x*1.8,st.y*.22-tick*.58));
        float froth=fall*(.12+.71*lines+.35*streak)+current.y*(.37+ripple*.79);
        froth+=smoothstep(.76,1.02,edge)*smoothstep(.39,.77,ripple)*.73;
        froth+=smoothstep(.59,.82,bob*.4+lines*.6)*(.18+.72*riffle);
        water=mix(water,vec3(.84,.99,1.)*light,clamp(froth,0.,1.));
        water+=reflection*(sun*.72+smoothstep(.79,.94,ripple)*.48);
        water*=1.-current.z*.53;
        float haze=1.-exp(-fogDensity*fogDensity*dot(cameraPosition-world,cameraPosition-world));
        gl_FragColor=vec4(mix(water,reflection,haze),1.);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new T.Mesh(g, mat);
  mesh.name = 'woodland-brook';
  return mesh;
}

// Start each drop at the plunge pool and let gravity bring it back down.
// Stagger birth times on the GPU to avoid rebuilding particles every frame.
export function spray(ocean, lite) {
  const g = new T.BufferGeometry();
  const origin = [], velocity = [];
  for (let i = 0; i < (lite ? 90 : 190); i++) {
    const a = 2.4 * i, z = -10.29 + 0.19 * Math.cos(i * 17.39);
    origin.push(streamX(z) + 1.41 * Math.sin(i * 1.43), waterY(z), z);
    velocity.push(0.94 * Math.sin(a), 2.51 + 1.68 * Math.cos(a * 1.62), 1.39 + Math.cos(a));
  }
  g.setAttribute('position', new T.Float32BufferAttribute(origin, 3));
  g.setAttribute('velocity', new T.Float32BufferAttribute(velocity, 3));
  g.computeBoundingSphere();
  g.boundingSphere.radius += 2.4;
  const material = new T.ShaderMaterial({
    uniforms: { tick: ocean.tick, light: ocean.light },
    transparent: true, depthWrite: false,
    vertexShader: `
      attribute vec3 velocity;
      uniform float tick;
      varying float fade;
      void main(){
        float life=2.*velocity.y/9.81;
        float age=mod(tick+position.x*6.7,life);
        vec3 p=position+velocity*age;
        p.y-=4.905*age*age;
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(36./max(1.,-mv.z),1.,9.);
        fade=sin(3.14159*age/life)*(1.-smoothstep(15.,33.,-mv.z));
      }`,
    fragmentShader: `
      uniform float light;
      varying float fade;
      void main(){
        float drop=1.-smoothstep(.12,.5,length(gl_PointCoord-.5));
        gl_FragColor=vec4(vec3(.85,.97,1.)*light,drop*fade*.78);
        #include <colorspace_fragment>
      }`,
  });
  return new T.Points(g, material);
}

// Broken ledges flank the fall and step down into a gravel fan. Large rocks
// are solid. The smaller stones and bank plants never obstruct a ford.
export function ravine(solid, field, coast, trees, world) {
  function rock(id, x, z, sx, sy, sz, angle, solidRock = false) {
    const y = height(x, z) - sy * (solidRock ? 0.41 : 0.24);
    if (coast) coast.rock(id, x, y, z, angle, sx, sy, sz, solidRock);
    else field('stone', id === 'slab' ? 0x968b7a : 0x776f64,
      x, y + 0.39 * sy, z, (id === 'slab' ? 2.27 : 1.46) * sx, sy, sz * 1.6, 0, angle);
    if (solidRock) world.block(x, z, sx * (id === 'slab' ? 1.82 : 1.05), sz * 1.11, sy * 0.61);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const z = -12.74 + i * 0.74;
      const x = streamX(z) + side * (streamWidth(z) + 0.83 + 0.37 * Math.sin(7.8 * i + side));
      const lift = (2.71 - i * 0.34) * (1 + 0.26 * Math.cos(i * 7.21 + 2 * side));
      rock('granite', x, z, 1.8, lift, 1.67, side * (0.3 + 0.7 * i), true);
      rock('slab', x + side * 1.12, z + 0.32, 1.42, 2.45 - i * 0.31, 1.52, side * 0.47, true);
    }
    for (let i = 0; i < 86; i++) {
      const z = -9.8 + i * 0.556 + 0.22 * Math.sin(i * 15.7);
      const x = streamX(z) + side * (streamWidth(z) + 0.26 * Math.sin(i * 3.76 + side));
      if (spanAt(bridges, x, z, 0.9) || roadDistance(x, z) < 2.52) continue;
      const size = 0.12 + 0.48 * (0.5 + 0.5 * Math.sin(11.37 * i + side)) ** 3;
      rock(i % 2 ? 'slab' : 'granite', x, z, size, 0.73 * size, size, i * 2.3);
      for (let j = 0; j < 3; j++) {
        const u = x + 0.52 * Math.cos(i + j * 2.4), v = z + 0.4 * Math.sin(i + j * 2.4);
        const r = 0.06 + 0.09 * (1 + Math.cos(i * 7 + j));
        field('stone', j === 0 ? 0xbeb299 : 0x82796e, u, height(u, v), v, r * 1.4, r, r, 0.16, i);
      }
      if (trees && z < 26 && Math.sin(i * 1.81 + side) > -0.1) {
        const u = x + side * (0.58 + size);
        trees.bush(u, height(u, z), z, 0.54 + size, true);
      }
    }
  }
  // A short spur breaks the symmetry at the lip. A partly submerged slab
  // interrupts the outer edge of the falling sheet.
  rock('slab', -38.9, -11.13, 1.71, 2.71, 1.44, 0.42, true);
  rock('granite', -39.1, -9.62, 2.23, 2.27, 1.8, 1.92, true);
  rock('slab', -32.2, -12.64, 0.65, 0.86, 0.77, 0.32);
  rock('granite', -35.04, -10.48, 0.81, 0.78, 0.92, 1.24);
  // Horizontal bedding across the exposed sections of the western ridge.
  for (let i = 0; i < 21; i++) {
    const x = -84 + 2.06 * i;
    const z = -13.5 + 2.2 * Math.sin(x * 0.27) - 1.5 * Math.cos(x * 0.11);
    if (roadDistance(x, z) < 4 || !world.free(x, z, 1.46)) continue;
    const s = 1.42 + 0.43 * Math.cos(i * 7.37);
    rock('slab', x, z, s, s * 1.56, s * 1.42, Math.sin(i * 2.45) * 0.52, true);
    rock('granite', x - 0.54, z + 0.69, 1.23, 1.59, 0.96, i);
  }
  if (trees) {
    for (const [x, z, h] of [[-40, -9, 8], [-38, -15, 6], [-29, -13, 9],
      [-27, -11, 6], [-39, -2, 5], [-25, 13, 7], [-40, 18, 5], [-42, 29, 6]]) {
      if (roadDistance(x, z) < 3.4 || !world.free(x, z, 1.85)) continue;
      trees.plant(x, height(x, z), z, h, true);
      world.block(x, z, 0.72, 0.72, h);
    }
  }
  footbridges(solid);
}

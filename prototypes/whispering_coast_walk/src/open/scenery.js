import { fleet, wharf, berth } from './harbor-craft.js';
import { lampPane, lantern } from './frontage.js';
import { millWheel, signalTower } from './landmarks.js';
import { gulls } from './gulls.js';
import * as T from './vendor/three.module.min.js';
import {
  buildings,
  arches,
  baseHeight,
  bridges,
  height,
  shore,
  roads,
  roadDistance,
  resources,
  clamp,
  centers,
  distance,
} from './land.js';

import { shoreline, horizon } from './nature.js';
import { boardMaterial, ravine, spray, streamMesh } from './brook.js';
import { bankDistance, spanAt } from './watershed.js';
import { grove } from './grove.js';
import { meadow, groundMaterial, wheatStalk, wheatMaterial } from './meadow.js';
import { BUILDINGS } from '../world/definitions/buildings.js';
import { villageBatch } from './library.js';
import { modular } from './town.js';
import { street, streetIds } from './street.js';
import { daylight } from './daylight.js';

const TAU = Math.PI * 2;
const shapes = {
  wheat: wheatStalk(),
  lightWheat: wheatStalk(true),
  box: new T.BoxGeometry(),
  leaf: new T.DodecahedronGeometry(0.5, 0),
  stone: new T.IcosahedronGeometry(0.5, 0),
  pole: new T.CylinderGeometry(0.5, 0.5, 1, 10),
  cone: new T.ConeGeometry(0.5, 1, 10),
  tower: new T.CylinderGeometry(0.37, 0.5, 1, 16),
};

// Batch static meshes by primitive, including the individual flowers and tiles.
export function kit(parent, casts = true, windows = null, wind = null, stonework = null) {
  const batches = {},
    obj = new T.Object3D();
  function add(shape, c, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    obj.position.set(x, y, z);
    obj.rotation.set(rx, ry, rz);
    obj.scale.set(w, h, d);
    obj.updateMatrix();
    const batch = windows && (c === glass || c === lampPane) && shape === 'box' ? 'glass' : shape;
    (batches[batch] ??= []).push([obj.matrix.clone(), c]);
  }
  function finish() {
    const mat = new T.MeshLambertMaterial({ flatShading: true });
    for (const [shape, instances] of Object.entries(batches)) {
      let surface = mat;
      if (shape === 'masonry') surface = stonework;
      if (shape === 'glass') surface = windows;
      if (shape === 'board') surface = boardMaterial();
      if (shape === 'wheat' || shape === 'lightWheat') surface = wheatMaterial(wind);
      if (wind && shape === 'leaf') {
        surface = mat.clone();
        surface.onBeforeCompile = (shader) => {
          Object.assign(shader.uniforms, wind);
          shader.vertexShader =
            'uniform float elapsed,breeze;\n' +
            shader.vertexShader.replace(
              '#include <begin_vertex>',
              `
              vec3 transformed=position;
              vec3 origin=instanceMatrix[3].xyz;
              float gust=sin(origin.x*.63+origin.z*.37-elapsed*2.);
              transformed.x+=(position.y+.52)*breeze*(gust+.6)*.033;
          `,
            );
        };
        surface.customProgramCacheKey = () => shape;
      }
      const mesh = new T.InstancedMesh(
        shape === 'glass' || shape === 'masonry' || shape === 'board' ? shapes.box : shapes[shape],
        surface,
        instances.length,
      );
      instances.forEach(([m, c], i) => {
        mesh.setMatrixAt(i, m);
        mesh.setColorAt(i, new T.Color(c));
      });
      mesh.castShadow = casts;
      mesh.receiveShadow = true;
      parent.add(mesh);
    }
  }
  return { add, finish };
}

// Retain the old sampling grid outside the valley. Subdivide only the rows and
// columns needed for a continuous streambed, including on mobile.
export function terrainGrid(lite) {
  function axis(start, length, count, lo, hi, spacing) {
    const samples = [], step = length / count;
    for (let i = 0; i < count; i++) {
      const p = start + i * step;
      const n = p + step > lo && p < hi ? Math.ceil(step / spacing) : 1;
      for (let j = 0; j < n; j++) samples.push(p + step * j / n);
    }
    samples.push(start + length);
    return samples;
  }
  const xs = axis(-130, 260, lite ? 235 : 420, -42, -24, lite ? 0.4 : 0.31);
  const zs = axis(-98, 180, lite ? 163 : 294, -17, -8, 0.24);
  const geo = new T.PlaneGeometry(1, 1, xs.length - 1, zs.length - 1);
  const pos = geo.attributes.position;
  let i = 0;
  for (const z of zs) for (const x of xs) pos.setXYZ(i++, x, height(x, z), z);
  geo.computeVertexNormals();
  return geo;
}

function paintLand(scene, random, lite, shade, pavingMap, nature, wash) {
  const geo = terrainGrid(lite);
  const pos = geo.attributes.position,
    colors = [];
  const grass = new T.Color(0x65a447),
    gold = new T.Color(0xb2c75c),
    gravel = new T.Color(0x907b55),
    stone = new T.Color(0x897d6e),
    sand = new T.Color(0xffd997);
  const path = new T.Color(0xe3b686),
    paving = new T.Color(0xd9ba92);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i),
      y = pos.getY(i);
    const patch = 0.5 + 0.21 * Math.sin(x * 0.45 + z * 0.3) + 0.2 * Math.sin(x * 0.18 - z * 0.26) + 0.1 * random();
    const c = grass.clone().lerp(gold, patch);
    c.lerp(sand, clamp((1.95 - y) * 1.5 + patch - 0.45, 0, 1));
    const road = roadDistance(x, z);
    c.lerp(path, clamp((1.95 - road) * 1.9 + random() * 0.5, 0, 1));
    const bank = bankDistance(x, z);
    if (bank < 1.15) c.lerp(gravel, clamp(1.12 - bank + 0.48 * (patch - 0.5), 0, 1));
    const slope = 1 - geo.attributes.normal.getY(i);
    if (slope > 0.13) c.lerp(stone, clamp((slope - 0.13) * 3.7 + 0.35 * (patch - 0.5), 0, 1));
    for (const [id, p] of Object.entries(centers)) {
      const r = id === 'town' ? 9 : id === 'coast' ? 2 : 6;
      c.lerp(id === 'town' ? paving : path, clamp(r - distance({ x, z }, p) + random() * 0.7, 0, 1));
    }
    for (const [, bx, bz, w, d] of buildings) {
      const gap = Math.max(Math.abs(x - bx) - w / 2, Math.abs(z - bz) - d / 2);
      c.lerp(paving, clamp((1.9 - gap) * 1.3, 0, 1));
    }
    if (lite) {
      const shadows = shade.get(Math.floor(x / 10) + ',' + Math.floor(z / 10)) || [];
      let ambient = 1;
      for (const [u, v, r] of shadows) {
        const t = ((x - u) ** 2 + (z - v) ** 2) / (r * r);
        ambient = Math.min(ambient, 0.64 + 0.36 * clamp((t - 0.6) * 2.5, 0, 1));
      }
      c.multiplyScalar(ambient);
    }
    colors.push(...c.multiplyScalar(0.91 + 0.13 * random()).toArray());
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  const land = new T.Mesh(geo, groundMaterial(pavingMap, nature, wash));
  land.receiveShadow = true;
  scene.add(land);
}

function sea(scene, wash) {
  const uniforms = {
    wash: { value: wash },
    vessel: { value: new T.Vector4(berth.x, berth.z, Math.cos(berth.yaw), Math.sin(berth.yaw)) },
    tick: { value: 0 },
    swell: { value: 1 },
    light: { value: 1 },
    reflection: { value: new T.Color() },
    sunDir: { value: new T.Vector3() },
  };
  const mat = new T.ShaderMaterial({
    uniforms,
    defines: wash ? { TIDE: 1 } : {},
    vertexShader: `
      varying vec3 p;
      uniform float tick, swell;
      void main() {
        p=position;
        p.y=swell*(.063*sin(.46*p.x+p.z*.76+tick*1.45)+.039*sin(.72*p.x-p.z*.52-tick*1.15));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      varying vec3 p;
      uniform float tick,light,swell;
      uniform sampler2D wash;
      uniform vec3 reflection,sunDir;
      uniform vec4 vessel;
      float hash(vec2 p){
        vec3 a=fract(vec3(p.xyx)*.1031);
        a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      float noise(vec2 p){
        vec2 q=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(q),hash(q+vec2(1,0)),f.x),mix(hash(q+vec2(0,1)),hash(q+1.),f.x),f.y);
      }
      void main(){
        float d=p.z-34.+.16*p.x-2.3*sin(p.x*.13)-1.2*sin(p.x*.27);
        vec3 eye=normalize(cameraPosition-p);
        float farFade=smoothstep(16.,65.,distance(p,cameraPosition));
        vec2 flow=vec2(tick*.25,tick*.57);
        vec2 uv=p.xz*vec2(.77,1.19);
        float wide=noise(uv*.38+flow*.36);
        float crest=noise(uv*vec2(1.,2.24)+flow+wide);
        float chop=noise(uv*vec2(3.4,6.7)-flow*1.2+crest);
        float ripple=mix(crest,chop,.41);
        float phase=d+swell*(wide*1.47+crest*.44+.51*sin(tick*1.27+p.x*.55))-1.31;
        vec3 c=mix(vec3(.29,.71,.54),vec3(.024,.39,.44),smoothstep(.1,6.,phase));
        c=mix(c,vec3(.015,.15,.33),smoothstep(3.,26.,d+wide*5.));
        // Broad caustic bands break up the shallow lagoon. Fade out subpixel detail at sea.
        float lines=abs(ripple-.5);
        c+=vec3(.19,.29,.18)*(1.-smoothstep(.01,.061,lines))*(1.-smoothstep(2.,8.,d));
        c+=vec3(.06,.18,.17)*(ripple-.42)*(1.-farFade);
        float edge=abs(phase-.54+(chop-.5)*.26);
        float foam=(1.-smoothstep(.13,.46,edge))*smoothstep(.16,.56,chop+crest*.41);
        float breaker=abs(phase-2.9-.68*sin(tick*1.43+wide*3.));
        foam+=smoothstep(.35,.76,ripple)*(1.-smoothstep(.0,.37,breaker));
        foam+=smoothstep(.66,.91,chop)*(1.-smoothstep(.2,1.25,edge));
        #ifdef TIDE
          float shell=texture2D(wash,(p.xz+vec2(100.,-10.))/vec2(200.,50.)).r*(1.-smoothstep(51.,59.,p.z));
          float tide=shell+.19*(crest-.5)+.18*(chop-.5)+.079*sin(tick*2.9+p.x*1.63+p.z);
          c*=1.-.57*shell;
          // Ripple-scale reflections break up the flat stretch between shore and islands.
          float rippleDetail=noise(p.xz*vec2(1.9,9.8)+flow*1.56+wide*2.);
          c*=.83+.37*rippleDetail;
          c+=vec3(.13,.22,.19)*smoothstep(.58,.84,rippleDetail+.21*(crest-.45));
          foam*=.43+.69*rippleDetail;
          foam+=.74*smoothstep(.24,.69,tide)*smoothstep(.34,.77,chop+.23*crest);
          foam+=.62*(1.-smoothstep(.018,.102,abs(tide-.35)))*smoothstep(.11,.38,shell);
        #endif
        // Wavelets skirt the piles and both moored hulls. Keep the open
        // sea cheap, with no offscreen camera or extra reflection pass.
        float canvas=0., pierLight=0.;
        if(abs(p.x-52.)<14. && abs(p.z-34.)<14.){
          vec2 jetty=abs(p.xz-vec2(52.,28.78));
          float under=max(jetty.x-2.12,jetty.y-10.16);
          float pile=length(vec2(jetty.x-1.98,mod(jetty.y+1.225,2.45)-1.225));
          float apron=1.-smoothstep(9.89,10.8,jetty.y);
          c*=1.-.57*(1.-smoothstep(-.5,.84,under+.42*(crest-.5)));
          foam+=apron*(1.-smoothstep(.035,.157,abs(pile-.273-.109*crest)))*(.25+.51*chop);
          vec2 delta=p.xz-vessel.xy;
          mat2 axis=mat2(vessel.z,vessel.w,-vessel.w,vessel.z);
          vec2 q=axis*delta;
          vec2 dory=mat2(.25,.968,-.968,.25)*(p.xz-vec2(48.16,33.267));
          float hull=min(length(q/vec2(3.19,.916)),length(dory/vec2(2.354,.676)));
          float wake=hull+.079*(crest+chop-1.);
          c*=.41+.59*smoothstep(.91,1.76,wake);
          foam+=smoothstep(.21,.86,chop)*(1.-smoothstep(.04,.164,abs(wake-1.048)));
          // Intersect the reflected view ray with the plane of the sails.
          // A broken reflection survives near the boat, fading at grazing angles.
          vec2 view=axis*eye.xz;
          if(q.y*view.y>0. && abs(view.y)>.065){
            float t=q.y/view.y;
            vec2 image=vec2(q.x-t*view.x,t*abs(eye.y));
            image+=vec2(.61*(chop-.5),.57*(crest-.5))*(1.+t*.18);
            float span=image.x>0.?3.5:2.96;
            float top=image.x>0.?5.92:6.37;
            float wing=abs(image.x)/span+max(0.,image.y-1.5)/(top-1.5);
            canvas=(1.-smoothstep(.94,1.08,wing))*smoothstep(1.2,1.7,image.y);
            canvas*=.48*(1.-smoothstep(5.,13.,t))*smoothstep(.16,.82,chop);
          }
          vec2 post=vec2(jetty.x-1.98,jetty.y-9.8);
          pierLight=(1.-smoothstep(.0,.61,abs(post.x+.21*(chop-.5))))*
            (1.-smoothstep(.0,2.63,abs(post.y)))*smoothstep(.38,.83,ripple);
        }
        float fresnel=pow(max(0.,1.-abs(eye.y)),4.);
        float path=pow(max(0.,dot(normalize(-eye.xz),normalize(sunDir.xz))),19.);
        float spark=smoothstep(.76,.88,ripple+.13*path);
        c=mix(c*light,reflection,clamp(.46*fresnel+smoothstep(50.,172.,length(cameraPosition-p)),0.,1.));
        c=mix(c,vec3(.9,1.,.98)*light,clamp(foam,0.,1.));
        c+=reflection*(spark*(.63+path)*(.98-.79*farFade)+path*(.1+.5*crest)*fresnel);
        c=mix(c,light*vec3(.96,.82,.52),canvas);
        c+=vec3(1.,.51,.14)*pierLight*(1.-smoothstep(.15,.7,light));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
  scene.add(new T.Mesh(new T.PlaneGeometry(470, 380, 215, 170).rotateX(-Math.PI / 2), mat));
  return uniforms;
}

const wood = 0x78432c,
  dark = 0x483133,
  trim = 0xffe6ad,
  glass = 0x376275,
  ivory = 0xffedc7;
// Localised shop signs use the same names as the journal, including on a static server.
function shopFront(scene, add, id, x, y, z, w, detailed = false) {
  const name = BUILDINGS[id]?.name;
  if (!name) return;
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  const color =
    {
      seabreeze_inn: '#8f3326',
      blacksmith_shop: '#443633',
      fish_market: '#185f6d',
      herb_greenhouse: '#356947',
      windmill_mill: '#935624',
    }[id] || '#445666';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 640, 160);
  const patina = ctx.createLinearGradient(0, 0, 0, 160);
  patina.addColorStop(0, '#ffffff24');
  patina.addColorStop(0.49, '#00000000');
  patina.addColorStop(1, '#1c090a75');
  ctx.fillStyle = patina;
  ctx.fillRect(0, 0, 640, 160);
  ctx.strokeStyle = '#f3c978';
  ctx.lineWidth = 5;
  ctx.strokeRect(9, 9, 622, 142);
  ctx.lineWidth = 2;
  ctx.strokeRect(17, 17, 606, 126);
  ctx.fillStyle = '#fac05c';
  for (const u of [49, 591]) {
    ctx.beginPath();
    for (let j = 0; j < 8; j++) {
      const a = j * Math.PI / 4, r = j % 2 ? 9 : 23;
      ctx.lineTo(u + r * Math.cos(a), 80 + 1.46 * r * Math.sin(a));
    }
    ctx.fill();
  }
  ctx.fillStyle = '#fff2c3';
  ctx.shadowColor = '#231915';
  ctx.shadowOffsetY = 4;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 84px "Noto Serif CJK SC",serif';
  ctx.fillText(name, 320, 80, 477);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const sign = new T.Mesh(new T.PlaneGeometry(2.75, 0.69), new T.MeshBasicMaterial({ map }));
  const mill = id === 'windmill_mill',
    kiosk = id === 'horn_shop';
  const level =
    detailed && id === 'fish_market'
      ? 2.75
      : detailed
        ? id === 'seabreeze_inn'
          ? 2.82
          : 2.97
        : kiosk
          ? 2.53
          : mill
            ? 3.29
            : 3.12;
  const face =
    z +
    (detailed && id === 'fish_market'
      ? 1.68
      : detailed && id === 'seabreeze_inn'
        ? 1.37
        : kiosk
          ? 0.2
          : mill
            ? 0.29
            : 0.58);
  sign.position.set(x, y + level, face + 0.073);
  scene.add(sign);
  add('box', dark, x, y + level, face, 2.86, 0.798, 0.138);
  for (const s of [-1, 1]) {
    add('box', wood, x, y + level + s * 0.383, face, 2.994, 0.087, 0.215);
    add('box', 0xd39748, x + s * 1.416, y + level, face, 0.081, 0.842, 0.212);
    for (const t of [-1, 1])
      add('stone', 0xffcf63, x + s * 1.411, y + level + t * 0.364, face + 0.113, 0.114, 0.112, 0.082);
  }
  if (kiosk || mill) return;
  for (const side of [-1, 1]) {
    add('box', wood, x + side * 1.25, y + level, z + 0.255, 0.12, 0.16, 0.65);
    add('box', dark, x + side * 1.26, y + 2.51, z + 0.255, 0.071, 0.074, 0.588);
    lantern(add, x + side * 1.26, y + 2.104, z + 0.49, 0.921);
  }
  const trimColor = new T.Color(color).getHex();
  if (detailed) return;
  const width = id === 'fish_market' ? w + 0.25 : 3.96;
  for (let i = 0; i < 13; i++) {
    const dx = ((i - 6) * width) / 13;
    const tone = i % 2 ? ivory : trimColor;
    add('box', tone, x + dx, y + 3.98, z + 0.84, width / 13 + 0.007, 0.115, 1.88, 0.298);
    add('box', tone, x + dx, y + 3.625, z + 1.74, width / 13 + 0.006, 0.201, 0.085);
  }
  if (id === 'seabreeze_inn') {
    add('box', wood, x, y + 4.19, z + 0.59, w - 0.2, 0.18, 1.52);
    for (let j = -11; j <= 11; j++) add('box', wood, x + j * 0.416, y + 4.62, z + 1.28, 0.086, 0.853, 0.1);
    add('box', wood, x, y + 5.05, z + 1.28, w - 0.32, 0.144, 0.15);
  }
  if (id === 'herb_greenhouse') {
    for (let j = -4; j <= 4; j++) add('box', 0x356647, x + j * 0.976, y + 2.2, z + 0.052, 0.076, 4.32, 0.1);
  }
}
function village(scene, add, random, library) {
  const rotor = new T.Group();
  scene.add(rotor);
  for (const [id, x, z, w, d, roof] of buildings) {
    const y = height(x, z);
    if (library && (streetIds.has(id) || modular.has(id))) continue;
    shopFront(scene, add, id, x, y, z + d / 2, w);
    const part = (shape, c, dx, dy, dz, ...args) => add(shape, c, x + dx, y + dy, z + dz, ...args);
    const box = (...a) => part('box', ...a);
    const pole = (...a) => part('pole', ...a);
    if (id === 'windmill_mill' || id === 'beacon') {
      const mill = id === 'windmill_mill',
        h = mill ? 11 : 13;
      if (!library) part('tower', ivory, 0, h / 2 - 1, 0, w, h + 2, w);
      if (!library) pole(0xc5a384, 0, 0.35, 0, w + 0.24, 1.25, w + 0.24);
      pole(wood, 0, h - 0.3, 0, w * 0.87, 0.42, w * 0.87);
      if (!mill) {
        signalTower(part, h, glass);
      } else {
        rotor.position.set(x, y + h - 1, z + 3.69);
        millWheel(rotor, kit(rotor));
      }
      if (library) continue;
      part('cone', 0xb4452b, 0, h + (mill ? 1.52 : 2.9), 0, w * 1.07, mill ? 3.7 : 2, w * 1.07);
      box(wood, 0, 1.45, d / 2, 1.45, 2.9, 0.25);
      for (const dy of [4.5, 7.8]) box(glass, 0, dy, d * 0.46, 0.7, 1.12, 0.3);
      continue;
    }
    if (id === 'well' || id === 'horn_shop') {
      const well = id === 'well';
      if (well) {
        pole(0xd7bb98, 0, 0.32, 0, 2.4, 1.3, 2.4);
        pole(glass, 0, 1, 0, 1.88, 0.04, 1.88);
      } else {
        box(wood, 0, 0.4, 0, w, 1.45, d);
        for (let i = 0; i < 15; i++)
          part('leaf', [0xd54429, 0xf19621, 0x9fb845][i % 3], -2.1 + i * 0.3, 1.24, 1, 0.35, 0.38, 0.36);
      }
      for (const s of [-1, 1]) box(wood, s * (w / 2 - 0.17), 1.55, 0, 0.18, 3.6, 0.2);
      for (let j = 0; j < 10; j++)
        box(
          well ? 0x9e492e : j % 2 ? ivory : 0xf46b38,
          (j - 4.5) * w * 0.12,
          3.25,
          0,
          w * 0.122,
          0.22,
          d * 1.17,
          0.22,
        );
      continue;
    }
    const greenhouse = id === 'herb_greenhouse';
    const h = id === 'seabreeze_inn' ? 6.2 : 4.35,
      frame = greenhouse ? 0x275d56 : wood;
    box(greenhouse ? 0x79c9be : ivory, 0, h / 2 - 1, 0, w, h + 2, d);
    box(0xbf9872, 0, 0.05, 0, w + 0.17, 1.25, d + 0.17);
    for (const s of [-1, 1]) {
      const cover = greenhouse ? 0x63ab9d : roof;
      box(cover, 0, h + 0.76, s * (d / 4 + 0.2), w + 0.94, 0.32, d * 0.62 + 0.55, s * 0.52);
      for (let j = 1; j < 6; j++)
        box(greenhouse ? frame : 0x983f2a, 0, h + 1.72 - j * 0.34, s * j * 0.59, w + 1, 0.095, 0.17, s * 0.5);
      box(frame, 0, h - 0.33, s * (d / 2 + 0.04), w + 0.3, 0.27, 0.24);
      for (const side of [-1, 1]) {
        box(frame, s * (w / 2 - 0.06), h / 2, (side * d) / 2, 0.25, h, 0.26);
        const px = s * w * 0.31,
          pz = side * (d / 2 + 0.085);
        for (let windowY = 2.05; windowY < h - 0.5; windowY += 2.3) {
          box(frame, px, windowY, pz, 1.38, 1.61, 0.2);
          box(glass, px, windowY, pz + side * 0.11, 1.12, 1.36, 0.1);
          box(trim, px, windowY, pz + side * 0.18, 0.08, 1.35, 0.06);
          box(trim, px, windowY, pz + side * 0.18, 1.1, 0.08, 0.06);
          box(0x376e62, px, windowY - 0.88, pz, 1.55, 0.27, 0.57);
          for (let j = -2; j <= 2; j++)
            part(
              'leaf',
              j % 2 ? 0xee6b4e : 0x67983e,
              px + j * 0.25,
              windowY - 0.64,
              pz + side * 0.24,
              0.37,
              0.4,
              0.4,
            );
        }
      }
      for (let j = 0; j < 10; j++) box(ivory, s * (w / 2 - 0.06), h + j * 0.155, 0, 0.15, 0.23, d * (1 - j / 10));
      box(frame, s * w * 0.5, 1.98, 0, 0.24, 1.6, 1.53);
      box(glass, s * (w * 0.5 + 0.13), 1.98, 0, 0.05, 1.3, 1.27);
      box(trim, s * (w * 0.5 + 0.18), 1.98, 0, 0.09, 1.31, 0.082);
      box(trim, s * (w * 0.5 + 0.18), 2.19, 0, 0.09, 0.082, 1.3);
      for (const k of [-1, 1]) box(0x286054, s * (w * 0.5 + 0.16), 1.98, k * 0.99, 0.16, 1.51, 0.47);
      box(wood, s * (w * 0.5 + 0.23), 1.13, 0, 0.52, 0.29, 1.91);
      for (let j = -4; j <= 4; j++)
        part('leaf', j % 2 ? 0xf47151 : 0x76982f, s * (w * 0.5 + 0.32), 1.39, 0.204 * j, 0.34, 0.42, 0.36);
      box(frame, s * (w * 0.5 + 0.15), h - 0.21, 0, 0.13, 0.21, d + 0.22);
      box(frame, s * (w * 0.5 + 0.18), h + 0.54, 0, 0.13, 1.68, 0.17);
    }
    box(wood, 0, 1.37, d / 2 + 0.04, 1.85, 2.85, 0.25);
    box(greenhouse ? frame : 0x32665c, 0, 1.26, d / 2 + 0.19, 1.55, 2.65, 0.13);
    part('leaf', 0xffba46, 0.48, 1.32, d / 2 + 0.29, 0.2, 0.2, 0.2);
    if (!greenhouse) {
      box(0xd7a279, w * 0.29, h + 1.43, -0.8, 0.85, 3, 0.87);
      box(wood, w * 0.29, h + 2.95, -0.8, 1.1, 0.27, 1.1);
    }
  }
  for (const [x, z, w] of arches) {
    const y = height(x, z),
      h = w * 0.58;
    for (const s of [-1, 1])
      for (let j = 0; j < 6; j++)
        add(
          library ? 'masonry' : 'box',
          library ? (j % 2 ? 0xffecad : 0xffefdf) : j % 2 ? 0xe6bf88 : 0xffdc9e,
          x + (s * w) / 2,
          y + h - (j + 0.5) * 0.74,
          z,
          1.14,
          0.726,
          1.22,
          0,
          random() * 0.04,
        );
    for (let i = 0; i < 13; i++) {
      const a = ((i + 0.5) * Math.PI) / 13;
      add(
        library ? 'masonry' : 'box',
        library ? (i % 2 ? 0xffecad : 0xffefdf) : i % 2 ? 0xe6bf88 : 0xffdc9e,
        x + (Math.cos(a) * w) / 2,
        y + h + (Math.sin(a) * w) / 2,
        z,
        1.15,
        w * 0.14,
        1.23,
        0,
        0,
        a,
      );
    }
  }
  for (const [x, z, w] of arches)
    for (const sign of [-1, 1]) {
      const u = x + (sign * w) / 2,
        y = height(x, z);
      for (let j = 0; j < 34; j++) {
        const a = j * 2.39,
          r = 0.66 + 0.44 * Math.sin(j * 0.41);
        add(
          'leaf',
          [0x42854c, 0x618f3a, 0x9ab83b][j % 3],
          u + r * Math.cos(a),
          y + 0.11 + 0.31 * Math.cos(a * 2),
          z + r * Math.sin(a),
          0.58,
          0.59,
          0.57,
          0,
          a,
        );
        const vineX = u + 0.26 * Math.sin(j * 0.32);
        const vineY = y + 0.19 + j * 0.095;
        add('pole', 0x38532b, vineX, vineY, z + 0.647, 0.052, 0.18, 0.048, 0, 0, -0.65 * Math.cos(j * 0.32));
        add(
          'leaf',
          j % 2 ? 0x598733 : 0x31653d,
          vineX + (j % 2 ? 0.117 : -0.117),
          vineY,
          z + 0.695,
          0.345,
          0.205,
          0.106,
          0,
          0,
          (j % 2 ? 1 : -1) * 0.61,
        );
        if (j % 7 === 1) add('stone', 0xffd98f, vineX, vineY + 0.08, z + 0.77, 0.104, 0.113, 0.088);
      }
      for (let j = 0; j < 7; j++)
        add('stone', 0xad9e80, u + Math.cos(j) * 0.92, y + 0.09, z + Math.sin(j) * 0.87, 0.8, 0.63, 0.74, 0, j);
    }
  for (let j = 0; j < 43; j++) {
    add('box', j % 3 ? 0xad7246 : 0xc1895a, 52, library ? 1.15 : 1.19, 18 + j * 0.49, 4.22, 0.26, 0.465);
  }
  wharf(add);
  return rotor;
}

function wilds(solid, field, world, rng, shadow, place, plant, coast, bush, lite) {
  const pick = (list) => list[Math.floor(rng() * list.length)];
  const greens = [0x46824a, 0x628e38, 0x91b438, 0x79ac3e, 0x518f43];
  const rocks = [0x9b8c78, 0xa59980, 0xc1b196, 0xd4b68e];
  function tree(x, z, h, slim) {
    const y = height(x, z);
    world.block(x, z, 0.78, 0.78, h);
    if (!plant) shadow(x + h * 0.33, z - h * 0.19, h * (slim ? 0.23 : 0.48));
    if (plant) {
      if (!slim) for (let j = 0; j < 11; j++) rng();
      plant(x, y, z, h, slim);
      // Understory is decorative. It must not change collision or the shared random sequence.
      if (y > 0.91)
        for (let k = 0; k < 4; k++) {
          const bed = y > 1.65 && k % 2 === 0 && (x < -24 || slim);
          const a = x + 2.4 * k,
            radius = bed ? 0.62 + 0.088 * h : 0.59,
            u = x + Math.cos(a) * radius,
            v = z + Math.sin(a) * radius;
          const size = 0.59 + 0.26 * Math.sin(x + z + 3 * k);
          if (bed && (roadDistance(u, v) < 1.94 || !world.free(u, v, 0.24))) continue;
          bush(u, height(u, v), v, bed ? 0.53 + size : size * (y > 1.65 ? 1.11 : 0.74), bed);
        }
      return;
    }
    if (place && (slim || Math.cos(x * 1.73 + z) > 0.14)) {
      // Maintain the same seeded sequence as the original crowns (six offsets, five colours).
      if (!slim) for (let j = 0; j < 11; j++) rng();
      place(slim ? 'tree_single_A' : 'tree_single_B', x, y, z, x + z, h * 0.85, h * 0.86, h * 0.85, {
        hexagons_medieval: slim ? new T.Color(1.6, 1.29, 1.12) : new T.Color(2.7, 1.62, 1.07),
      });
      return;
    }
    solid('tower', 0x71432c, x, y + h * 0.22, z, 0.12 * h, 0.61 * h, 0.125 * h);
    if (!slim)
      for (let k = 0; k < 3; k++) {
        const a = (k * TAU) / 3 + x;
        solid(
          'tower',
          0x754328,
          x + Math.cos(a) * h * 0.12,
          y + 0.452 * h,
          z - Math.sin(a) * h * 0.12,
          0.063 * h,
          0.389 * h,
          0.063 * h,
          0,
          a,
          -0.73,
        );
      }
    if (slim) {
      solid('leaf', 0x29634b, x, y + 0.61 * h, z, 0.27 * h, 0.96 * h, 0.29 * h);
      solid('cone', 0x427844, x, y + 0.89 * h, z, 0.22 * h, 0.68 * h, 0.21 * h);
    } else {
      for (let i = 0; i < 6; i++) {
        const a = (TAU * i) / 5,
          r = i === 5 ? 0 : h * 0.245;
        solid(
          'leaf',
          i === 5 ? 0x9ebb3c : pick(greens),
          x + Math.cos(a) * r,
          y + h * (i === 5 ? 0.88 : 0.65 + rng() * 0.12),
          z + Math.sin(a) * r,
          0.62 * h,
          0.52 * h,
          0.61 * h,
          0,
          a,
          0.24,
        );
      }
    }
  }
  for (const [x, z, h] of [
    [-67, 27, 10],
    [-58, 8, 7],
    [-47, 34, 6],
    [-54, 8, 5],
    [-11, -7, 8],
    [7, 10, 6],
    [36, -50, 7],
  ])
    tree(x, z, h, false);
  const keepClear = (x, z) =>
    Object.values(resources).some(([u, v]) => Math.hypot(x - u, z - v) < 3) ||
    Object.values(centers).some((p) => Math.hypot(x - p.x, z - p.z) < 9);
  for (let i = 0; i < 560; i++) {
    const x = 200 * rng() - 100,
      z = rng() * 125 - 82;
    if (
      baseHeight(x, z) < 2 ||
      keepClear(x, z) ||
      roadDistance(x, z) < 4 ||
      !world.free(x, z, 3.8) ||
      (x > -67 && x < -18 && z > 8 && z < 33) ||
      (x > 24 && x < 43 && z < -28 && z > -45)
    )
      continue;
    const h = 4 + rng() * 6, slim = rng() < 0.4;
    if (bankDistance(x, z) < 2.3 || (z > -15 && z < -10 && x > -40 && x < -27)) {
      if (!slim) for (let j = 0; j < 11; j++) rng();
      continue;
    }
    tree(x, z, h, slim);
  }
  for (let i = 0; i < 130; i++) {
    const a = (TAU * i) / 130,
      x = Math.cos(a) * 134,
      z = Math.sin(a) * 107 - 10;
    const h = 18 + 34 * rng();
    if (z < 18) {
      const size = clamp((18 - z) / 46, 0.14, 1);
      const rockColor = pick([0x629984, 0x529383, 0x78965a]),
        width = 33 + rng() * 46;
      if (!coast) field('stone', rockColor, x, 1, z, width, h * 1.4 * size, 52 * size);
    } else if (!coast && i % 6 < 2) {
      // Split the skyline into weathered ledges with a windbreak of small pines.
      for (let j = -3; j <= 3; j++) {
        const u = x + 3.14 * j,
          v = z + Math.sin(j * 4 + i) * 2;
        const ledge = (h * 0.135 + 0.76 * Math.sin(i + j)) * Math.exp(-j * j * 0.15);
        field('stone', 0x657a7b, u, -0.9, v, 9.6, ledge * 2.68 + 1, 9, 0.02, j * 0.92);
        field('leaf', 0x537d64, u, ledge * 0.92, v, 8.6, ledge * 0.46 + 1.2, 7.4, 0.02, j * 0.92);
        for (let k = -1; k <= 1; k++) {
          const tree = 2.04 + 1.14 * Math.sin(k * 7.6 + j * 4.2 + i);
          field('cone', 0x306257, u + k * 1.25, ledge + 0.35 * tree + 0.25, v, 1.72, tree, 1.62);
        }
      }
    }
  }
  for (let i = 0; i < 380; i++) {
    const x = rng() * 193 - 98,
      z = shore(x) - rng() * 5 + rng() * 9,
      size = 0.42 + rng() ** 3 * 2.8;
    if (Math.abs(x - 52) < 5 || Math.abs(x + 50) < 14) continue;
    const tint = pick(rocks),
      angle = rng() * TAU;
    if (bankDistance(x, z) < 1.25 * size) continue;
    if (coast) coast.stone(i, x, z, size, angle);
    else if (place)
      place(
        i % 2 ? 'rock_single_E' : 'rock_single_C',
        x,
        height(x, z) - size * 0.1,
        z,
        angle,
        size * 3.51,
        size * 3.59,
        size * 3.6,
      );
    else solid('stone', tint, x, height(x, z), z, size * 1.45, size, size * 1.1, 0.5, angle);
    if (size > 1) world.block(x, z, size * 0.89, size * 0.85, size * 0.5);
  }
  // Bands of shells follow the high-water mark without consuming the world seed.
  for (let i = 0; i < 360; i++) {
    const x = 76 * Math.sin(i * 2.399),
      z = shore(x) - 0.47 - 2.79 * (0.5 + 0.5 * Math.cos(i * 7.763));
    if (Math.abs(x - 52) < 2.2 || bankDistance(x, z) < 0.4) continue;
    const scale = 0.08 + 0.16 * (1 + Math.sin(i * 4.4)) * 0.5;
    field(
      'stone',
      [0xc99171, 0xffefd2, 0xdbab8a, 0xb9815b][i % 4],
      x,
      height(x, z) + 0.012,
      z,
      scale,
      0.41 * scale,
      scale * 0.76,
      0.23,
      i * 0.17,
    );
  }
  // Low shrubs and small stones make the boundary of each winding footpath legible.
  for (let i = 0; i < 3400; i++) {
    const x = rng() * 161 - 80,
      z = rng() * 95 - 61,
      y = height(x, z),
      r = roadDistance(x, z);
    if (y < 1.7 || r < 2.7 || r > 7.5 || !world.free(x, z, 1.95) || keepClear(x, z)) continue;
    for (let k = 0; k < 5; k++) {
      const u = x + rng() * 1.4 - 0.7,
        v = z + rng() * 1.4 - 0.7,
        size = 0.5 + 0.91 * rng();
      const color = pick(greens);
      if (bankDistance(u, v) < 0.68 || spanAt(bridges, u, v, 0.55)) continue;
      if (bush) {
        // Fern colonies mark the shaded woodland walk. Keep the sunlit
        // town and hill roads open and don't consume a new placement seed.
        const bed = x < -22 && z > -17 && z < 30 && Math.sin(x * 0.52 + z * 0.23) > 0.37;
        bush(u, height(u, v), v, bed ? size * 0.8 : size, bed);
      } else field('leaf', color, u, height(u, v) + size * 0.19, v, size, size * 0.82, size * 0.97, 0, k);
    }
  }
  for (const path of roads) {
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1],
        b = path[i];
      for (let j = 0; j < Math.ceil(distance(a, b) * 3); j++) {
        const t = rng(),
          u = a.x + (b.x - a.x) * t,
          v = a.z + (b.z - a.z) * t;
        const x = u + rng() * 4 - 2,
          z = v + rng() * 4 - 2;
        const w = 0.075 + 0.37 * rng() ** 3;
        if (spanAt(bridges, x, z)) {
          rng();
          continue;
        }
        field(
          'stone',
          pick([0xd2a267, 0xffda9e, 0xcf9866]),
          x,
          height(x, z) + 0.016,
          z,
          w,
          0.055 + w * 0.16,
          w * 0.68,
          0,
          t * 5,
        );
      }
    }
  }
  for (let i = 0; i < 1300; i++) {
    const x = 24 + rng() * 14,
      z = -40 + Math.floor(rng() * 14) * 0.7 + 0.24 * Math.sin(i * 8.173);
    const y = height(x, z);
    const h = 0.9 + 0.13 * Math.sin(i * 13.727) + 0.059 * Math.cos(x * z);
    field(lite ? 'lightWheat' : 'wheat', [0xffedce, 0xffd78e, 0xfffbea, 0xf9dfab][i % 4], x, y, z, 1.13, h, 1.13, 0, i * 2.4);
  }
  for (const [ax, az, dx, dz, n] of [
    [-47, 23, 2, -1, 6],
    [-56, 11, 2, -0.6, 7],
    [21, -30, 2, 0, 10],
    [-50, -29, 2, 0, 7],
  ]) {
    for (let i = 0; i < n; i++) {
      const x = ax + dx * i,
        z = az + dz * i,
        y = height(x, z);
      if (place) {
        if (i) {
          const rise = y - height(x - dx, z - dz);
          place(
            'Prop_WoodenFence_Single',
            x - dx / 2,
            y - rise / 2 - 0.04,
            z - dz / 2,
            -Math.atan2(dz, dx),
            Math.hypot(dx, rise, dz) / 2,
            1.32,
            1,
            {},
            Math.atan2(rise, Math.hypot(dx, dz)),
          );
        }
        continue;
      }
      solid('box', 0x9d6436, x, y + 0.52, z, 0.2, 1.42, 0.21);
      if (i === 0) continue;
      const dy = y - height(x - dx, z - dz);
      for (const h of [0.42, 0.93])
        solid(
          'box',
          0xb88552,
          x - dx / 2,
          y + h - dy / 2,
          z - dz / 2,
          Math.hypot(dx, dz, dy) + 0.06,
          0.15,
          0.12,
          0,
          -Math.atan2(dz, dx),
          Math.atan2(dy, Math.hypot(dx, dz)),
        );
    }
  }
}

export function scenery(scene, world, lite, library, nature) {
  let seed = 382955;
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  // On devices without shadow maps, bake soft contact shadows into the terrain colours.
  const shade = new Map();
  function shadow(x, z, r) {
    if (!lite) return;
    for (let u = Math.floor((x - r) / 10); u <= Math.floor((x + r) / 10); u++)
      for (let v = Math.floor((z - r) / 10); v <= Math.floor((z + r) / 10); v++) {
        const key = u + ',' + v;
        if (!shade.has(key)) shade.set(key, []);
        shade.get(key).push([x, z, r]);
      }
  }
  for (const [x, z, w] of arches) for (const sign of [-1, 1]) shadow(x + w * 0.5 * sign + 0.37, z - 0.25, 1.82);
  for (const [, x, z, w, d] of buildings) shadow(x + 1, z - 0.7, Math.hypot(w, d) * 0.72);
  if (nature) horizon(scene);
  const coast = nature && shoreline(scene, nature, world, shadow, lite);
  const ocean = sea(scene, coast?.wash);
  const fly = gulls(scene);
  const bob = fleet(scene);
  const windows = new T.MeshLambertMaterial({ color: 0xffffff });
  const wind = { elapsed: { value: 0 }, breeze: { value: 0 }, meadowLight: { value: new T.Color() } };
  const solid = kit(scene, true, windows, wind, library?.parts.get('Floor_UnevenBrick').material),
    field = kit(scene, false, null, wind);
  const rotor = village(scene, solid.add, random, library);
  const batch = library && villageBatch(library, scene, windows);
  const trees = nature && grove(scene, wind, nature, lite, ocean.sunDir);
  wilds(solid.add, field.add, world, random, shadow, batch?.place, trees?.plant, coast, trees?.bush, lite);
  ravine(solid.add, field.add, coast, trees, world);
  scene.add(streamMesh(ocean, lite), spray(ocean, lite));
  coast?.finish(trees.plant);
  trees?.finish();
  const district = library && street(scene, library, world, batch.place, solid.add, shopFront);
  batch?.finish();
  paintLand(scene, random, lite, shade, library?.parts.get('Floor_UnevenBrick').material.map, nature, coast?.wash);
  solid.finish();
  field.finish();
  const illuminate = daylight(scene, windows, wind, ocean);
  const grass = meadow(scene, world, lite, wind, !!library);
  let lastTime = 0;
  const drops = new Float32Array(1800);
  for (let i = 0; i < drops.length; i++) drops[i] = random() * 24 - 12;
  const rainGeo = new T.BufferGeometry();
  rainGeo.setAttribute('position', new T.BufferAttribute(drops, 3));
  const rain = new T.Points(rainGeo, new T.PointsMaterial({ size: 0.064, opacity: 0.72, transparent: true }));
  scene.add(rain);
  return (time, p, camera, minute, weather) => {
    const dt = lastTime ? Math.min(0.1, time - lastTime) : 0.1;
    lastTime = time;
    illuminate(time, p, camera, minute, weather, dt);
    bob(time, ocean.swell.value);
    fly(time, p, ocean.light.value);
    trees?.update(p, camera);
    coast?.update(camera);
    if (district) district.update(time, p);
    grass(p);
    rotor.rotation.z += dt * (weather === 'windy' ? 0.74 : 0.34);
    const rainOn = weather === 'rain';
    rain.visible = rainOn;
    if (rainOn) {
      rain.position.copy(p);
      for (let i = 1; i < drops.length; i += 3)
        drops[i] = ((((drops[i - 1] * 23 - time * 16) % 24) + 24) % 24) - 8;
      rainGeo.attributes.position.needsUpdate = true;
    }
  };
}

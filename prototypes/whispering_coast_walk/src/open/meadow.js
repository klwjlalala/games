import * as T from './vendor/three.module.min.js';
import { height, roadDistance, centers, clamp, shore, pier, bridges } from './land.js';
import { bankDistance, spanAt } from './watershed.js';

const shadeLibrary = `
  uniform sampler2D shadeAtlas;
  uniform vec3 sunDir;
  uniform float projectShade;
  vec3 groveLight(vec2 p,float breakup,float turfWeight){
    vec2 uv=p/210.+.5;
    vec2 shadow=sunDir.xz*(3.15/max(.54,sunDir.y))/210.;
    float contact=texture2D(shadeAtlas,uv).r;
    float canopy=texture2D(shadeAtlas,uv+shadow).g;
    float cover=smoothstep(.08,.86,canopy+.62*(breakup-.5))*projectShade;
    vec3 rootTint=mix(vec3(.35),vec3(.53,.22,.16),turfWeight);
    vec3 soil=mix(vec3(1.),rootTint,smoothstep(.04,.89,contact+.14*(breakup-.5)));
    return mix(vec3(1.),vec3(.33,.46,.64),cover)*soil;
  }
`;

// Seed by world tile so grass remains fixed when a tile returns to view.
function randomSource(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}
function patch(ox, oz, world, lite, material, paved) {
  const random = randomSource(75487 + ox * 997 + oz * 10193);
  const vertices = [],
    colors = [],
    flex = [],
    indices = [];
  const green = new T.Color(),
    bloom = new T.Color(),
    pollen = new T.Color(0xffb61f);
  const flowers = [0xfff8df, 0xfffef9, 0xffcf50, 0x92c9ff, 0xf58068, 0xc7a3ff];
  function vert(x, y, z, c, f, b = 1) {
    vertices.push(x, y, z);
    colors.push(c.r * b, c.g * b, c.b * b);
    flex.push(f);
  }
  function blade(x, y, z, dx, h, dz, w, u, v, stalk = false) {
    const mx = x + dx * 0.28, my = y + h * 0.61, mz = z + dz * 0.28, mw = w * 0.64;
    const k = flex.length;
    vert(x - w * v, y, z + w * u, green, 0, 0.48);
    vert(x + w * v, y, z - w * u, green, 0, 0.48);
    vert(mx - mw * v, my, mz + mw * u, green, h * 0.33, 1.09);
    vert(mx + mw * v, my, mz - mw * u, green, h * 0.33, 1.12);
    const tip = stalk ? 0.55 * w : 0;
    vert(x + dx - tip * v, y + h, z + dz + tip * u, green, h, 1.42);
    indices.push(k, k + 1, k + 2, k + 2, k + 1, k + 3, k + 2, k + 3, k + 4);
    if (stalk) {
      vert(x + dx + tip * v, y + h, z + dz - tip * u, green, h, 1.42);
      indices.push(k + 4, k + 3, k + 5);
    }
  }
  // Sea oats grow in pockets above the wash. Use a separate seed so a
  // changing shoreline never moves an existing field of inland flowers.
  if (oz + 12 > 0 && oz < 56) {
    const dune = randomSource(94831 + ox * 179 + oz * 1933);
    const straw = new T.Color(0xe2b475);
    for (let i = 0; i < (lite ? 80 : 136); i++) {
      const x = ox + dune() * 12, z = oz + dune() * 12;
      const d = shore(x) - z;
      if (d < 4.4 || d > 16 || height(x, z) > 1.72 || pier(x, z) || bankDistance(x, z) < 0.49) continue;
      const patch = Math.sin(x * 0.77 + d * 1.4) + Math.cos(x * 1.27 - d * 0.8);
      if (patch < 0.06 || roadDistance(x, z) < 2.45 || !world.free(x, z, 1.2)) continue;
      const size = 0.33 + 0.12 * patch + 0.18 * dune();
      for (let j = 0; j < (lite ? 7 : 12); j++) {
        const a = j * 2.4 + x, u = Math.cos(a), v = Math.sin(a);
        const px = x + 0.106 * u, pz = z + 0.106 * v, y = height(px, pz) - 0.044;
        const stem = j % 6 === 0;
        const h = size * (stem ? 1 : 0.39 + 0.51 * dune());
        const dx = h * (0.37 + u * (stem ? 0.13 : 0.69)), dz = h * v * (stem ? 0.12 : 0.64);
        green.setHex(stem ? 0x907933 : j % 3 ? 0x91a359 : 0xd6ba64);
        blade(px, y, pz, dx, h, dz, stem ? 0.014 : 0.026, u, v, stem);
        if (!stem) continue;
        // Keep the stalk visible edge-on. The paired grains share a spine.
        blade(px, y, pz, dx, h, dz, 0.014, -v, u, true);
        let axis = flex.length;
        vert(px + dx, y + h, pz + dz, straw, h, 0.61);
        for (let row = 0; row < 3; row++) {
          const x0 = px + dx + row * 0.023, y0 = y + h + row * 0.044;
          const w = 0.027 - row * 0.006;
          const next = flex.length;
          vert(x0 + 0.023, y0 + 0.044, pz + dz, straw, h, 0.93);
          for (const s of [-1, 1]) {
            const k = flex.length;
            vert(x0 + 0.018 + s * w, y0 + 0.043, pz + dz + w, straw, h, 1.13);
            vert(x0 + 0.018 + s * w, y0 + 0.043, pz + dz - w, straw, h, 0.86);
            vert(x0 + 0.048 + s * w, y0 + 0.098, pz + dz, straw, h, 1.51);
            indices.push(axis, k, next, axis, next, k + 1, next, k, k + 2, next, k + 2, k + 1);
          }
          axis = next;
        }
      }
    }
  }
  // Short sedges form uneven tufts just above the waterline. Keep them in
  // the grass tile so there is no new draw call or distant grass geometry.
  if (ox < -23 && ox + 12 > -42 && oz < 35 && oz + 12 > -10) {
    const rush = randomSource(13607 + 829 * ox + 503 * oz);
    for (let i = 0; i < 220; i++) {
      const x = ox + rush() * 12, z = oz + rush() * 12;
      const d = bankDistance(x, z);
      if (d < 0.12 || d > 0.93 || z < -10 || z > 35 || roadDistance(x, z) < 2.84 || !world.free(x, z)) continue;
      const h = 0.55 + 0.36 * rush();
      for (let j = 0; j < (lite ? 7 : 12); j++) {
        const theta = j * 2.4 + x, u = Math.cos(theta), v = Math.sin(theta);
        const px = x + 0.1 * u, pz = z + 0.1 * v;
        const reach = h * (0.11 + 0.46 * rush());
        green.setHex(j % 3 === 0 ? 0xb3bf56 : j % 3 === 1 ? 0x57823e : 0x48834f);
        blade(px, height(px, pz) - 0.04, pz, reach * u, h - 0.83 * reach, reach * v, 0.036, u, v);
      }
    }
  }
  function petals(x, y, z, size, angle, weight) {
    // One shared centre joins all five petals to the tip of the stem.
    const center = flex.length;
    vert(x, y, z, pollen, weight);
    for (let j = 0; j < 5; j++) {
      const a = angle + j * 1.25664,
        c = Math.cos(a),
        s = Math.sin(a);
      const tip = y + size * (0.31 + 0.11 * Math.cos(j));
      const px = x + size * c * 0.65,
        pz = z + size * s * 0.65,
        w = size * 0.41;
      const k = flex.length;
      vert(px - w * s, tip, pz + w * c, bloom, weight);
      vert(x + size * c, tip + 0.008, z + size * s, bloom, weight, 1.2);
      vert(px + w * s, tip, pz - w * c, bloom, weight);
      indices.push(center, k, k + 1, k + 1, k + 2, center);
    }
  }
  // Bunches use a shared colour and skew. Anchoring roots to the same height
  // function as the player prevents floating flowers on steep slopes.
  for (let i = 0; i < (lite ? 260 : 485); i++) {
    const x = ox + random() * 12,
      z = oz + random() * 12;
    if (paved && (Math.hypot(x, z) < 9.8 || (Math.abs(x - 56) < 10 && Math.abs(z - 11) < 3.4))) continue;
    if (paved && x > -47 && x < -25 && z > -44 && z < -37.4) continue;
    const base = height(x, z);
    if (bankDistance(x, z) < 0.95 || spanAt(bridges, x, z, 0.59)) continue;
    if (base < 1.67 || !world.free(x, z, 1.04) || Math.hypot(x, z) < 8.2) continue;
    const road = roadDistance(x, z);
    if (road < 1.84 || Object.values(centers).some((c) => Math.hypot(x - c.x, z - c.z) < 3)) continue;
    const density = Math.sin(x * 0.81 + z * 0.33) + Math.sin(z * 1.2 - x * 0.32);
    const wild = random() < 0.18 + density * 0.09;
    bloom.setHex(flowers[Math.floor(random() * flowers.length)]);
    const count = wild ? 8 : 7;
    for (let j = 0; j < count; j++) {
      const px = x + random() * 0.8 - 0.4,
        pz = z + random() * 0.8 - 0.4,
        y = height(px, pz) - 0.045;
      const scale = (0.15 + random() * 0.32) * clamp(road - 1.42, 0.4, 1) * (0.91 + density * 0.14);
      const a = random() * Math.PI * 2,
        h = wild ? scale + 0.14 : scale;
      const u = Math.cos(a),
        v = Math.sin(a),
        w = wild ? 0.017 : 0.035 + random() * 0.027;
      const dx = h * (0.21 + u * 0.32),
        dz = v * h * 0.29;
      green.setHex(j % 3 === 0 ? 0x639b40 : j % 3 === 1 ? 0x94b844 : 0x488737);
      const flower = wild && j % 2 === 0;
      blade(px, y, pz, dx, h, dz, w, u, v, flower);
      if (flower) {
        blade(px, y, pz, dx, h, dz, w, -v, u, true);
        petals(px + dx, y + h, pz + dz, 0.075 + 0.055 * random(), a, h);
      }
    }
  }
  if (!vertices.length) return;
  const geometry = new T.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('flex', new T.Float32BufferAttribute(flex, 1));
  return new T.Mesh(geometry, material);
}

export function meadow(scene, world, lite, wind, paved) {
  const material = new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, wind);
    if (wind.shadeAtlas) {
      shader.vertexShader =
        'varying vec2 grassCoord;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          'grassCoord=position.xz;\n#include <project_vertex>',
        );
      shader.fragmentShader =
        shadeLibrary +
        'varying vec2 grassCoord;\n' +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          '#include <color_fragment>\ndiffuseColor.rgb*=groveLight(grassCoord,.47,0.);',
        );
    }
    shader.vertexShader =
      'attribute float flex; uniform float elapsed,breeze;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      vec3 transformed=position;
      float phase=position.x*.63+position.z*.37-elapsed*2.;
      transformed.x+=flex*breeze*(.28*sin(phase)+.11*cos(phase*2.3)+.25);
      transformed.z+=flex*.12*sin(phase*.89);
    `,
      );
    shader.fragmentShader =
      'uniform vec3 meadowLight;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        '#include <color_fragment>\ndiffuseColor.rgb*=meadowLight;',
      );
  };
  const visible = new Map();
  let lastKey;
  return (p) => {
    const cx = Math.floor(p.x / 12),
      cz = Math.floor(p.z / 12);
    const key = cx + ',' + cz;
    if (lastKey === key) return;
    lastKey = key;
    const keep = new Set(),
      radius = lite ? 1 : 2;
    for (let x = cx - radius; x <= cx + radius; x++)
      for (let z = cz - radius; z <= cz + radius; z++) {
        const id = x + ',' + z;
        keep.add(id);
        if (visible.has(id)) continue;
        const mesh = patch(x * 12, z * 12, world, lite, material, paved);
        if (mesh) scene.add(mesh);
        visible.set(id, mesh);
      }
    for (const [id, mesh] of visible)
      if (!keep.has(id)) {
        mesh?.geometry.dispose();
        if (mesh) scene.remove(mesh);
        visible.delete(id);
      }
  };
}

// Repeating grain in world space keeps the ground detailed at foot level.
export function groundMaterial(pavingMap, nature, wash) {
  const rng = randomSource(91284),
    data = new Uint8Array(256 * 256);
  for (let i = 0; i < data.length; i++) data[i] = rng() * 255;
  const texture = new T.DataTexture(data, 256, 256, T.RedFormat);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  const mat = new T.MeshLambertMaterial({ vertexColors: true });
  if (pavingMap) {
    mat.defines = { STREET: 1 };
    pavingMap.wrapS = pavingMap.wrapT = T.RepeatWrapping;
  }
  if (nature) mat.defines = { ...mat.defines, BEACH: 1 };
  mat.onBeforeCompile = (shader) => {
    if (nature)
      Object.assign(shader.uniforms, nature.shading, {
        turf: { value: nature.grass },
        beach: { value: nature.sand },
        sandNormal: { value: nature.sandNormal },
        wash: { value: wash },
      });
    if (pavingMap) shader.uniforms.pavingMap = { value: pavingMap };
    shader.uniforms.grain = { value: texture };
    shader.vertexShader =
      'varying vec2 fieldCoord; varying float elevation; varying vec3 hillNormal;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nfieldCoord=position.xz; elevation=position.y; hillNormal=normal;',
      );
    shader.fragmentShader =
      (nature ? shadeLibrary : '') +
      'uniform sampler2D turf,grain,beach,sandNormal,wash; uniform sampler2D pavingMap; varying vec2 fieldCoord; varying float elevation; varying vec3 hillNormal;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec2 uv=fieldCoord*vec2(1.,1.6);
      float broad=texture2D(grain,uv*.0024).r;
      float middle=texture2D(grain,(uv+broad*.38)*.013).r;
      float fine=texture2D(grain,uv*.061).r;
      float tint=.46*broad+.34*middle+.2*fine;
      diffuseColor.rgb*=.73+.48*tint+.21*(fine-.5);
      diffuseColor.rgb+=vec3(.035,.017,.005)*smoothstep(.64,.79,tint);
      #ifdef BEACH
        float carpet=dot(texture2D(turf,fieldCoord*.225).rgb,vec3(2.2,4.8,1.));
        diffuseColor.rgb*=mix(.42,.39+clamp(carpet,.25,1.92),.83);
        float steep=1.-smoothstep(.63,.91,hillNormal.y+.19*(middle-.5));
        if(steep>0.){
          // Side-project the seamless mineral grain from both axes. The
          // boulders' atlas has UV seams and cannot tile across a cliff.
          vec2 axes=hillNormal.xz*hillNormal.xz;
          vec2 strata=vec2(elevation+.26*broad+.12*middle,elevation);
          float faceX=texture2D(beach,vec2(fieldCoord.y,strata.x)*.17).r;
          float faceZ=texture2D(beach,vec2(fieldCoord.x,strata.x)*.17).r;
          float mineral=mix(faceX,faceZ,axes.y/max(.001,axes.x+axes.y));
          float bedding=.5+.5*sin(10.*strata.x+fieldCoord.x*.53+fieldCoord.y*.28);
          float seam=smoothstep(.035,.17,bedding+.13*(fine-.5));
          vec3 wall=mix(vec3(.12,.106,.091),vec3(.32,.277,.215),broad);
          wall*=(.56+min(1.2,1.63*mineral))*(.60+.31*seam+.26*middle);
          diffuseColor.rgb=mix(diffuseColor.rgb,wall,steep);
        }
        float beachWeight=1.-smoothstep(1.28,1.96,elevation+.37*(middle-.5));
        if(beachWeight>0.){
          vec2 point=fieldCoord*.159;
          vec3 grains=texture2D(beach,point).rgb;
          vec3 grooves=texture2D(sandNormal,point).rgb*2.-1.;
          float wet=1.-smoothstep(.05,.66,elevation+.09*(middle-.5));
          float contact=texture2D(wash,(fieldCoord+vec2(100.,-10.))/vec2(200.,50.)).r;
          vec3 strand=mix(grains,vec3(dot(grains,vec3(.3,.6,.1))),.27)*vec3(2.55,2.39,2.04);
          strand*=mix(1.,.41,wet)*(1.-.69*contact)*(.84+.32*broad+.47*grooves.x-.24*grooves.y);
          diffuseColor.rgb=mix(diffuseColor.rgb,strand,beachWeight);
        }
      #endif
      #ifdef STREET
        vec2 street = abs(fieldCoord + vec2(36.,41.));
        float edge = max(street.x - 10.,street.y - 3.) + 2.*(tint-.5);
        vec2 docks = abs(fieldCoord-vec2(56.,11.))-vec2(10.,2.85);
        edge=min(edge,min(length(fieldCoord)-8.7,max(docks.x,docks.y))+1.85*(tint-.5));
        vec3 paving = texture2D(pavingMap,fieldCoord*.31).rgb;
        vec2 wall = abs(fieldCoord - vec2(-41.,-46.)) - vec2(5.,3.);
        vec2 workshop = abs(fieldCoord - vec2(-29.,-45.)) - vec2(3.5,3.);
        float gap = min(max(wall.x,wall.y),max(workshop.x,workshop.y));
        float ao = .48+.52*smoothstep(-.1,1.45,gap);
        ao *= .63+.37*smoothstep(.36,1.28,length((fieldCoord+vec2(34.6,40.15))*vec2(1.,.53)));
        diffuseColor.rgb=mix(diffuseColor.rgb,paving*vec3(1.37,1.23,1.04)*(.82+.35*tint)*ao,1.-smoothstep(.1,1.9,edge));
      #endif
      #ifdef BEACH
        diffuseColor.rgb*=groveLight(fieldCoord,middle*.8+.2*fine,1.-beachWeight);
      #endif
    `,
      );
  };
  return mat;
}

// Crossed stalks, separate kernels and tapered awns. Pivot the stalk at soil
// level so heights can vary independently of the hillside.
export function wheatStalk(lite = false) {
  const positions = [], colors = [], indices = [];
  const color = new T.Color();
  function ribbon(angle, rows) {
    const first = positions.length / 3;
    for (const [i, [x, y, width, tint]] of rows.entries()) {
      color.set(tint);
      for (const sign of [-1, 1]) {
        const u = x + sign * width;
        positions.push(Math.cos(angle) * u + 0.047 * y * y, y, Math.sin(angle) * u);
        colors.push(color.r, color.g, color.b);
      }
      const j = first + 2 * i;
      if (i > 0) {
        indices.push(j - 2, j - 1, j);
        if (width > 0) indices.push(j, j - 1, j + 1);
      }
    }
  }
  for (const a of [0, Math.PI / 2]) {
    ribbon(a, [[0, -0.05, 0.017, 0x658033], [0, 0.57, 0.012, 0xd8b337], [0, 0.92, 0.008, 0xffc759]]);
    for (let i = 0; i < 7; i++) {
      const s = i % 2 ? 1 : -1, y = 0.615 + i * 0.041;
      if (lite) {
        ribbon(a, [[s * 0.012, y, 0.022, 0xe99329], [s * 0.043, y + 0.114, 0, 0xffef96]]);
        continue;
      }
      ribbon(a, [[s * 0.009, y, 0.009, 0xc57b21], [s * 0.021, y + 0.045, 0.026, 0xffc24e],
        [s * 0.039, y + 0.091, 0, 0xffeda1]]);
    }
    for (const s of [-1, 1]) {
      ribbon(a, [[s * 0.02, 0.869, 0.009, 0xffbd40], [s * 0.059, 1.025, 0, 0xfff3c2]]);
    }
  }
  for (let i = 0; i < 4; i++) {
    const y = 0.036 + 0.113 * i;
    if (lite) {
      ribbon(2.42 * i, [[0, y, 0.042, 0x8d982b], [0.224, y + 0.31, 0, 0xffdc5b]]);
      continue;
    }
    ribbon(2.42 * i, [[0, y, 0.009, 0x789338], [0.099, y + 0.206, 0.044, 0xc5b332],
      [0.237, y + 0.248, 0, 0xffd253]]);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  return geometry;
}

export function wheatMaterial(wind) {
  // Vertex colours carry the shading so that both sides of the thin leaves
  // stay golden. Apply wind in world space after the random per-stalk yaw.
  const material = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, wind);
    shader.vertexShader = 'uniform float elapsed,breeze;\n' + shader.vertexShader.replace(
      '#include <project_vertex>',
      `vec4 mvPosition = instanceMatrix * vec4(transformed,1.);
      vec3 root = instanceMatrix[3].xyz;
      float phase = root.x*.63 + root.z*.37 - elapsed*2.;
      float flex = pow(max(0., position.y), 2.) * breeze;
      mvPosition.x += flex * (.107*sin(phase)+.037*cos(phase*2.3)+.083);
      mvPosition.z += flex * .052 * sin(phase*.89);
      mvPosition = modelViewMatrix * mvPosition;
      gl_Position = projectionMatrix * mvPosition;`,
    );
    shader.fragmentShader = 'uniform vec3 meadowLight;\n' + shader.fragmentShader.replace(
      '#include <color_fragment>',
      '#include <color_fragment>\ndiffuseColor.rgb *= meadowLight;',
    );
  };
  return material;
}

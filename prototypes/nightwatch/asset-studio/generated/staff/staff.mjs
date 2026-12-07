export function buildStaff(THREE) {
  const T = THREE;
  const root = new T.Group();
  root.name = "staff";
  root.userData = {
    assetKey: "staff",
    front: "+Z",
    tileFitRatio: 0.55,
    heightFitRatio: 1.12,
    modelVersion: "1.1.0",
    inferredDetails: [
      "Rear masonry carvings",
      "Rear metal reinforcement",
      "Crescent cross section",
      "Hidden crystal facets",
    ],
  };
  const PI = Math.PI;
  const TAU = PI * 2;
  function V(x, y, z) {
    return new T.Vector3(x, y, z);
  }
  function material(
    name,
    color,
    metalness,
    roughness,
    emissive = 0x000000,
    emissiveIntensity = 0,
  ) {
    return new T.MeshStandardMaterial({
      name,
      color,
      metalness,
      roughness,
      emissive,
      emissiveIntensity,
      flatShading: true,
    });
  }
  const M = {
    stone: material("Basalt - deep blue grey", 0x303e48, 0.02, 0.94),
    stoneDark: material("Basalt - recessed surfaces", 0x202c33, 0.0, 0.97),
    stoneEdge: material("Basalt - weathered edges", 0x485a64, 0.02, 0.88),
    stoneLight: material("Basalt - chipped facets", 0x5a6c75, 0.02, 0.91),
    moss: material("Dark moss", 0x263929, 0.0, 1.0),
    bronze: material("Aged bronze", 0x826344, 0.65, 0.48),
    bronzeDark: material("Oxidized bronze", 0x574535, 0.62, 0.61),
    bronzeEdge: material("Worn bronze edges", 0xb09568, 0.58, 0.43),
    iron: material("Dark teal alloy", 0x283b40, 0.68, 0.52),
    ironEdge: material("Weathered alloy", 0x48565c, 0.64, 0.43),
    crystal: [
      material("Crystal - indigo", 0x4844cf, 0.08, 0.29, 0x3431ec, 0.85),
      material("Crystal - violet", 0x8260ef, 0.08, 0.31, 0x6338f4, 0.95),
      material("Crystal - blue", 0x477df4, 0.08, 0.25, 0x275fff, 1.15),
      material("Crystal - cyan facets", 0x75c8ff, 0.06, 0.26, 0x388eff, 1.25),
    ],
    vein: material("Arcane luminous seams", 0x8ceaff, 0.0, 0.35, 0x59bfff, 2.0),
    veinSoft: material(
      "Arcane secondary seams",
      0x9990ff,
      0.0,
      0.38,
      0x7262ff,
      1.1,
    ),
  };
  function group(name, parent = root) {
    const g = new T.Group();
    g.name = name;
    parent.add(g);
    return g;
  }
  function mesh(parent, name, geometry, mat, x = 0, y = 0, z = 0) {
    const object = new T.Mesh(geometry, mat);
    object.name = name;
    object.position.set(x, y, z);
    object.castShadow = true;
    object.receiveShadow = true;
    parent.add(object);
    return object;
  }
  function cylinder(
    parent,
    name,
    radiusTop,
    radiusBottom,
    height,
    x,
    y,
    z,
    mat,
    segments = 10,
  ) {
    return mesh(
      parent,
      name,
      new T.CylinderGeometry(
        radiusTop,
        radiusBottom,
        height,
        segments,
        1,
        false,
      ),
      mat,
      x,
      y,
      z,
    );
  }
  function box(parent, name, x, y, z, width, height, depth, mat) {
    return mesh(
      parent,
      name,
      new T.BoxGeometry(width, height, depth),
      mat,
      x,
      y,
      z,
    );
  }
  function rod(
    parent,
    name,
    a,
    b,
    radius,
    mat,
    segments = 6,
    openEnded = false,
  ) {
    const direction = b.clone().sub(a);
    const length = direction.length();
    if (length < 0.000001) {
      return null;
    }
    const object = mesh(
      parent,
      name,
      new T.CylinderGeometry(radius, radius, length, segments, 1, openEnded),
      mat,
    );
    object.position.copy(a).add(b).multiplyScalar(0.5);
    object.quaternion.setFromUnitVectors(V(0, 1, 0), direction.normalize());
    return object;
  }
  function extrudePolygon(
    parent,
    name,
    points,
    depth,
    bevel,
    mat,
    x = 0,
    y = 0,
    z = 0,
  ) {
    const shape = new T.Shape();
    shape.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) {
      shape.lineTo(points[i][0], points[i][1]);
    }
    shape.closePath();
    const geometry = new T.ExtrudeGeometry(shape, {
      depth,
      steps: 1,
      curveSegments: 1,
      bevelEnabled: bevel > 0,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 1,
    });
    return mesh(parent, name, geometry, mat, x, y, z);
  }
  function rivet(parent, name, x, y, z, radius) {
    const object = mesh(
      parent,
      name,
      new T.IcosahedronGeometry(radius, 0),
      M.bronzeEdge,
      x,
      y,
      z,
    );
    object.scale.z = 0.45;
    return object;
  }
  const base = group("Stone plinth");
  function masonryRing(
    parent,
    name,
    levels,
    segments,
    phase,
    mat,
    irregularity = 0.025,
  ) {
    const rings = [];
    for (let j = 0; j < levels.length; j++) {
      const radius = levels[j][0];
      const height = levels[j][1];
      const ring = [];
      for (let i = 0; i < segments; i++) {
        const angle = phase + (TAU * i) / segments;
        const variation = Math.sin(i * 2.71 + j * 1.37) * irregularity;
        const r = radius + variation;
        ring.push(V(Math.cos(angle) * r, height, Math.sin(angle) * r));
      }
      rings.push(ring);
    }
    const positions = [];
    function triangle(a, b, c) {
      positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    }
    for (let j = 0; j < rings.length - 1; j++) {
      for (let i = 0; i < segments; i++) {
        const next = (i + 1) % segments;
        const a = rings[j][i];
        const b = rings[j][next];
        const c = rings[j + 1][next];
        const d = rings[j + 1][i];
        triangle(a, c, b);
        triangle(a, d, c);
      }
    }
    const bottom = V(0, levels[0][1], 0);
    const top = V(0, levels[levels.length - 1][1], 0);
    for (let i = 0; i < segments; i++) {
      const next = (i + 1) % segments;
      const last = rings.length - 1;
      triangle(bottom, rings[0][i], rings[0][next]);
      triangle(top, rings[last][next], rings[last][i]);
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute(
      "position",
      new T.Float32BufferAttribute(positions, 3),
    );
    geometry.computeVertexNormals();
    return mesh(parent, name, geometry, mat);
  }
  masonryRing(
    base,
    "Octagonal foundation",
    [
      [0.49, 0.0],
      [0.54, 0.045],
      [0.55, 0.13],
      [0.47, 0.19],
    ],
    8,
    PI / 8,
    M.stone,
  );
  masonryRing(
    base,
    "Recessed central masonry",
    [
      [0.465, 0.13],
      [0.455, 0.23],
      [0.405, 0.47],
      [0.445, 0.6],
    ],
    8,
    PI / 8,
    M.stoneDark,
    0.018,
  );
  masonryRing(
    base,
    "Heavy projecting cornice",
    [
      [0.445, 0.56],
      [0.545, 0.6],
      [0.555, 0.7],
      [0.505, 0.765],
    ],
    10,
    PI / 10,
    M.stoneEdge,
    0.018,
  );
  for (let i = 0; i < 6; i++) {
    const pier = group("Stone buttress " + i, base);
    pier.rotation.y = (i * TAU) / 6 + PI / 6;
    extrudePolygon(
      pier,
      "Chipped buttress body",
      [
        [-0.105, 0.055],
        [0.105, 0.055],
        [0.137, 0.18],
        [0.112, 0.29],
        [0.082, 0.48],
        [0.015, 0.535],
        [-0.085, 0.49],
        [-0.118, 0.28],
        [-0.14, 0.17],
      ],
      0.082,
      0.018,
      M.stone,
      0,
      0,
      0.39,
    );
    extrudePolygon(
      pier,
      "Raised lower stone shoe",
      [
        [-0.114, 0.05],
        [0.114, 0.05],
        [0.13, 0.15],
        [0.07, 0.205],
        [-0.08, 0.195],
        [-0.13, 0.13],
      ],
      0.055,
      0.012,
      M.stoneEdge,
      0,
      0,
      0.465,
    );
    const carvingZ = 0.482;
    const engraving = [
      [-0.052, 0.205],
      [-0.052, 0.355],
      [0.0, 0.432],
      [0.052, 0.355],
      [0.052, 0.205],
    ];
    for (let j = 0; j < engraving.length - 1; j++) {
      rod(
        pier,
        "Dark carved channel",
        V(engraving[j][0], engraving[j][1], carvingZ),
        V(engraving[j + 1][0], engraving[j + 1][1], carvingZ),
        0.014,
        M.stoneDark,
        4,
        true,
      );
    }
    rod(
      pier,
      "Central carving ridge",
      V(0, 0.235, 0.488),
      V(0, 0.352, 0.488),
      0.011,
      M.stoneEdge,
      4,
      true,
    );
    const mossAngle = i * 1.73;
    const mossPatch = mesh(
      pier,
      "Moss in masonry recess",
      new T.IcosahedronGeometry(0.085, 0),
      M.moss,
      0.135,
      0.135 + 0.045 * Math.sin(mossAngle),
      0.417,
    );
    mossPatch.scale.set(0.45, 1.1, 0.34);
    mossPatch.rotation.z = 0.3 * Math.cos(mossAngle);
  }
  for (let i = 0; i < 10; i++) {
    const angle = (TAU * i) / 10;
    const block = group("Cornice joint " + i, base);
    block.rotation.y = angle;
    box(
      block,
      "Recessed joint",
      0,
      0.662,
      0.527,
      0.018,
      0.087,
      0.021,
      M.stoneDark,
    );
  }
  const frame = group("Crescent assembly");
  cylinder(
    frame,
    "Lower bronze mounting plate",
    0.285,
    0.31,
    0.065,
    0,
    0.785,
    0,
    M.bronze,
    12,
  );
  cylinder(
    frame,
    "Worn mounting rim",
    0.285,
    0.29,
    0.022,
    0,
    0.824,
    0,
    M.bronzeEdge,
    12,
  );
  cylinder(
    frame,
    "Dark socket neck",
    0.175,
    0.23,
    0.14,
    0,
    0.895,
    0,
    M.iron,
    10,
  );
  for (const sign of [-1, 1]) {
    extrudePolygon(
      frame,
      "Socket reinforcement",
      [
        [-0.055, 0.83],
        [0.12, 0.83],
        [0.09, 1.09],
        [0.005, 1.12],
      ],
      0.045,
      0.009,
      M.bronzeDark,
      0,
      0,
      sign * 0.14 - 0.0225,
    );
  }
  const crescentPath = [
    [-0.445, 1.285],
    [-0.405, 1.145],
    [-0.305, 1.045],
    [-0.125, 1.015],
    [0.095, 1.065],
    [0.285, 1.235],
    [0.435, 1.465],
    [0.525, 1.735],
    [0.555, 2.015],
    [0.505, 2.275],
    [0.385, 2.495],
    [0.26, 2.675],
  ];
  function sweep(parent, name, points, width, depth, mat, z = 0, bevel = 0.01) {
    const left = [];
    const right = [];
    for (let i = 0; i < points.length; i++) {
      const previous = points[Math.max(0, i - 1)];
      const next = points[Math.min(points.length - 1, i + 1)];
      const dx = next[0] - previous[0];
      const dy = next[1] - previous[1];
      const length = Math.hypot(dx, dy);
      const nx = -dy / length;
      const ny = dx / length;
      left.push([
        points[i][0] + nx * width * 0.5,
        points[i][1] + ny * width * 0.5,
      ]);
      right.push([
        points[i][0] - nx * width * 0.5,
        points[i][1] - ny * width * 0.5,
      ]);
    }
    const polygon = left.concat(right.reverse());
    return extrudePolygon(
      parent,
      name,
      polygon,
      depth,
      bevel,
      mat,
      0,
      0,
      z - depth * 0.5,
    );
  }
  sweep(
    frame,
    "Massive dark crescent core",
    crescentPath,
    0.172,
    0.19,
    M.iron,
    0,
    0.012,
  );
  for (const sign of [-1, 1]) {
    sweep(
      frame,
      "Aged bronze face reinforcement",
      crescentPath,
      0.106,
      0.026,
      M.bronze,
      sign * 0.104,
      0.006,
    );
  }
  function beamAngle(index) {
    const a = crescentPath[Math.max(0, index - 1)];
    const b = crescentPath[Math.min(crescentPath.length - 1, index + 1)];
    return Math.atan2(b[1] - a[1], b[0] - a[0]) - PI / 2;
  }
  const bindingIndices = [0, 3, 6, 8, 11];
  for (let i = 0; i < bindingIndices.length; i++) {
    const index = bindingIndices[i];
    const point = crescentPath[index];
    const binding = group("Crescent metal binding " + i, frame);
    binding.position.set(point[0], point[1], 0);
    binding.rotation.z = beamAngle(index);
    const endCap = index === 0 || index === crescentPath.length - 1;
    box(
      binding,
      "Metal binding body",
      0,
      0,
      0,
      endCap ? 0.213 : 0.225,
      endCap ? 0.082 : 0.098,
      0.258,
      i % 2 === 0 ? M.bronze : M.ironEdge,
    );
    box(
      binding,
      "Worn binding lip",
      0,
      0.043,
      0,
      0.225,
      0.019,
      0.268,
      M.bronzeEdge,
    );
    if (!endCap) {
      rivet(binding, "Front fastening rivet", 0, 0, 0.138, 0.028);
      rivet(binding, "Rear fastening rivet", 0, 0, -0.138, 0.028);
    }
  }
  const lowerFork = [
    [-0.415, 1.165],
    [-0.305, 1.285],
    [-0.225, 1.445],
    [-0.165, 1.625],
  ];
  sweep(
    frame,
    "Lower auxiliary fork",
    lowerFork,
    0.067,
    0.095,
    M.ironEdge,
    0,
    0.008,
  );
  const forkTip = box(
    frame,
    "Lower fork bronze tip",
    -0.165,
    1.625,
    0,
    0.136,
    0.078,
    0.142,
    M.bronze,
  );
  forkTip.rotation.z = -0.34;
  sweep(
    frame,
    "Outer lower fork reinforcement",
    [
      [-0.445, 1.285],
      [-0.42, 1.175],
      [-0.33, 1.125],
      [-0.24, 1.205],
    ],
    0.064,
    0.038,
    M.ironEdge,
    0.12,
    0.008,
  );
  rivet(frame, "Lower fork front pivot", -0.33, 1.125, 0.151, 0.031);
  rivet(frame, "Lower fork rear pivot", -0.33, 1.125, -0.125, 0.031);
  const cage = group("Crystal cradle");
  const cx = -0.1;
  const cy = 2.13;
  for (const sign of [-1, 1]) {
    const z = sign * 0.105;
    sweep(
      cage,
      "Upper curved crystal stay",
      [
        [0.515, 2.275],
        [0.435, 2.23],
        [0.295, 2.155],
        [0.145, 2.12],
      ],
      0.058,
      0.06,
      M.ironEdge,
      z,
      0.006,
    );
    sweep(
      cage,
      "Lower curved crystal stay",
      [
        [0.525, 1.735],
        [0.455, 1.865],
        [0.35, 1.955],
        [0.13, 1.98],
      ],
      0.066,
      0.071,
      M.iron,
      z,
      0.007,
    );
  }
  function annularBand(
    parent,
    name,
    centerX,
    centerY,
    centerZ,
    radius,
    thickness,
    height,
    segments,
    mat,
  ) {
    const positions = [];
    const inner = radius - thickness * 0.5;
    const outer = radius + thickness * 0.5;
    const bottom = centerY - height * 0.5;
    const top = centerY + height * 0.5;
    function p(r, y, a) {
      return V(centerX + Math.cos(a) * r, y, centerZ + Math.sin(a) * r);
    }
    function tri(a, b, c) {
      positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    }
    function quad(a, b, c, d) {
      tri(a, b, c);
      tri(a, c, d);
    }
    for (let i = 0; i < segments; i++) {
      const a = (TAU * i) / segments;
      const b = (TAU * (i + 1)) / segments;
      const ob0 = p(outer, bottom, a);
      const ob1 = p(outer, bottom, b);
      const ot0 = p(outer, top, a);
      const ot1 = p(outer, top, b);
      const ib0 = p(inner, bottom, a);
      const ib1 = p(inner, bottom, b);
      const it0 = p(inner, top, a);
      const it1 = p(inner, top, b);
      quad(ob0, ot0, ot1, ob1);
      quad(ib0, ib1, it1, it0);
      quad(ot0, it0, it1, ot1);
      quad(ob0, ob1, ib1, ib0);
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute(
      "position",
      new T.Float32BufferAttribute(positions, 3),
    );
    geometry.computeVertexNormals();
    return mesh(parent, name, geometry, mat);
  }
  annularBand(
    cage,
    "Upper bronze rune halo",
    cx,
    2.295,
    0,
    0.292,
    0.045,
    0.077,
    24,
    M.bronze,
  );
  annularBand(
    cage,
    "Upper halo worn rim",
    cx,
    2.337,
    0,
    0.293,
    0.052,
    0.014,
    24,
    M.bronzeEdge,
  );
  annularBand(
    cage,
    "Lower crystal collar",
    cx,
    1.945,
    0,
    0.188,
    0.045,
    0.063,
    16,
    M.bronzeDark,
  );
  annularBand(
    cage,
    "Lower collar highlight",
    cx,
    1.981,
    0,
    0.192,
    0.036,
    0.014,
    16,
    M.bronzeEdge,
  );
  const glyphs = [
    [
      [-0.016, -0.022, 0.014, 0.022],
      [-0.016, 0.022, 0.014, -0.022],
    ],
    [
      [-0.016, -0.022, -0.016, 0.022],
      [-0.016, 0.022, 0.015, 0.003],
      [0.015, 0.003, -0.016, -0.012],
    ],
    [
      [-0.018, 0.018, 0.017, 0.018],
      [0.017, 0.018, -0.015, -0.02],
    ],
    [
      [-0.018, 0.02, 0.0, -0.02],
      [0.0, -0.02, 0.018, 0.02],
    ],
    [
      [0.0, -0.022, 0.0, 0.022],
      [-0.017, 0.006, 0.017, 0.006],
    ],
    [
      [-0.018, -0.02, 0.012, 0.0],
      [0.012, 0.0, -0.014, 0.022],
    ],
  ];
  for (let i = 0; i < 12; i++) {
    const a = (TAU * i) / 12;
    const rune = group("Halo glyph " + i, cage);
    rune.position.set(cx + Math.sin(a) * 0.316, 2.295, Math.cos(a) * 0.316);
    rune.rotation.y = a;
    const glyph = glyphs[i % glyphs.length];
    for (let j = 0; j < glyph.length; j++) {
      const stroke = glyph[j];
      rod(
        rune,
        "Rune stroke " + j,
        V(stroke[0], stroke[1], 0.001),
        V(stroke[2], stroke[3], 0.001),
        0.0045,
        M.bronzeDark,
        3,
        true,
      );
    }
  }
  for (let i = 0; i < 3; i++) {
    const claw = group("Crystal claw " + i, cage);
    claw.position.set(cx, 0, 0);
    claw.rotation.y = (TAU * i) / 3 + PI / 3;
    const points = [
      [-0.043, 1.81],
      [0.035, 1.838],
      [0.055, 1.965],
      [0.025, 2.085],
      [0.004, 2.125],
      [-0.021, 2.07],
      [-0.043, 1.97],
    ];
    const object = extrudePolygon(
      claw,
      "Tapered bronze retaining claw",
      points,
      0.065,
      0.009,
      M.bronze,
      0,
      0,
      0.154,
    );
    object.rotation.x = 0.025;
    rod(
      claw,
      "Worn claw ridge",
      V(0, 1.865, 0.226),
      V(0, 2.075, 0.226),
      0.01,
      M.bronzeEdge,
      4,
      true,
    );
  }
  const gem = group("Arcane focus");
  const levels = [
    { y: -0.43, r: 0.0, twist: 0.0 },
    { y: -0.245, r: 0.128, twist: 0.045 },
    { y: -0.095, r: 0.169, twist: 0.0 },
    { y: 0.145, r: 0.164, twist: 0.035 },
    { y: 0.29, r: 0.108, twist: 0.0 },
    { y: 0.435, r: 0.0, twist: 0.0 },
  ];
  const crystalSides = 6;
  function crystalPoint(level, index) {
    const data = levels[level];
    const angle = (TAU * index) / crystalSides + 0.15 + data.twist;
    const radius = data.r * (1 + 0.035 * Math.sin(index * 2.17 + level));
    return V(
      cx + radius * Math.cos(angle),
      cy + data.y,
      radius * Math.sin(angle),
    );
  }
  const crystalPositions = [];
  const crystalGroups = [];
  function crystalTriangle(a, b, c, materialIndex) {
    const start = crystalPositions.length / 3;
    crystalPositions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    crystalGroups.push({ start, count: 3, materialIndex });
  }
  for (let j = 0; j < levels.length - 1; j++) {
    for (let i = 0; i < crystalSides; i++) {
      const next = (i + 1) % crystalSides;
      const a = crystalPoint(j, i);
      const b = crystalPoint(j, next);
      const c = crystalPoint(j + 1, next);
      const d = crystalPoint(j + 1, i);
      let facetA = (i + j) % 3;
      let facetB = (i + j + 1) % 3;
      if (i === 1 && j >= 2) {
        facetA = 3;
      }
      if (i === 2 && j === 2) {
        facetB = 3;
      }
      if (levels[j].r > 0) {
        crystalTriangle(a, c, b, facetA);
      }
      if (levels[j + 1].r > 0) {
        crystalTriangle(a, d, c, facetB);
      }
    }
  }
  const crystalGeometry = new T.BufferGeometry();
  crystalGeometry.setAttribute(
    "position",
    new T.Float32BufferAttribute(crystalPositions, 3),
  );
  crystalGeometry.computeVertexNormals();
  for (const entry of crystalGroups) {
    crystalGeometry.addGroup(entry.start, entry.count, entry.materialIndex);
  }
  const crystalBody = mesh(
    gem,
    "Faceted blue violet crystal",
    crystalGeometry,
    M.crystal,
  );
  crystalBody.castShadow = false;
  function expandedCrystalPoint(level, index) {
    const p = crystalPoint(level, index);
    p.x = cx + (p.x - cx) * 1.008;
    p.z *= 1.008;
    return p;
  }
  for (let i = 0; i < crystalSides; i++) {
    for (let j = 0; j < levels.length - 1; j++) {
      const a = expandedCrystalPoint(j, i);
      const b = expandedCrystalPoint(j + 1, i);
      const bright = (i + j) % 3 !== 0;
      const seam = rod(
        gem,
        "Luminous longitudinal crystal seam",
        a,
        b,
        bright ? 0.0045 : 0.003,
        bright ? M.vein : M.veinSoft,
        3,
        true,
      );
      if (seam) {
        seam.castShadow = false;
        seam.receiveShadow = false;
      }
    }
  }
  for (let i = 0; i < crystalSides; i += 2) {
    const next = (i + 1) % crystalSides;
    const seam = rod(
      gem,
      "Diagonal magical crystal vein",
      expandedCrystalPoint(2, i),
      expandedCrystalPoint(3, next),
      0.0045,
      M.vein,
      3,
      true,
    );
    if (seam) {
      seam.castShadow = false;
      seam.receiveShadow = false;
    }
  }
  for (const i of [1, 3, 5]) {
    const p = expandedCrystalPoint(3, i);
    const junction = mesh(
      gem,
      "Arcane facet junction",
      new T.IcosahedronGeometry(0.011, 0),
      M.vein,
      p.x,
      p.y,
      p.z,
    );
    junction.castShadow = false;
    junction.receiveShadow = false;
  }
  const muzzle = new T.Object3D();
  muzzle.name = "Muzzle";
  muzzle.position.set(cx, cy, 0);
  muzzle.userData = { role: "magic-vfx-anchor" };
  root.add(muzzle);
  root.updateMatrixWorld(true);
  const initialBounds = new T.Box3().setFromObject(root, true);
  const groundOffset = -initialBounds.min.y;
  if (Math.abs(groundOffset) > 0.0000001) {
    for (const child of root.children) {
      child.position.y += groundOffset;
    }
  }
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  root.scale.set(1, 1, 1);
  root.updateMatrixWorld(true);
  let triangleCount = 0;
  let meshCount = 0;
  let anchorCount = 0;
  root.traverse((object) => {
    if (object.isMesh) {
      meshCount++;
      const geometry = object.geometry;
      if (geometry.index) {
        triangleCount += geometry.index.count / 3;
      } else {
        triangleCount += geometry.attributes.position.count / 3;
      }
    }
    if (object.name === "Muzzle") {
      anchorCount++;
    }
  });
  const bounds = new T.Box3().setFromObject(root, true);
  root.userData.geometryStats = {
    triangles: triangleCount,
    meshes: meshCount,
    targetTrianglesMin: 2000,
    targetTrianglesMax: 6000,
    withinTriangleBudget: triangleCount >= 2000 && triangleCount <= 6000,
    boundsMin: bounds.min.toArray(),
    boundsMax: bounds.max.toArray(),
    size: bounds.getSize(new T.Vector3()).toArray(),
    muzzleCount: anchorCount,
    muzzlePosition: muzzle.getWorldPosition(new T.Vector3()).toArray(),
    groundY: bounds.min.y,
  };
  return root;
}

// The common workshop and the first four casts for the globe study. Units here are local to the model.
// Forward along X, radial up along Y. Brass, blued steel and lamp are shared
// with the lighthouse and wheel.
import { standards, basilica } from 'virtual:encounters';
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const pi = Math.PI,
  tau = 2 * pi;
const V = (...p) => new T.Vector3(...p);
const sides = [-1, 1];
const up = V(0, 1, 0);
export function bench({ workshop, metal, oakGrain, stipple }) {
  const tools = workshop();
  const { mesh, brass, bronze, iron, dark } = tools;
  const texture = oakGrain();
  const wood = metal(0xa26538, 0.24, 0.45, 0.22, { map: texture, roughnessMap: texture });
  const red = metal(0x8b2427, 0.43, 0.31, 0.51);
  const black = metal(0x34363b, 0.7, 0.38, 0.21);
  const rope = metal(0xae7f51, 0.28, 0.55, 0.06);
  const flax = stipple();
  const cloth = metal(0xe2c591, 0.1, 0.61, 0.07, { map: flax, bumpMap: flax, bumpScale: 0.15 });
  function box(p, d, finish, bevel = 0) {
    return mesh(
      bevel ? new RoundedBoxGeometry(...d, 1, bevel) : new T.BoxGeometry(...d),
      finish,
      ...p,
    );
  }
  function bead(p, scale, finish, n = 12) {
    const m = mesh(new T.SphereGeometry(1, n, Math.max(5, Math.floor(n * 0.63))), finish, ...p);
    m.scale.set(...scale);
    return m;
  }
  function taper(a, b, ra, rb, finish = brass, n = 16) {
    const A = V(...a),
      B = V(...b);
    const obj = mesh(new T.CylinderGeometry(rb, ra, A.distanceTo(B), n), finish);
    obj.position.lerpVectors(A, B, 0.5);
    obj.quaternion.setFromUnitVectors(up, B.sub(A).normalize());
    return obj;
  }
  const rod = (a, b, r, finish = brass, n = 10) => taper(a, b, r, r, finish, n);
  function spar(a, b, w, d, finish, bevel = 0.002) {
    const A = V(...a),
      B = V(...b);
    const obj = box(A.clone().lerp(B, 0.5).toArray(), [w, A.distanceTo(B), d], finish, bevel);
    obj.quaternion.setFromUnitVectors(up, B.sub(A).normalize());
    return obj;
  }
  function wire(points, r, finish = brass, steps = 16, segments = 6) {
    return mesh(
      new T.TubeGeometry(new T.CatmullRomCurve3(points.map((p) => V(...p))), steps, r, segments),
      finish,
    );
  }
  function hoop(p, r, gauge, finish = brass, axis = 'z', n = 36) {
    const m = mesh(new T.TorusGeometry(r, gauge, 7, n), finish, ...p);
    if (axis === 'x') m.rotation.y = pi / 2;
    if (axis === 'y') m.rotation.x = pi / 2;
    return m;
  }
  function lathe(x, y, z, profile, mat, axis = 'y', n = 40) {
    const m = mesh(
      new T.LatheGeometry(
        profile.map(([r, t]) => new T.Vector2(r, t)),
        n,
      ),
      mat,
      x,
      y,
      z,
    );
    if (axis === 'z') m.rotation.x = pi / 2;
    if (axis === 'x') m.rotation.z = -pi / 2;
    return m;
  }
  function sheet(rows, cols, fn, mat, flip = false) {
    const coords = [],
      uv = [],
      indices = [];
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        const s = i / cols,
          t = j / rows;
        coords.push(...fn(s, t));
        uv.push(s, t);
        if (i && j) {
          const d = j * (cols + 1) + i,
            a = d - cols - 2,
            b = a + 1,
            c = d - 1;
          indices.push(...(flip ? [a, c, b, b, c, d] : [a, b, c, b, d, c]));
        }
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(coords, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(indices);
    g.computeVertexNormals();
    return mesh(g, mat);
  }
  function plaque(points, width, z, mat, edge = 0.003) {
    const shape = new T.Shape(points.map((p) => new T.Vector2(...p)));
    const geo = new T.ExtrudeGeometry(shape, {
      depth: width,
      bevelEnabled: edge > 0,
      bevelSize: edge,
      bevelThickness: edge,
      bevelSegments: 2,
    });
    return mesh(geo, mat, 0, 0, z - width / 2);
  }
  return {
    ...tools,
    metal,
    wood,
    red,
    black,
    rope,
    cloth,
    box,
    bead,
    taper,
    rod,
    spar,
    wire,
    hoop,
    lathe,
    sheet,
    plaque,
  };
}

export function castStudy(name, tools) {
  const kit = bench(tools);
  if (name === 'standards') return standards(kit);
  if (name === 'church' || name === 'mosque') return basilica(kit, name === 'mosque');
  if (name === 'salt') return caravan(kit, true);
  const factory = { engine: engine, sakman: sakman, pump: pump, caravan: caravan }[name];
  if (!factory) throw Error('Unknown miniature ' + name);
  return factory(kit);
}

// The 4-4-0. Engine only. The crankpins share a throw below the wheel centers.
function engine(k) {
  const {
    root,
    brass,
    bronze,
    dark,
    black,
    red,
    steel,
    iron,
    wood,
    box,
    ball,
    bead,
    metal,
    rod,
    taper,
    wire,
    hoop,
    lathe,
    spar,
    sheet,
  } = k;
  root.name = 'Steam locomotive';
  const glass = metal(0xffdf99, 0.24, 0.2, 0.2, { emissive: 0xffac42, emissiveIntensity: 0.42 });
  // A broad blued finish keeps the cylinder legible when the key glances off it.
  black.color.setHex(0x53535a);
  black.roughness = 0.47;
  black.metalness = 0.58;
  const driver = 0.173,
    leading = 0.076,
    axleZ = 0.144,
    boiler = 0.407;
  for (const [x, r, count] of [
    [-0.464, leading, 9],
    [-0.29, leading, 9],
    [-0.014, driver, 16],
    [0.36, driver, 16],
  ]) {
    rod([x, r, -axleZ], [x, r, axleZ], 0.018, iron);
    for (const s of sides) {
      const z = s * axleZ;
      const tire = lathe(
        x,
        r,
        z,
        [
          [r * 0.865, -0.016],
          [r * 0.985, -0.016],
          [r, -0.012],
          [r, 0.012],
          [r * 0.985, 0.016],
          [r * 0.865, 0.016],
          [r * 0.865, -0.016],
        ],
        steel,
        'z',
        48,
      );
      tire.material.side = T.DoubleSide;
      hoop([x, r, z + s * 0.016], r * 0.919, r * 0.052, brass, 'z', 48);
      for (let i = 0; i < count; i++) {
        const a = (tau * i) / count,
          dx = Math.cos(a) * r,
          dy = Math.sin(a) * r;
        taper(
          [x + 0.12 * dx, r + 0.12 * dy, z],
          [x + 0.89 * dx, r + 0.89 * dy, z],
          r * 0.061,
          r * 0.035,
          brass,
          7,
        );
      }
      rod([x, r, z - 0.019], [x, r, z + 0.019], r * 0.226, bronze, 24);
      rod([x, r, z + s * 0.019], [x, r, z + s * 0.029], r * 0.17, brass, 24);
      ball(0.01, x, r, z + 0.03 * s, bronze);
      hoop([x, r, z + s * 0.022], r * 0.197, 0.0035);
      if (r === driver) {
        spar([x, r - 0.009, z], [x, r - 0.11, z], 0.022, 0.026, bronze);
        rod([x, r - 0.107, z + s * 0.008], [x, r - 0.107, z + s * 0.054], 0.016, brass, 14);
        rod([x, r - 0.107, z + s * 0.052], [x, r - 0.107, z + s * 0.059], 0.01, steel, 8);
      }
    }
  }
  for (const side of sides) {
    const z = side * 0.184;
    box([0.173, 0.066, z], [0.387, 0.014, 0.015], brass, 0.0035);
    spar([-0.314, 0.205, z], [-0.014, 0.066, z], 0.014, 0.013, brass);
    box([0.01, 0.262, side * 0.082], [1.053, 0.098, 0.033], iron, 0.007);
    box([0.028, 0.33, side * 0.092], [1.072, 0.022, 0.074], black, 0.004);
    box([-0.33, 0.208, 0.124 * side], [0.157, 0.071, 0.085], bronze, 0.009);
    for (const x of [-0.39, -0.277])
      box([x, 0.209, side * 0.125], [0.011, 0.076, 0.086], brass, 0.002);
    ball(0.013, -0.314, 0.205, z, brass);
    rod([-0.396, 0.079, 0.092 * side], [-0.396, 0.215, 0.092 * side], 0.013, steel);
    wire(
      [
        [-0.361, 0.23, side * 0.149],
        [-0.361, 0.272, side * 0.157],
        [-0.25, 0.286, side * 0.139],
        [-0.213, 0.34, side * 0.102],
      ],
      0.007,
      brass,
    );
    box([0.035, 0.342, 0.129 * side], [0.83, 0.01, 0.009], brass);
  }
  // Boiler bands, steam dome, piping and turned smokebox door.
  rod([-0.484, boiler, 0], [0.304, boiler, 0], 0.116, black, 52);
  rod([-0.501, boiler, 0], [-0.349, boiler, 0], 0.12, iron, 48);
  for (const x of [-0.487, -0.345, -0.191, -0.042, 0.113, 0.237])
    rod([x - 0.005, boiler, 0], [x + 0.005, boiler, 0], 0.122, brass, 48);
  rod([-0.517, boiler, 0], [-0.5, boiler, 0], 0.1, steel, 44);
  hoop([-0.518, boiler, 0], 0.094, 0.003, bronze, 'x');
  rod([-0.536, boiler, 0], [-0.515, boiler, 0], 0.018, brass);
  for (let i = 0; i < 12; i++)
    ball(
      0.005,
      -0.505,
      boiler + 0.109 * Math.cos((tau * i) / 12),
      0.109 * Math.sin((tau * i) / 12),
      bronze,
    );
  rod([-0.539, boiler, 0], [-0.524, boiler, 0.08], 0.0036);
  for (const s of sides) {
    for (const x of [-0.425, -0.262, -0.1, 0.065, 0.21])
      rod([x, 0.474, s * 0.083], [x, 0.506, s * 0.11], 0.004);
    rod([-0.446, 0.506, s * 0.11], [0.263, 0.506, s * 0.11], 0.0048);
  }
  const stack = lathe(
    -0.37,
    0.51,
    0,
    [
      [0.05, 0],
      [0.05, 0.016],
      [0.04, 0.023],
      [0.04, 0.075],
      [0.113, 0.228],
      [0.113, 0.257],
      [0.104, 0.257],
      [0.104, 0.229],
      [0.033, 0.078],
      [0, 0.078],
    ],
    black,
  );
  stack.material.side = T.DoubleSide;
  lathe(
    -0.37,
    0.735,
    0,
    [
      [0.11, 0],
      [0.115, 0],
      [0.115, 0.024],
      [0.11, 0.024],
    ],
    brass,
  );
  hoop([-0.37, 0.768, 0], 0.112, 0.0038, bronze, 'y');
  hoop([-0.37, 0.533, 0], 0.045, 0.004, brass, 'y');
  lathe(
    0.063,
    0.514,
    0,
    [
      [0.077, 0],
      [0.081, 0.015],
      [0.061, 0.022],
      [0.06, 0.079],
      [0.068, 0.088],
      [0.068, 0.095],
      [0.049, 0.1],
      [0.033, 0.116],
      [0, 0.116],
    ],
    brass,
  );
  ball(0.015, 0.063, 0.639, 0, brass);
  hoop([0.063, 0.606, 0], 0.068, 0.004, bronze, 'y');
  // Bell under its little brass yoke.
  wire(
    [
      [-0.16, 0.52, -0.048],
      [-0.16, 0.596, -0.04],
      [-0.16, 0.606, 0],
      [-0.16, 0.596, 0.04],
      [-0.16, 0.52, 0.048],
    ],
    0.005,
    bronze,
    18,
  );
  lathe(
    -0.16,
    0.544,
    0,
    [
      [0, 0],
      [0.039, 0],
      [0.039, 0.005],
      [0.025, 0.014],
      [0.018, 0.042],
      [0.009, 0.049],
      [0.005, 0.062],
      [0, 0.062],
    ],
    brass,
  );
  ball(0.008, -0.16, 0.539, 0, brass);
  box([-0.514, 0.55, 0], [0.071, 0.083, 0.091], bronze, 0.006);
  for (const y of [0.504, 0.597]) box([-0.514, y, 0], [0.083, 0.009, 0.107], brass, 0.002);
  rod([-0.559, 0.552, 0], [-0.544, 0.552, 0], 0.038, dark, 28);
  hoop([-0.558, 0.552, 0], 0.036, 0.004, brass, 'x');
  bead([-0.56, 0.552, 0], [0.009, 0.032, 0.032], glass, 18);
  ball(0.012, -0.514, 0.61, 0, brass);

  // A hollow cab with framed windows, timber boards and a rolled steel roof.
  box([0.412, 0.378, 0], [0.368, 0.032, 0.358], iron, 0.005);
  for (const s of sides) {
    const z = 0.164 * s;
    box([0.412, 0.435, z], [0.336, 0.099, 0.019], red, 0.003);
    for (let i = 1; i < 10; i++)
      box([0.245 + 0.033 * i, 0.434, z + 0.01 * s], [0.002, 0.082, 0.002], bronze);
    for (const x of [0.249, 0.414, 0.576]) {
      box([x, 0.581, z], [0.021, 0.21, 0.024], red, 0.004);
      box([x, 0.583, z + 0.012 * s], [0.006, 0.171, 0.005], brass);
    }
    for (const y of [0.39, 0.486, 0.661]) box([0.413, y, z], [0.35, 0.01, 0.025], brass, 0.002);
    for (const x of [0.249, 0.576]) {
      box([x, 0.573, s * 0.04], [0.021, 0.187, 0.014], red);
      box([x, 0.462, s * 0.081], [0.022, 0.14, 0.157], red);
      box([x, 0.537, s * 0.081], [0.026, 0.008, 0.158], brass);
    }
  }
  box([0.414, 0.665, 0], [0.361, 0.028, 0.358], red, 0.004);
  for (const s of sides)
    for (let j = 0; j < 6; j++) ball(0.0038, 0.261 + 0.06 * j, 0.4, s * 0.177, brass);
  const roof = black.clone();
  roof.side = T.DoubleSide;
  sheet(
    18,
    3,
    (u, v) => [0.201 + 0.422 * u, 0.681 + 0.033 * Math.sin(pi * v), 0.41 * (v - 0.5)],
    roof,
    true,
  );
  for (const edge of [-0.205, 0.205])
    rod([0.201, 0.681, edge], [0.623, 0.681, edge], 0.004, bronze);
  for (const x of [0.201, 0.623])
    wire(
      [
        [x, 0.681, -0.205],
        [x, 0.704, -0.105],
        [x, 0.714, 0],
        [x, 0.704, 0.105],
        [x, 0.681, 0.205],
      ],
      0.005,
      bronze,
    );
  // Slats flare down to a shallow V. The bars leave air between the pilot and wheels.
  box([-0.539, 0.224, 0], [0.078, 0.044, 0.37], steel, 0.005);
  for (const s of sides) {
    spar([-0.539, 0.243, s * 0.146], [-0.472, 0.349, s * 0.081], 0.013, 0.013, brass);
    rod([-0.737, 0.024, 0], [-0.605, 0.024, s * 0.193], 0.009, brass);
  }
  for (let i = -6; i <= 6; i++) {
    const u = i / 6;
    spar(
      [-0.56, 0.203, 0.149 * u],
      [-0.737 + 0.132 * Math.abs(u), 0.024, 0.193 * u],
      0.011,
      0.009,
      bronze,
    );
  }
  for (let i = -2; i <= 2; i++) ball(0.006, -0.58, 0.224, 0.075 * i, brass);
  return root;
}

// The CHamoru sailing canoe. Two pointed ends, one short float, two crossbeams.
// The mat is a curved surface with seams running parallel to the yard.
function matWeave() {
  const width = 512,
    p = new Uint8Array(width * width * 4);
  for (let y = 0; y < width; y++)
    for (let x = 0; x < width; x++) {
      const over = ((x >> 2) + (y >> 2)) % 2 === 0;
      const strand = over ? x : y;
      const strip = Math.sin((tau * strand) / 4);
      const shade =
        195 +
        33 * strip +
        19 * Math.cos((tau * x) / 64) +
        9 * Math.sin((tau * x) / 16) +
        6 * Math.sin((tau * y) / 32) -
        (x % 64 < 3 ? 49 : 0);
      const t = Math.max(10, Math.min(255, shade));
      p.set([t, t, t, 255], 4 * (width * y + x));
    }
  const tex = new T.DataTexture(p, width, width);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.magFilter = T.LinearFilter;
  tex.anisotropy = 8;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}
function sakman(k) {
  const { root, wood, brass, bronze, oak, rope, dark, box, rod, wire, sheet, metal, hoop } = k;
  root.name = 'CHamoru sakman';
  const fiber = matWeave();
  const sail = metal(0xf1cd8e, 0.14, 0.57, 0.14, {
    side: T.DoubleSide,
    map: fiber,
    bumpMap: fiber,
    bumpScale: 0.22,
  });
  const trim = metal(0xd79847, 0.53, 0.43);
  const hull = wood.clone();
  hull.side = T.DoubleSide;
  hull.color.setHex(0xb5693f);
  const gunwale = (u) => 0.095 + 0.12 * Math.pow(u, 6);
  function side(u, f, sign) {
    const beam = 0.09 * Math.pow(Math.max(0, 1 - u * u), 0.77);
    return [
      0.72 * u,
      gunwale(u) - 0.163 * Math.sqrt(Math.max(0, 1 - u * u)) * (1 - f),
      sign * beam * Math.pow(f, sign > 0 ? 0.47 : 0.87),
    ];
  }
  for (const sign of sides) {
    sheet(10, 64, (u, t) => side(2 * u - 1, t, sign), hull, sign < 0);
    for (const [t, r, mat] of [
      [1, 0.007, trim],
      [0.84, 0.003, bronze],
    ]) {
      wire(
        Array.from({ length: 25 }, (_, j) => side(j / 12 - 1, t, sign)),
        r,
        mat,
        54,
      );
    }
    const tip = [sign * 0.72, 0.215, 0];
    rod([sign * 0.56, 0.104, 0], tip, 0.007, bronze);
    wire([[sign * 0.535, 0.118, 0], [sign * 0.624, 0.15, 0], tip], 0.005, wood);
  }
  for (let j = -5; j <= 5; j++) {
    const x = j * 0.103;
    const beam = side(x / 0.72, 1, 1)[2];
    rod([x, gunwale(x / 0.72) - 0.01, -beam], [x, gunwale(x / 0.72) - 0.01, beam], 0.005, wood);
  }
  // Solid hardwood float, splayed lashings and the slatted platform.
  sheet(
    16,
    40,
    (t, u) => {
      const a = tau * u,
        f = t * 2 - 1,
        r = 0.024 * Math.sqrt(1 - f * f);
      return [-0.042 + 0.334 * f, 0.005 + 0.028 * f ** 4 + r * Math.cos(a), 0.38 + r * Math.sin(a)];
    },
    hull,
  );
  for (const x of [-0.238, 0.164]) {
    rod([x, 0.113, -0.095], [x, 0.105, 0.377], 0.015, wood);
    for (const z of [-0.065, 0.062, 0.287, 0.365]) {
      for (const dx of [-0.005, 0.004])
        hoop([x, 0.111 - z * 0.021, z + dx], 0.016, 0.0029, trim, 'z', 16);
    }
    for (const sign of sides) {
      const foot = [x + sign * 0.038, 0.022, 0.38];
      rod(foot, [x, 0.105, 0.36], 0.007, bronze);
      rod(foot, [x, 0.106, 0.292], 0.005, wood);
      hoop([foot[0], 0.01, 0.38], 0.025, 0.0038, trim, 'x', 18);
    }
  }
  for (let j = 0; j < 10; j++)
    box([-0.208 + 0.038 * j, 0.131, 0.073], [0.035, 0.011, 0.228], j % 3 ? wood : oak, 0.002);
  for (const z of [-0.035, 0.165]) rod([-0.223, 0.138, z], [0.159, 0.138, z], 0.0029, rope);
  // Mast, yard and boom. The cloth bows out between all three edges.
  const top = V(-0.145, 0.946, -0.009),
    tack = V(0.54, 0.168, -0.01),
    clew = V(-0.536, 0.192, -0.008);
  const corner = [0.576, 0.127, -0.01];
  rod([-0.041, 0.072, 0.018], [-0.041, 1.056, 0.018], 0.011, wood);
  rod([-0.192, 1.005, -0.009], corner, 0.011, wood);
  rod([-0.571, 0.192, -0.008], [0.548, 0.168, -0.01], 0.01, wood);
  for (const y of [0.148, 0.162, 0.81, 0.825, 1.05])
    hoop([-0.041, y, 0.018], 0.011, 0.0029, brass, 'y', 16);
  for (const p of [
    [-0.041, 1.056, 0.018],
    [-0.192, 1.005, -0.009],
  ])
    k.ball(0.011, ...p, brass);
  const curved = (s, t) => {
    const p = top
      .clone()
      .multiplyScalar(t)
      .addScaledVector(clew, (1 - s) * (1 - t))
      .addScaledVector(tack, s * (1 - t));
    p.z += 0.116 * 4 * s * (1 - s) * Math.sin(pi * t);
    p.x += 0.058 * (1 - s) * Math.sin(pi * t);
    return p;
  };
  const panel = sheet(36, 42, (s, t) => curved(s, t).toArray(), sail);
  const { uv, position } = panel.geometry.attributes;
  for (let i = 0; i < uv.count; i++) {
    const x = position.getX(i),
      y = position.getY(i);
    uv.setXY(i, 0.94 * (0.754 * x + 0.66 * y), 0.94 * (-0.66 * x + 0.754 * y));
  }
  for (let j = 1; j < 9; j++) {
    const f = j / 9;
    const seam = Array.from({ length: 17 }, (_, l) => {
      const t = (l * f) / 16;
      const p = curved((f - t) / (1 - t), t);
      p.z += 0.0026;
      return p.toArray();
    });
    wire(seam, 0.0021, trim, 28, 6);
  }
  wire(
    Array.from({ length: 14 }, (_, i) => curved(0, i / 13).toArray()),
    0.0035,
    rope,
    27,
  );
  for (let j = 1; j < 14; j++) {
    const p = top.clone().lerp(tack, j / 14);
    const m = hoop(p.toArray(), 0.012, 0.0024, rope, 'y', 14);
    m.quaternion.setFromUnitVectors(up, tack.clone().sub(top).normalize());
    hoop(
      [-0.536 + (j * 1.074) / 14, 0.192 - (0.024 * j) / 14, -0.01],
      0.011,
      0.0023,
      rope,
      'x',
      12,
    );
  }
  rod([-0.041, 0.915, 0.018], [0.635, 0.152, 0], 0.0024, dark);
  rod([-0.041, 0.86, 0.018], [-0.604, 0.151, 0], 0.0024, rope);
  rod([-0.528, 0.192, -0.008], [-0.55, 0.12, 0.054], 0.004, rope);
  for (const z of [-0.034, 0, 0.03]) rod([0.533, 0.186, -0.01], [0.573, 0.126, z], 0.003, trim);
  return root;
}

// A brass walking beam, an enamel cheek on the horsehead and a pair of
// pitmans. The polished rod is tangent to the arc about the top bearing.
function pump(k) {
  const { root, brass, bronze, iron, steel, black, red, box, ball, hoop, rod, wire, plaque, spar } =
    k;
  root.name = 'Pumpjack';
  brass.roughness = 0.42;
  const cable = k.metal(0xc09658, 0.54, 0.43);
  const well = 0.456,
    fulcrum = 0.659;
  const beamY = (x) => fulcrum + 0.362 * x;
  for (const s of sides) {
    const z = s * 0.132;
    box([-0.014, 0.023, z], [1.035, 0.047, 0.046], bronze, 0.006);
    box([-0.015, 0.044, z], [1.043, 0.009, 0.059], brass, 0.003);
    for (const x of [-0.493, -0.3, -0.212, 0.201, 0.457])
      rod([x, 0.045, z], [x, 0.061, z], 0.012, brass, 6);
    for (const side of sides) {
      const a = [side * 0.193, 0.063, z],
        b = [side * 0.029, 0.599, s * 0.048];
      spar(a, b, 0.045, 0.048, brass, 0.005);
      spar(
        [a[0], 0.078, z + s * 0.024],
        [b[0], 0.59, s * 0.023 + b[2]],
        0.019,
        0.006,
        bronze,
        0.001,
      );
      box([side * 0.193, 0.063, z], [0.086, 0.034, 0.075], brass, 0.004);
    }
    box([0, 0.304, s * 0.095], [0.24, 0.028, 0.031], brass, 0.003);
    box([s * 0.19, 0.067, 0], [0.042, 0.038, 0.275], bronze, 0.004);
    box([s * 0.12, 0.304, 0], [0.028, 0.027, 0.187], bronze, 0.003);
    box([s * 0.472, 0.037, 0], [0.08, 0.037, 0.255], brass, 0.003);
  }
  box([0, 0.6, 0], [0.163, 0.03, 0.207], brass, 0.003);
  for (const s of sides) {
    box([0, 0.627, 0.074 * s], [0.095, 0.048, 0.036], steel, 0.006);
    rod([0, fulcrum, 0.057 * s], [0, fulcrum, 0.104 * s], 0.05, black, 32);
    rod([0, fulcrum, 0.1 * s], [0, fulcrum, 0.117 * s], 0.032, brass, 24);
    rod([0, fulcrum, 0.114 * s], [0, fulcrum, 0.124 * s], 0.02, bronze, 8);
    for (const x of [-0.064, 0.064]) ball(0.009, x, 0.619, 0.072 * s, brass);
  }
  // Long web between rolled upper and lower flanges, with two lifting eyes.
  const tail = -0.435,
    end = 0.378;
  spar([tail, beamY(tail), 0], [end, beamY(end), 0], 0.064, 0.039, brass, 0.004);
  for (const side of sides)
    spar(
      [tail - 0.014, beamY(tail) - 0.005 + 0.037 * side, 0],
      [end, beamY(end) + 0.037 * side, 0],
      0.012,
      0.096,
      brass,
    );
  for (const x of [-0.262, 0.222]) {
    wire(
      [
        [-0.041, 0],
        [-0.025, 0.027],
        [0.01, 0.032],
        [0.038, 0.02],
        [0.048, 0],
      ].map(([t, h]) => [t + x, beamY(x + t) + 0.041 + h, 0]),
      0.0046,
      bronze,
    );
  }
  const arc = (r, a) => [Math.cos(a) * r, fulcrum + Math.sin(a) * r];
  function cheek(inset) {
    const a = -0.35 + inset * 2,
      b = 0.685 - inset * 2;
    const points = [];
    for (let i = 0; i <= 25; i++) points.push(arc(well - inset, a + ((b - a) * i) / 25));
    points.push(
      [0.301 + inset, 0.934 - inset],
      [0.326 + inset, 0.753],
      [0.383 + inset, 0.515 + inset],
    );
    return points;
  }
  plaque(cheek(0), 0.083, 0, brass, 0.005);
  for (const s of sides) {
    plaque(cheek(0.012), 0.006, s * 0.046, red, 0.0015);
    wire(
      Array.from({ length: 19 }, (_, j) => [...arc(well + 0.006, j * 0.032), s * 0.029]),
      0.004,
      cable,
    );
    rod([well + 0.006, fulcrum, 0.029 * s], [well + 0.006, 0.395, 0.029 * s], 0.004, cable);
  }
  box([well + 0.006, 0.39, 0], [0.056, 0.024, 0.102], steel, 0.004);
  for (const z of [-0.036, 0, 0.036]) ball(0.006, well + 0.034, 0.39, z, brass);
  const x = well + 0.006;
  rod([x, 0.054, 0], [x, 0.391, 0], 0.0065, brass);
  rod([x, 0.058, 0], [x, 0.172, 0], 0.025, steel);
  rod([x, 0.103, -0.056], [x, 0.103, 0.056], 0.014, black);
  for (const y of [0.067, 0.138, 0.162, 0.187, 0.372])
    rod([x, y - 0.006, 0], [x, y + 0.006, 0], y < 0.15 ? 0.038 : 0.018, brass, 12);
  for (const side of sides)
    rod([x, 0.103, side * 0.046], [x, 0.103, side * 0.064], 0.02, bronze, 8);

  // The counterweights travel outside the gear case, on the same throw.
  const shaft = -0.364,
    pin = -0.451;
  box([shaft, 0.136, 0], [0.193, 0.167, 0.132], black, 0.016);
  rod([shaft, 0.214, -0.068], [shaft, 0.214, 0.068], 0.097, black, 32);
  for (const s of sides) {
    const z = 0.105 * s;
    for (let i = 0; i < 8; i++)
      ball(
        0.006,
        shaft + 0.082 * Math.cos((i * pi) / 4),
        0.214 + 0.082 * Math.sin((i * pi) / 4),
        0.069 * s,
      );
    rod([shaft, 0.213, 0.065 * s], [shaft, 0.213, 0.134 * s], 0.066, bronze, 32);
    hoop([shaft, 0.213, 0.134 * s], 0.055, 0.005, brass);
    const fan = [[shaft, 0.213]];
    for (let j = 0; j <= 12; j++) {
      const a = pi * 1.1 + (j * pi * 0.39) / 12;
      fan.push([shaft + 0.14 * Math.cos(a), 0.213 + 0.14 * Math.sin(a)]);
    }
    plaque(fan, 0.023, z * 1.25, brass);
    spar([shaft, 0.213, z * 1.41], [pin, 0.217, z * 1.41], 0.032, 0.021, brass);
    rod([shaft, 0.213, z * 1.31], [shaft, 0.213, z * 1.55], 0.033, brass, 16);
    rod([pin, 0.217, z * 1.33], [pin, 0.217, z * 1.76], 0.019, bronze, 18);
    rod([tail, beamY(tail), 0], [tail, beamY(tail), z * 1.7], 0.027, bronze, 18);
    spar([pin, 0.217, z * 1.56], [tail, beamY(tail), z * 1.56], 0.023, 0.019, brass, 0.004);
    for (const [x, y] of [
      [pin, 0.217],
      [tail, beamY(tail)],
    ]) {
      rod([x, y, z * 1.53], [x, y, z * 1.74], 0.023, brass, 16);
      rod([x, y, z * 1.71], [x, y, z * 1.81], 0.012, steel, 8);
    }
  }
  return root;
}

// Elliptical sections follow a centerline in the animal's sagittal plane.
// The two radii vary independently to carve shoulders, knees, hocks and muzzles.
function sculpt(sheet, profile, finish, n = 12, steps = 4) {
  const line = new T.CatmullRomCurve3(
    profile.map(([x, y, z]) => V(x, y, z)),
    false,
    'catmullrom',
    0.45,
  );
  const radii = new T.CatmullRomCurve3(
    profile.map((p) => V(p[3], p[4], 0)),
    false,
    'catmullrom',
    0.46,
  );
  const sections = (profile.length - 1) * steps;
  const rings = Array.from({ length: sections + 1 }, (_, i) => {
    const t = i / sections,
      d = line.getTangent(t),
      a = V(-d.y, d.x, 0).normalize();
    return { a, b: d.clone().cross(a), c: line.getPoint(t), r: radii.getPoint(t) };
  });
  return sheet(
    sections,
    n,
    (u, t) => {
      const { a, b, c, r } = rings[Math.round(t * sections)],
        theta = tau * u - pi / 2;
      return c
        .clone()
        .addScaledVector(a, Math.cos(theta) * Math.max(0.0001, r.x))
        .addScaledVector(b, Math.sin(theta) * Math.max(0.0001, r.y))
        .toArray();
    },
    finish,
  );
}

function caravan(k, salt = false) {
  const {
    root,
    brass,
    bronze,
    cloth,
    dark,
    red,
    metal,
    rope,
    sheet,
    wire,
    rod,
    bead,
    box,
    ball,
    hoop,
  } = k;
  root.name = salt ? 'Salt caravan' : 'Merchant caravan';
  const cargo = salt ? metal(0xffecd1, 0.07, 0.61, 0.04, { map: cloth.map }) : cloth;
  const hide = metal(0xd7a15a, 0.68, 0.44, 0.18);
  const hoof = metal(0xbc8045, 0.66, 0.48, 0.12);
  const indigo = metal(0x324066, 0.18, 0.5, 0.14, { side: T.DoubleSide });
  const wine = metal(0x902936, 0.23, 0.48, 0.13, { side: T.DoubleSide });
  const leather = metal(0x502d1c, 0.26, 0.44, 0.15);
  const braid = metal(0xf3be63, 0.62, 0.45);
  function camel(cx, cz, pace, blanket) {
    const p = (x, y, z) => [cx + x, y, cz + z];
    const sculptPart = (points, m = hide, n = 12) =>
      sculpt(
        sheet,
        points.map(([x, y, z, a, b]) => [...p(x, y, z), a, b]),
        m,
        n,
      );
    // Rump, belly, single high back under the load, and breast.
    sculptPart(
      [
        [-0.174, 0.304, 0, 0, 0],
        [-0.159, 0.297, 0, 0.051, 0.046],
        [-0.119, 0.3, 0, 0.076, 0.072],
        [-0.063, 0.312, 0, 0.089, 0.077],
        [-0.015, 0.32, 0, 0.098, 0.076],
        [0.036, 0.312, 0, 0.086, 0.076],
        [0.099, 0.29, 0, 0.079, 0.069],
        [0.147, 0.288, 0, 0.054, 0.051],
        [0.166, 0.295, 0, 0.019, 0.021],
        [0.17, 0.297, 0, 0, 0],
      ],
      hide,
      18,
    );
    // The low sweep of the throat rises to a small head and downturned muzzle.
    const lift = pace * 0.007;
    sculptPart(
      [
        [0.088, 0.287, 0, 0.051, 0.044],
        [0.146, 0.283, 0, 0.054, 0.046],
        [0.198, 0.294, 0, 0.043, 0.038],
        [0.237, 0.328, 0, 0.036, 0.03],
        [0.259, 0.375, 0, 0.029, 0.024],
        [0.273, 0.413 + lift, 0, 0.024, 0.022],
        [0.287, 0.431 + lift, 0, 0.023, 0.024],
      ],
      hide,
      16,
    );
    sculptPart(
      [
        [0.258, 0.432 + lift, 0, 0.01, 0.017],
        [0.274, 0.442 + lift, 0, 0.031, 0.029],
        [0.303, 0.443 + lift, 0, 0.034, 0.029],
        [0.329, 0.437 + lift, 0, 0.023, 0.024],
        [0.352, 0.429 + lift, 0, 0.021, 0.023],
        [0.37, 0.422 + lift, 0, 0.015, 0.018],
        [0.375, 0.418 + lift, 0, 0, 0],
      ],
      hide,
      14,
    );
    bead(p(0.337, 0.411 + lift, 0), [0.031, 0.011, 0.019], hoof);
    for (const s of sides) {
      const a = s * pace;
      // Offset the footfalls on the two sides. The lower legs narrow at the fetlock.
      const fore = 0.116 + a * 0.089,
        hind = -0.119 + a * 0.061;
      sculptPart(
        [
          [0.091, 0.307, 0.042 * s, 0.048, 0.032],
          [0.108, 0.247, 0.051 * s, 0.035, 0.025],
          [0.114 + a * 0.018, 0.205, 0.053 * s, 0.022, 0.018],
          [0.113 + a * 0.043, 0.155, 0.054 * s, 0.016, 0.014],
          [0.113 + a * 0.047, 0.133, 0.054 * s, 0.018, 0.015],
          [0.115 + a * 0.054, 0.106, 0.054 * s, 0.014, 0.012],
          [fore - 0.004, 0.043, 0.056 * s, 0.01, 0.01],
          [fore, 0.029, 0.056 * s, 0.013, 0.013],
          [fore + 0.005, 0.014, 0.056 * s, 0.011, 0.011],
        ],
        hide,
        10,
      );
      sculptPart(
        [
          [-0.116, 0.309, 0.041 * s, 0.05, 0.035],
          [-0.121, 0.256, 0.052 * s, 0.046, 0.028],
          [-0.108 + a * 0.008, 0.209, 0.054 * s, 0.031, 0.021],
          [-0.145 + a * 0.032, 0.146, 0.055 * s, 0.018, 0.015],
          [-0.148 + a * 0.037, 0.131, 0.055 * s, 0.014, 0.014],
          [-0.144 + a * 0.041, 0.111, 0.055 * s, 0.012, 0.011],
          [hind - 0.009, 0.044, 0.056 * s, 0.01, 0.009],
          [hind - 0.006, 0.03, 0.056 * s, 0.013, 0.012],
          [hind, 0.015, 0.056 * s, 0.011, 0.012],
        ],
        hide,
        10,
      );
      for (const x of [fore + 0.012, hind + 0.007]) {
        bead(p(x, 0.011, 0.056 * s), [0.025, 0.014, 0.015], hoof, 10);
        bead(p(x + 0.014, 0.009, 0.057 * s), [0.013, 0.01, 0.013], hide, 8);
      }
      // Ears, near-side harness and a ring at the cheek.
      bead(p(0.27, 0.465 + lift, s * 0.022), [0.011, 0.021, 0.007], hide, 10).rotation.z = 0.78;
      bead(p(0.303, 0.453 + lift, s * 0.027), [0.0058, 0.0047, 0.0038], dark, 10);
      bead(p(0.36, 0.431 + lift, s * 0.017), [0.0047, 0.0028, 0.002], dark, 8);
      wire(
        [
          p(0.367, 0.413 + lift, 0.015 * s),
          p(0.35, 0.415 + lift, 0.021 * s),
          p(0.336, 0.417 + lift, 0.021 * s),
        ],
        0.0017,
        leather,
        6,
      );
      wire(
        [
          p(0.27, 0.452 + lift, s * 0.026),
          p(0.304, 0.435 + lift, s * 0.031),
          p(0.336, 0.426 + lift, s * 0.022),
        ],
        0.0036,
        leather,
        8,
      );
      hoop(p(0.309, 0.427 + lift, s * 0.029), 0.009, 0.0024, brass, 'z', 14);
    }
    hoop(p(0.341, 0.433 + lift, 0), 0.023, 0.0038, leather, 'x', 18);
    hoop(p(0.277, 0.437 + lift, 0), 0.031, 0.0038, leather, 'x', 20);
    sculptPart(
      [
        [-0.146, 0.33, 0, 0.011, 0.01],
        [-0.177, 0.294, 0.004, 0.008, 0.007],
        [-0.195, 0.23, 0.013, 0.006, 0.006],
        [-0.22, 0.196, 0.018, 0.01, 0.008],
        [-0.229, 0.17, 0.017, 0, 0],
      ],
      hoof,
      9,
    );
    // The cloth hangs on both flanks. Two strapped bundles sit over the hump.
    const rug = (u, t) =>
      p(
        -0.147 + 0.264 * u,
        0.243 +
          0.173 * Math.sin(pi * t) +
          0.008 * Math.cos(tau * u + 0.4) +
          0.012 * Math.sin(pi * u),
        0.101 * Math.cos(pi * t),
      );
    sheet(22, 14, rug, blanket);
    for (const side of sides) {
      const edge = side === 1 ? 0 : 1;
      wire(
        Array.from({ length: 11 }, (_, i) => rug(i / 10, edge)),
        0.0055,
        braid,
        15,
      );
      wire(
        Array.from({ length: 11 }, (_, i) => rug(i / 10, side === 1 ? 0.024 : 0.976)),
        0.002,
        braid,
        14,
      );
      const z = side * 0.044;
      box(p(-0.014, 0.426, z), [salt ? 0.256 : 0.211, 0.085, 0.099], cargo, salt ? 0.009 : 0.035);
      for (const x of [-0.076, 0.049]) {
        box(p(x, 0.426, z), [0.016, 0.088, 0.103], leather, 0.004);
        wire(
          [
            p(x, 0.46, z),
            p(x, 0.436, side * 0.093),
            p(x, 0.385, side * 0.093),
            p(x, 0.316, side * 0.101),
            p(x, 0.265, side * 0.104),
          ],
          0.0054,
          leather,
          15,
        );
        box(p(x, 0.294, 0.105 * side), [0.026, 0.031, 0.006], brass, 0.002);
        box(p(x, 0.294, 0.109 * side), [0.014, 0.019, 0.005], leather);
      }
      wire(
        [
          p(-0.103, 0.426, 0.094 * side),
          p(-0.076, 0.424, 0.098 * side),
          p(0.049, 0.425, 0.098 * side),
          p(0.076, 0.426, 0.093 * side),
        ],
        0.0019,
        rope,
      );
    }
    for (const u of [0, 1])
      wire(
        Array.from({ length: 15 }, (_, i) => rug(u, i / 14)),
        0.0038,
        braid,
        18,
      );
    return p(0.31, 0.419 + lift, 0.029);
  }
  const rear = camel(-0.531, -0.015, -0.86, indigo);
  const lead = camel(0.045, 0.014, 1, wine);
  const grip = [0.531, 0.208, 0.06];
  wire(
    [
      rear,
      [-0.219, 0.376, 0.039],
      [-0.178, 0.34, 0.064],
      [-0.116, 0.36, 0.073],
      [-0.069, 0.397, 0.091],
    ],
    0.0036,
    leather,
    24,
  );
  wire(
    [lead, [0.384, 0.348, 0.059], [0.416, 0.26, 0.063], [0.469, 0.208, 0.062], grip],
    0.0038,
    rope,
    24,
  );
  hoop([-0.07, 0.398, 0.092], 0.011, 0.003, brass, 'z', 12);

  // The guide steps forward, the near hand reaching back for the lead.
  const sideV = V(0, 0, 1);
  const robe = indigo.clone();
  robe.color.setHex(0x28385d);
  for (const s of sides) {
    const foot = 0.663 - 0.079 * s,
      z = 0.021 + s * 0.023;
    sculpt(
      sheet,
      [
        [0.65, 0.16, z, 0.017, 0.014],
        [0.66 - 0.043 * s, 0.092, z, 0.015, 0.014],
        [foot, 0.028, z, 0.011, 0.013],
        [foot + 0.014, 0.016, z, 0.014, 0.012],
      ],
      hide,
      9,
    );
    bead([foot + 0.017, 0.012, z], [0.033, 0.012, 0.016], hoof);
    bead([foot + 0.04, 0.015, z], [0.011, 0.01, 0.014], hide, 8);
  }
  // Vertical folds run into the belt. The hem kicks back on the trailing side.
  const cloak = (u, t) => {
    const a = tau * u;
    const r = (1 - t) ** 1.62;
    const pleat = 1 + (0.056 + 0.071 * r) * Math.cos(10 * a + t * 4);
    return [
      0.646 -
        0.018 * r +
        0.006 * t +
        (0.039 + 0.087 * r + 0.015 * Math.sin(t * pi)) * Math.cos(a) * pleat,
      0.061 + 0.167 * t + r * (0.019 * (1 - Math.cos(a)) + 0.009 * Math.cos(3 * a)),
      0.021 + (0.039 + 0.021 * r + 0.017 * Math.sin(pi * t)) * Math.sin(a) * pleat,
    ];
  };
  sheet(12, 64, cloak, robe, true);
  for (const f of [0, 0.065, 0.918, 0.99])
    wire(
      Array.from({ length: 49 }, (_, i) => cloak(i / 48, f)),
      f === 0 ? 0.004 : 0.0022,
      braid,
      54,
    );
  sculpt(
    sheet,
    [
      [0.649, 0.212, 0.021, 0.034, 0.03],
      [0.654, 0.233, 0.021, 0.041, 0.038],
      [0.652, 0.273, 0.021, 0.048, 0.052],
      [0.653, 0.295, 0.021, 0.038, 0.048],
      [0.661, 0.316, 0.021, 0.02, 0.021],
    ],
    robe,
    20,
  );
  for (const t of [0.215, 0.226]) bead([0.65, t, 0.021], [0.046, 0.008, 0.041], braid, 18);
  bead([0.667, 0.346, 0.021], [0.03, 0.04, 0.029], hide, 16);
  bead([0.689, 0.336, 0.021], [0.014, 0.02, 0.022], hide, 12);
  bead([0.698, 0.346, 0.021], [0.009, 0.01, 0.008], hide, 10);
  for (const s of sides) ball(0.0035, 0.691, 0.35, 0.021 + s * 0.015, dark);
  bead([0.674, 0.313, 0.02], [0.023, 0.013, 0.022], bronze);
  bead([0.661, 0.371, 0.021], [0.038, 0.028, 0.036], cloth, 18);
  for (let j = 0; j < 4; j++) {
    const wrap = hoop([0.66, 0.356 + 0.009 * j, 0.021], 0.033 - j * 0.0004, 0.0068, cloth, 'y', 28);
    wrap.rotation.z = 0.35;
    wrap.rotation.x += 0.24 * (j % 2 ? 1 : -1);
  }
  sculpt(
    sheet,
    [
      [0.643, 0.374, 0.023, 0.014, 0.009],
      [0.624, 0.337, 0.023, 0.012, 0.02],
      [0.594, 0.304, 0.042, 0.013, 0.016],
      [0.573, 0.282, 0.036, 0.011, 0.002],
    ],
    cloth,
    10,
  );
  wire(
    [
      [0.628, 0.315, 0.015],
      [0.643, 0.308, 0.065],
      [0.672, 0.292, 0.061],
      [0.693, 0.281, 0.037],
    ],
    0.009,
    cloth,
  );
  // Exposed wrists and the curled fingers make the hand the end of the rope.
  for (const s of sides) {
    const shoulder = [0.654, 0.283, 0.021 + s * 0.039];
    const elbow = s > 0 ? [0.603, 0.233, 0.077] : [0.707, 0.247, -0.035];
    const cuff = s > 0 ? [0.562, 0.215, 0.067] : [0.731, 0.203, -0.025];
    const palm = s > 0 ? grip : [0.746, 0.184, -0.026];
    sculpt(
      sheet,
      [
        [...shoulder, 0.03, 0.03],
        [...elbow, 0.023, 0.022],
        [...cuff, 0.022, 0.023],
      ],
      robe,
      12,
      7,
    );
    const dir = V(...palm)
      .sub(V(...cuff))
      .normalize();
    const rim = hoop(cuff, 0.021, 0.0038, braid, 'z', 18);
    rim.quaternion.setFromUnitVectors(sideV, dir);
    rod(cuff, palm, 0.011, hide);
    bead(palm, [0.013, 0.014, 0.012], hide);
    ball(0.008, palm[0] + 0.003, palm[1] + 0.01, palm[2] + 0.006, hide);
  }
  wire([grip, [0.526, 0.184, 0.057], [0.534, 0.161, 0.057], [0.526, 0.148, 0.065]], 0.0031, rope);
  return root;
}

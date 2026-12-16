// Øresund, 1150–1500. A reusable kit of silhouettes at the scale of a town.
// The difference between the port and the town should still read at 80 pixels.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bench } from 'virtual:casts';
export function pieces(tools, batch, cast = false) {
  const {
    root,
    box,
    mesh,
    bead,
    taper,
    rod,
    sheet,
    plaque,
    wire,
    brass,
    bronze,
    iron,
    dark,
    wood,
    metal,
  } = bench(tools);
  const BOTH = [-1, 1],
    pi = Math.PI;
  const cream = metal(0xffe7bb),
    lime = metal(0xf0d1a5),
    stone = metal(0xc5a789),
    brick = metal(0xb14c34),
    tile = metal(0xba3c2a),
    blue = metal(0x28495c),
    teal = metal(0x207876),
    ochre = metal(0xd28a36),
    red = metal(0x9a1c2c),
    gilt = metal(0xffc363);
  const paint = metal(0xffffff, cast ? 0.45 : 0.32, cast ? 0.46 : 0.49, cast ? 0.24 : 0.12, {
    vertexColors: true,
    side: T.DoubleSide,
  });
  const edge = metal(0xffffff, 0.72, cast ? 0.35 : 0.38, 0.17, {
    vertexColors: true,
    side: T.DoubleSide,
  });
  const cube = (x, y, z, w, h, d, m) => box([x, y + h / 2, z], [w, h, d], m);
  const post = (x, y, z, r, h, m, n = 10, end = r) => taper([x, y, z], [x, y + h, z], r, end, m, n);
  const ball = (x, y, z, r) => bead([x, y, z], [r, r, r], gilt, 8);
  // The brass option deepens the joint, catches the lamp on a bevel and
  // leaves the roofs and sails in enamel. Preserve the placement of each part.
  const patina = metal(0x594031),
    honey = metal(0xd9a158),
    satin = metal(0xc28c53);
  const colors = new Map(
    [
      [cream, 0xf6dea5],
      [lime, 0xe5bd80],
      [stone, 0xd7b07c],
      [brick, 0xac5338],
      [wood, 0x98623b],
      [blue, 0x30464f],
      [tile, 0x9b3227],
      [red, 0x8d1c2d],
      [ochre, 0xc68c3b],
      [teal, 0x22685d],
    ].map(([m, hex]) => [m, new T.Color(hex)]),
  );
  const rivet = (x, y, z, r) => mesh(new T.OctahedronGeometry(r), gilt, x, y, z);
  function shoe(x, y, z, w, d) {
    box([x, y + 0.013, z], [w + 0.024, 0.049, d + 0.024], patina, 0.008);
    cube(x, y + 0.029, z, w + 0.018, 0.014, d + 0.018, honey);
    cube(x, y + 0.043, z, w + 0.007, 0.011, d + 0.008, bronze);
  }
  function gable(x, y, z, w, h, d, r, body, roof) {
    cube(x, y, z, w, h, d, body);
    if (cast) shoe(x, Math.max(-0.012, y), z, w, d);
    const top = y + h,
      front = z + d / 2;
    const face = plaque(
      [
        [-w / 2, 0],
        [w / 2, 0],
        [0, r],
      ],
      d,
      z,
      body,
      0,
    );
    face.position.x = x;
    face.position.y = top;
    for (const s of BOTH) {
      const side = box(
        [x + (s * w) / 4, top + r / 2, z],
        [Math.hypot(w / 2, r) + 0.018, cast ? 0.019 : 0.012, d + 0.019],
        roof,
      );
      side.rotation.z = -s * Math.atan2(r, w / 2);
      if (cast) {
        for (const side of BOTH)
          rod(
            [x, top + r + 0.009, z + side * (d / 2 + 0.012)],
            [x + s * (w / 2 + 0.01), top, z + side * (d / 2 + 0.012)],
            0.006,
            honey,
            5,
          );
        cube(x + s * (w / 2 + 0.005), top - 0.012, z, 0.019, 0.018, d + 0.032, satin);
        cube(x + s * (w / 2 - 0.008), y, front, 0.014, h, 0.019, bronze);
      } else
        rod(
          [x, top + r + 0.005, front + 0.009],
          [x + s * (w / 2 + 0.008), top, front + 0.009],
          0.004,
          brass,
          6,
        );
      for (const j of [-1, 0, 1])
        cube(x + (s * w) / 2, top - 0.061, z + 0.295 * j * d, 0.009, 0.038, 0.023, dark);
    }
    if (cast)
      rod(
        [x, top + r + 0.006, z - d / 2 - 0.018],
        [x, top + r + 0.006, z + d / 2 + 0.018],
        0.009,
        gilt,
        8,
      );
    else cube(x, top + r, z, 0.011, 0.01, d + 0.018, brass);
    cube(x, y, front, 0.044, h * 0.66, 0.009, iron);
    cube(x, top + 0.012, front, 0.018, 0.024, 0.01, dark);
  }
  function cottage(finish) {
    gable(0, -0.033, 0, 0.163, 0.159, 0.177, 0.096, finish === wood ? wood : lime, finish);
    for (const s of BOTH) {
      cube(s * 0.068, -0.019, 0.089, 0.012, 0.154, 0.013, bronze);
      cube(s * 0.05, 0.06, 0.09, 0.026, 0.034, 0.009, dark);
    }
    cube(0, 0.112, 0.089, 0.17, 0.012, 0.013, bronze);
    if (finish !== wood) cube(0.044, 0.146, -0.046, 0.025, 0.092, 0.029, brick);
  }
  function shed(color) {
    gable(0, 0, 0, 0.238, 0.182, 0.27, 0.127, cream, color);
    for (const s of BOTH) {
      cube(s * 0.049, 0, 0.137, 0.085, 0.122, 0.011, wood);
      cube(s * 0.112, 0, 0.136, 0.012, 0.18, 0.014, brick);
      for (let i = 0; i < 4; i++)
        cube(s * (0.02 + i * 0.02), 0, 0.144, 0.004, 0.122, 0.005, bronze);
      rod([0.015 * s, 0.008, 0.15], [0.083 * s, 0.112, 0.15], 0.005, brass, 6);
    }
    cube(0, 0.175, 0.137, 0.246, 0.013, 0.015, bronze);
  }
  function church(body, roof) {
    gable(0, -0.034, -0.047, 0.23, 0.257, 0.373, 0.136, body, roof);
    gable(0, -0.032, -0.084, 0.375, 0.214, 0.127, 0.095, body, roof);
    for (const s of BOTH) {
      const x = s * 0.108;
      cube(x, -0.032, 0.093, 0.114, 0.375, 0.129, body);
      if (cast) {
        shoe(x, -0.008, 0.093, 0.115, 0.133);
        for (const j of BOTH) cube(x + j * 0.05, 0.018, 0.154, 0.013, 0.307, 0.018, satin);
        cube(x, 0.335, 0.093, 0.138, 0.016, 0.154, gilt);
      }
      for (const y of [0.091, 0.216, 0.322])
        cube(x, y, 0.093, 0.121, 0.017, 0.135, body === brick ? lime : bronze);
      for (const j of BOTH) cube(x + j * 0.024, 0.253, 0.161, 0.023, 0.053, 0.008, iron);
      for (const j of BOTH) cube(x + 0.059 * s, 0.253, 0.093 + j * 0.025, 0.008, 0.053, 0.02, iron);
      post(x, 0.343, 0.093, 0.125, 0.137, roof, 4, 0.006).rotation.y = pi / 4;
      ball(x, 0.489, 0.093, cast ? 0.016 : 0.012);
      if (cast)
        for (const j of BOTH)
          for (const k of BOTH)
            rod([x, 0.489, 0.093], [x + j * 0.09, 0.343, 0.093 + k * 0.09], 0.005, brass, 6);
    }
    cube(0, 0, 0.14, 0.072, 0.157, 0.009, iron);
    post(0, 0.389, -0.122, 0.006, 0.094, gilt, 6);
    cube(0, 0.452, -0.122, 0.058, 0.011, 0.013, gilt);
  }
  function keep() {
    cube(0, -0.05, 0, 0.258, 0.534, 0.253, brick);
    if (cast) {
      shoe(0, 0, 0, 0.258, 0.253);
      for (const i of BOTH)
        for (const j of BOTH) cube(0.122 * i, 0, 0.12 * j, 0.023, 0.469, 0.023, satin);
      for (const y of [0.094, 0.325, 0.448]) cube(0, y, 0, 0.279, 0.014, 0.278, honey);
      cube(0, 0.468, 0, 0.29, 0.019, 0.29, bronze);
      for (const s of BOTH)
        for (const i of [-1, 0, 1]) cube(i * 0.093, 0.526, s * 0.119, 0.053, 0.011, 0.04, gilt);
    }
    for (const y of [0.024, 0.162, 0.452])
      cube(0, y, 0, 0.269, 0.022, 0.266, y > 0.4 ? gilt : stone);
    for (const s of BOTH) {
      for (let i = -1; i <= 1; i++) {
        for (const y of [0.239, 0.355]) {
          cube(i * 0.069, y, 0.126 * s, 0.027, 0.058, 0.009, dark);
          cube(s * 0.129, y, i * 0.069, 0.01, 0.056, 0.026, dark);
        }
        cube(i * 0.093, 0.478, 0.119 * s, 0.049, 0.054, 0.032, brick);
      }
      cube(s * 0.116, 0.478, 0, 0.032, 0.054, 0.053, brick);
    }
    post(0, 0.484, 0, 0.146, 0.088, blue, 4, 0.004).rotation.y = pi / 4;
    ball(0, 0.58, 0, 0.012);
  }
  function market(color) {
    cube(0, -0.034, 0, 0.196, 0.104, 0.132, wood);
    for (const s of BOTH) post(0.086 * s, 0.01, 0.053, 0.007, 0.148, brass, 6);
    for (let j = -2; j <= 2; j++)
      box([j * 0.042, 0.157, 0], [0.042, 0.019, 0.155], j % 2 === 0 ? color : cream).rotation.x =
        0.26;
  }
  function quay() {
    if (cast) {
      cube(0, -0.03, 0, 0.34, 0.062, 0.438, patina);
      for (const s of BOTH) {
        cube(0, 0.012, 0.216 * s, 0.341, 0.018, 0.012, honey);
        cube(0, 0.038, 0.205 * s, 0.341, 0.011, 0.024, satin);
        for (let j = -1; j <= 1; j++) rivet(j * 0.133, 0.05, 0.203 * s, 0.011);
        cube(0.163 * s, 0.028, 0, 0.009, 0.018, 0.416, brass);
      }
    }
    for (let i = -5; i <= 5; i++) cube(i * 0.031, 0.02, 0, 0.03, 0.022, 0.42, wood);
    for (const s of BOTH) {
      cube(0.135 * s, 0.003, 0, 0.04, 0.022, 0.438, bronze);
      for (let j = -1; j <= 1; j++) {
        post(0.143 * s, -0.033, j * 0.193, 0.014, 0.103, wood);
        post(0.143 * s, 0.062, j * 0.193, 0.016, 0.011, gilt);
      }
    }
  }
  function cargo() {
    for (let i = -1; i < 2; i++) {
      const x = 0.071 * i;
      post(x, 0, 0, 0.034, 0.082, wood);
      for (const y of [0.009, 0.064]) post(x, y, 0, 0.035, 0.009, brass);
    }
  }
  function boat(color) {
    const line = (u, f) => {
      const t = 2 * u - 1;
      return [
        0.426 * t * (0.8 + 0.2 * f),
        -0.022 + 0.137 * f + 0.069 * t ** 4 * f,
        0.129 * Math.sin(pi * u) ** 0.56 * (0.44 + 0.56 * f),
      ];
    };
    for (const s of BOTH) {
      sheet(
        5,
        22,
        (u, f) => {
          const [x, y, z] = line(u, f);
          return [x, y, z * s];
        },
        wood,
        s < 0,
      );
      for (const f of [0.52, 1])
        wire(
          Array.from({ length: 16 }, (_, i) => {
            const [x, y, z] = line(i / 15, f);
            return [x, y, z * s];
          }),
          f === 1 ? 0.009 : 0.005,
          f === 1 ? gilt : bronze,
          22,
          6,
        );
    }
    if (cast)
      for (const s of BOTH) {
        for (const f of [0.22, 0.8])
          wire(
            Array.from({ length: 17 }, (_, i) => {
              const [x, y, z] = line(i / 16, f);
              return [x, y, z * s];
            }),
            f < 0.5 ? 0.008 : 0.007,
            f < 0.5 ? bronze : honey,
            18,
            5,
          );
        for (let i = 2; i < 15; i++) {
          const [x, y, z] = line(i / 16, 0.64);
          rivet(x, y, z * s, 0.009);
        }
        const [x, y] = line(s < 0 ? 0 : 1, 1);
        rod([x * 0.842, 0.014, 0], [x, y + 0.024, 0], 0.011, gilt);
      }
    sheet(
      1,
      22,
      (u, f) => {
        const [x, y, z] = line(u, 1);
        return [x, y, z * (2 * f - 1)];
      },
      bronze,
      true,
    );
    cube(-0.285, 0.126, 0, 0.144, 0.087, 0.154, brick);
    cube(-0.285, 0.21, 0, 0.169, 0.015, 0.173, brass);
    for (let i = 0; i < 3; i++) cube(-0.334 + 0.048 * i, 0.15, 0.081, 0.022, 0.032, 0.007, iron);
    post(0, 0.106, 0, 0.015, 0.624, wood, 10, 0.009);
    ball(0, 0.74, 0, 0.017);
    for (const s of BOTH) rod([0, 0.691, 0], [s * 0.391, 0.175, 0], 0.0035, bronze, 5);
    rod([-0.285, 0.638, 0.002], [0.285, 0.638, 0.002], 0.011, gilt);
    const billow = (u, v) => [
      (u - 0.5) * (0.481 - 0.051 * Math.sin(pi * v)),
      0.251 + 0.378 * v - 0.041 * Math.sin(pi * u) * (1 - v),
      0.012 + 0.147 * Math.sin(pi * v) * (0.63 + 0.37 * Math.sin(pi * u)),
    ];
    for (let i = 0; i < 7; i++)
      sheet(9, 3, (u, v) => billow((i + u) / 7, v), i % 2 ? cream : color);
    for (const t of [0, 1])
      wire(
        Array.from({ length: 10 }, (_, j) => billow(j / 9, t)),
        0.005,
        gilt,
        10,
        5,
      );
    if (cast) {
      for (const t of [0, 1])
        wire(
          Array.from({ length: 10 }, (_, j) => billow(t, j / 9)),
          0.006,
          honey,
          12,
          6,
        );
      for (let i = 1; i <= 6; i++)
        wire(
          Array.from({ length: 10 }, (_, j) => billow(i / 7, j / 9)),
          0.0026,
          brass,
          8,
          4,
        );
      rod([-0.29, 0.646, 0], [0.29, 0.646, 0], 0.014, brass);
      for (const s of BOTH) ball(0.287 * s, 0.646, 0, 0.015);
    }
    sheet(
      2,
      8,
      (u, v) => [0.18 * u, 0.668 + 0.054 * v + 0.023 * Math.sin(5 * u), 0.031 * Math.sin(6 * u)],
      color,
    );
  }
  function rowboat() {
    for (const s of BOTH) {
      sheet(
        4,
        14,
        (u, v) => [
          (u - 0.5) * (0.39 + 0.05 * v),
          -0.023 + 0.078 * v + 0.032 * (2 * u - 1) ** 4 * v,
          0.081 * s * Math.sin(pi * u) ** 0.7 * (0.58 + 0.42 * v),
        ],
        wood,
        s < 0,
      );
      wire(
        Array.from({ length: 14 }, (_, i) => [
          (i / 13 - 0.5) * 0.44,
          0.056 + 0.032 * ((2 * i) / 13 - 1) ** 4,
          0.081 * s * Math.sin(pi * (i / 13)) ** 0.7,
        ]),
        0.006,
        brass,
        14,
        5,
      );
    }
    for (let i = -1; i <= 1; i++) cube(i * 0.097, 0.039, 0, 0.034, 0.012, 0.132, ochre);
  }
  function bank() {
    if (cast) {
      post(0, -0.068, 0, 0.373, 0.096, patina, 32, 0.36);
      post(0, 0.018, 0, 0.364, 0.019, brass, 32, 0.354);
      post(0, 0.035, 0, 0.354, 0.036, bronze, 32, 0.339);
      post(0, 0.066, 0, 0.344, 0.021, honey, 32, 0.338);
      for (let i = 0; i < 18; i++) {
        const a = (i * 2 * pi) / 18;
        rivet(0.333 * Math.sin(a), 0.084, 0.333 * Math.cos(a), 0.012);
      }
    }
    post(0, -0.064, 0, 0.345, 0.144, bronze, 22, 0.311);
    post(0, 0.074, 0, 0.312, 0.021, brass, 22, 0.302);
    post(0, 0.092, 0, 0.3, 0.02, stone, 22);
    for (let i = 1; i < 20; i++) {
      const a = (i * pi) / 10;
      cube(0.283 * Math.sin(a), 0.099, 0.283 * Math.cos(a), 0.09, 0.068, 0.03, lime).rotation.y = a;
    }
  }
  function fishing() {
    rowboat();
    post(0, 0.038, 0, 0.006, 0.281, bronze, 8, 0.005);
    ball(0, 0.323, 0, 0.01);
    rod([-0.124, 0.276, 0], [0.124, 0.276, 0], 0.005, brass, 6);
    sheet(
      5,
      8,
      (u, v) => [(u - 0.5) * 0.212, 0.108 + 0.168 * v, 0.007 + 0.044 * Math.sin(pi * v)],
      cream,
    );
    rod([0, 0.303, 0], [-0.188, 0.074, 0], 0.0025, bronze, 5);
    rod([0, 0.303, 0], [0.188, 0.074, 0], 0.0025, bronze, 5);
  }
  const make = {
    fishing,
    timber: () => cottage(wood),
    redRoof: () => cottage(tile),
    slate: () => cottage(blue),
    straw: () => cottage(ochre),
    cathedral: () => church(stone, blue),
    brickChurch: () => church(brick, teal),
    keep,
    bank,
    oldTower: () => {
      post(0, 0, 0, 0.128, 0.251, stone, 12);
      post(0, 0.24, 0, 0.141, 0.145, blue, 12, 0.005);
      ball(0, 0.389, 0, 0.012);
    },
    blueStall: () => market(teal),
    redStall: () => market(red),
    quay,
    cargo,
    redStore: () => shed(tile),
    slateStore: () => shed(blue),
    rowboat,
    scarlet: () => boat(red),
    seaGreen: () => boat(teal),
    gold: () => boat(ochre),
    birch: () => {
      post(0, -0.027, 0, 0.015, 0.145, wood, 6);
      post(0, 0.038, 0, 0.069, 0.157, teal, 7, 0.001);
      post(0, 0.127, 0, 0.048, 0.112, blue, 7, 0.003);
    },
  };
  // Pack enamel colors into vertices, retaining a brighter metal pass for the trim.
  // Each type shares its geometry across every settlement and across all dates.
  function build(name, count) {
    make[name]();
    const split = batch(root);
    root.clear();
    const surfaces = new Map();
    for (const { material, geometry } of split.children) {
      const finish = [brass, gilt, bronze, honey, satin].includes(material) ? edge : paint;
      const color = (cast && colors.get(material)) || material.color;
      const rgb = new T.BufferAttribute(
        new Float32Array(geometry.attributes.position.count * 3),
        3,
      );
      for (let i = 0; i < rgb.count; i++) {
        const shade =
          cast && finish === paint
            ? 0.75 + 0.25 * Math.min(1, Math.max(0, geometry.attributes.position.getY(i) / 0.105))
            : 1;
        rgb.setXYZ(i, color.r * shade, color.g * shade, color.b * shade);
      }
      geometry.setAttribute('color', rgb);
      if (!surfaces.has(finish)) surfaces.set(finish, []);
      surfaces.get(finish).push(geometry);
    }
    return Array.from(surfaces, ([finish, parts]) => {
      const geometry = mergeGeometries(parts);
      parts.forEach((p) => p.dispose());
      geometry.computeBoundingBox();
      const mesh = new T.InstancedMesh(geometry, finish, count);
      mesh.name = name;
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      return mesh;
    });
  }
  return build;
}

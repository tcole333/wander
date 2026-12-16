// A hand-set composition on the real relief. Intervals choreograph the reveal.
// The clock supplies an absolute date, so a jump and a rewind land identically.
import * as T from 'three';
import { historicalCivil, dayFromHistorical } from '../story/dates';
import { subjects, mountTimeline } from 'virtual:timeline';
import { bench } from 'virtual:casts';
const pi = Math.PI,
  tau = 2 * pi,
  both = [-1, 1];
const ease = (x) => {
  x = Math.min(1, Math.max(0, x));
  return x * x * (3 - 2 * x);
};
export function growingPlace(kind, tools, batch) {
  const k = bench(tools);
  const {
    root,
    metal,
    brass,
    bronze,
    wood,
    dark,
    iron,
    box,
    taper,
    rod,
    wire,
    bead,
    hoop,
    mesh,
    plaque,
    sheet,
  } = k;
  const wall = metal(0xeac79a, 0.21, 0.6, 0.09),
    ivory = metal(0xffdfaa, 0.22, 0.5),
    stone = metal(0xbd9976, 0.31, 0.54),
    slate = metal(0x314b54, 0.56, 0.42),
    roof = metal(0xb13d26, 0.37, 0.44),
    ochre = metal(0xba692d, 0.36, 0.5),
    wine = metal(0x992a32, 0.27, 0.51),
    teal = metal(0x307777, 0.53, 0.41),
    jade = metal(0x41796a, 0.41, 0.5),
    gold = metal(0xfcc269, 0.69, 0.36, 0.26),
    coal = metal(0x27232a, 0.51, 0.51);
  const model = new T.Group(),
    steps = [];
  model.name = kind === 'harbor' ? 'Singapore waterfront' : 'Kraków';
  function part(name, at, dates, draw, move = 'rise') {
    const [x, y, z, angle = 0, scale = 1] = at;
    draw();
    if (!root.children.length) throw Error('Empty group ' + name);
    const group = batch(root);
    root.clear();
    group.name = name;

    group.position.set(x, y, z);
    group.rotation.y = angle;
    group.scale.setScalar(scale);
    steps.push({ name, dates, x, y, z, scale, move });
    model.add(group);
  }
  const brick = (x, y, z, w, h, d, m, r = 0) => box([x, y + h / 2, z], [w, h, d], m, r);
  const post = (x, y, z, r, h, m, n = 12, top = r) => taper([x, y, z], [x, y + h, z], r, top, m, n);
  const beadAt = (x, y, z, r, m) => bead([x, y, z], [r, r, r], m, 10);
  function gable(x, y, z, w, h, d, r, face, tile) {
    brick(x, y, z, w, h, d, face);
    const e = y + h;
    const ridge = plaque(
      [
        [-w / 2, 0],
        [w / 2, 0],
        [0, r],
      ],
      d,
      0,
      face,
      0,
    );
    ridge.position.set(x, e, z);
    const a = Math.atan2(r, w / 2),
      len = Math.hypot(w / 2, r);
    for (const s of both) {
      const panel = box(
        [x + s * w * 0.25, e + r / 2, z],
        [len + 0.014, 0.011, d + 0.022],
        tile,
        0.002,
      );
      panel.rotation.z = -s * a;
      rod(
        [x, e + r + 0.006, z + d / 2 + 0.011],
        [x + s * w * 0.54, e, z + d / 2 + 0.011],
        0.004,
        brass,
        7,
      );
    }
    rod(
      [x, e + r + 0.005, z - d / 2 - 0.012],
      [x, e + r + 0.005, z + d / 2 + 0.012],
      0.005,
      brass,
      8,
    );
  }
  function arch(x, y, z, w, h, m = dark) {
    brick(x, y, z, w, h - w / 2, 0.007, m);
    mesh(new T.CylinderGeometry(w / 2, w / 2, 0.007, 12), m, x, y + h - w / 2, z).rotation.x =
      pi / 2;
  }
  function house(style = 0) {
    const w = 0.115,
      d = 0.14,
      h = [0.085, 0.103, 0.122, 0.069][style];
    gable(
      0,
      -0.018,
      0,
      w,
      h + 0.018,
      d,
      0.062,
      [wall, stone, ivory, wood][style],
      [roof, ochre, slate, wood][style],
    );
    const front = d / 2;
    arch(-0.019, 0, front, 0.028, 0.053);
    for (const s of both) {
      brick(s * 0.051, 0.008, front, 0.008, h - 0.006, 0.008, bronze);
      if (style !== 3) brick(s * 0.028, h - 0.034, front, 0.016, 0.022, 0.008, dark);
      for (let j = 0; j < 3; j++)
        brick((s * w) / 2, h - 0.043, (j - 1) * 0.042, 0.008, 0.026, 0.018, dark);
    }
    brick(0, h - 0.005, front, 0.113, 0.008, 0.009, bronze);
    if (style === 2) brick(0.031, h + 0.021, -0.034, 0.021, 0.073, 0.022, brickRed);
  }
  const brickRed = metal(0xa54a30, 0.28, 0.58);

  function harbor() {
    const sail = metal(0xba432e, 0.18, 0.58, 0.05, { side: T.DoubleSide }),
      canvas = metal(0xfbe4b7, 0.1, 0.62, 0.06, { side: T.DoubleSide }),
      paint = metal(0x254052, 0.63, 0.37);
    function crate(x, y, z, w = 0.062) {
      brick(x, y, z, w, w, w, wood, 0.003);
      for (const i of both)
        brick(x + i * w * 0.31, y - 0.001, z, 0.006, w + 0.003, w + 0.002, bronze);
      rod(
        [x - w * 0.39, y + 0.008, z + w * 0.51],
        [x + w * 0.39, y + w - 0.008, z + w * 0.51],
        0.0035,
        brass,
        6,
      );
    }
    function barrel(x, y, z) {
      post(x, y, z, 0.022, 0.06, wood);
      for (const h of [0.009, 0.045]) post(x, y + h, z, 0.023, 0.005, brass);
    }
    function pier(w, d) {
      const n = Math.ceil(w / 0.031);
      for (let i = 0; i < n; i++)
        brick(((i + 0.5) * w) / n - w / 2, 0.042, 0, w / n - 0.0015, 0.019, d, wood, 0.002);
      for (const s of both) {
        brick(0, 0.026, s * (d * 0.5 - 0.018), w + 0.018, 0.021, 0.035, bronze);
        for (let j = -2; j <= 2; j++) {
          const x = ((w * 0.5 - 0.016) * j) / 2,
            z = s * (d * 0.5 - 0.019);
          post(x, -0.025, z, 0.014, 0.112, wood);
          post(x, 0.079, z, 0.016, 0.014, gold);
        }
      }
    }
    function quay(w, d) {
      brick(0, -0.03, 0, w, 0.104, d, stone, 0.006);
      brick(0, 0.068, 0, w + 0.009, 0.014, d + 0.011, brass, 0.004);
      for (let i = 0; i < Math.floor(w / 0.095); i++) {
        const x = i * 0.095 - w / 2 + 0.045;
        brick(x, 0.013, d / 2, 0.009, 0.048, 0.004, bronze);
        if (i % 2 === 0) {
          post(x, 0.079, d / 2 - 0.018, 0.01, 0.02, iron);
          post(x, 0.098, d / 2 - 0.018, 0.014, 0.006, brass);
        }
      }
    }
    function shed(tile) {
      gable(0, 0, 0, 0.225, 0.13, 0.245, 0.072, wall, tile);
      const z = 0.124;
      for (const s of both) {
        arch(0.045 * s, 0.002, z, 0.058, 0.088, iron);
        for (const j of both)
          brick(0.045 * s + 0.013 * j, 0.002, z + 0.002, 0.021, 0.056, 0.01, wood);
        brick(s * 0.104, 0.001, z, 0.012, 0.131, 0.017, brickRed);
        for (let j = -2; j <= 2; j++) brick(s * 0.112, 0.045, j * 0.045, 0.01, 0.056, 0.022, dark);
        for (let j = -3; j <= 3; j++)
          rod([0, 0.205, j * 0.034], [s * 0.116, 0.133, j * 0.034], 0.003, tile, 6);
      }
      brick(0, 0.123, z, 0.235, 0.009, 0.013, brass);
      arch(0, 0.139, z, 0.027, 0.033);
    }
    function hull(l, w, h, m, deck, curve = 0.037) {
      const profile = (t, f) => {
        const x = (t - 0.5) * l,
          width = (w * Math.pow(Math.max(0.0001, Math.sin(t * pi)), 0.46)) / 2;
        return [
          x * (0.91 + 0.09 * f),
          -0.024 + (h + 0.024) * f + curve * Math.pow(2 * t - 1, 4) * f,
          width * (0.42 + 0.58 * Math.sin(f * 1.59)),
        ];
      };
      for (const s of both) {
        sheet(
          8,
          28,
          (t, f) => {
            const [x, y, z] = profile(t, f);
            return [x, y, s * z];
          },
          m,
          s < 0,
        );
        for (const [f, r, mat] of [
          [1, 0.006, gold],
          [0.4, 0.004, bronze],
        ]) {
          const line = Array.from({ length: 27 }, (_, i) => {
            const [x, y, z] = profile(i / 26, f);
            return [x, y, z * s];
          });
          wire(line, r, mat, 28, 5);
        }
      }
      sheet(
        2,
        28,
        (t, f) => {
          const [x, y, z] = profile(t, 1);
          return [x, y, z * (2 * f - 1)];
        },
        deck,
        true,
      );
    }
    function junk() {
      hull(0.774, 0.194, 0.087, wood, bronze, 0.077);
      brick(-0.21, 0.096, 0, 0.135, 0.059, 0.138, brickRed);
      brick(-0.21, 0.157, 0, 0.162, 0.018, 0.15, slate, 0.006);
      for (const x of [-0.245, -0.205, -0.165]) brick(x, 0.116, 0.07, 0.022, 0.023, 0.006, gold);
      for (const [x, h, w, m] of [
        [-0.078, 0.503, 0.296, sail],
        [0.178, 0.345, 0.198, canvas],
      ]) {
        post(x, 0.087, 0, 0.009, h + 0.042, bronze, 12, 0.005);
        const surface = (u, v) => {
          const swell = Math.sin(pi * u);
          return [
            x + w * ((u - 0.67) * (1 - 0.21 * v * v) + 0.14 * v),
            0.156 + (h - 0.09) * v + w * (u - 0.6) * (0.22 - 0.41 * v) - 0.015 * swell,
            0.006 + 0.066 * swell * (1 - 0.37 * v) + 0.016 * Math.sin(v * pi),
          ];
        };
        sheet(18, 14, surface, m);
        for (let i = 0; i <= 6; i++)
          wire(
            Array.from({ length: 9 }, (_, j) => surface(j / 8, i / 6)),
            0.0042,
            i % 3 === 0 ? gold : bronze,
            12,
            6,
          );
        for (const t of [0, 1])
          wire(
            Array.from({ length: 9 }, (_, j) => surface(t, j / 8)),
            0.004,
            brass,
            10,
            6,
          );
        beadAt(x, 0.13 + h, 0, 0.012, gold);
        rod([x, h + 0.12, 0], [x < 0 ? -0.368 : 0.366, 0.153, 0], 0.0027, bronze, 6);
      }
      sheet(
        3,
        6,
        (u, v) => [
          -0.078 - 0.135 * u,
          0.57 + 0.047 * v + 0.022 * Math.sin(4 * u),
          0.005 + 0.025 * Math.sin(5 * u),
        ],
        sail,
      );
    }
    function steam() {
      hull(0.83, 0.183, 0.104, paint, wood, 0.018);
      for (const s of both)
        for (let i = -6; i <= 6; i++)
          beadAt(i * 0.046, 0.078, s * (0.09 - 0.031 * (i / 6) ** 2), 0.007, gold);
      brick(-0.04, 0.108, 0, 0.336, 0.052, 0.138, ivory, 0.004);
      brick(-0.04, 0.16, 0, 0.357, 0.014, 0.156, brass);
      for (let i = 0; i < 7; i++)
        brick(-0.178 + i * 0.046, 0.128, 0.071, 0.023, 0.018, 0.006, iron);
      brick(0.049, 0.174, 0, 0.114, 0.052, 0.117, wall);
      brick(0.049, 0.226, 0, 0.14, 0.011, 0.139, bronze);
      for (const x of [0.01, 0.047, 0.083]) brick(x, 0.192, 0.06, 0.022, 0.022, 0.009, paint);
      for (const x of [-0.141, -0.054]) {
        post(x, 0.17, 0, 0.034, 0.18, brickRed, 18, 0.031);
        post(x, 0.274, 0, 0.033, 0.03, ivory, 18);
        post(x, 0.321, 0, 0.034, 0.041, coal, 18);
        hoop([x, 0.361, 0], 0.032, 0.004, brass, 'y', 18);
      }
      for (const s of both) {
        const x = 0.26 * s;
        post(x, 0.106, 0, 0.007, 0.248, brass, 8, 0.004);
        rod([x, 0.153, 0], [x + 0.09 * s, 0.236, 0], 0.005, brass);
        rod([x, 0.346, 0], [x + 0.09 * s, 0.236, 0], 0.002, iron, 6);
        rod([x, 0.333, 0], [x * 0.59, 0.15, 0], 0.002, iron, 6);
      }
    }
    function lighter() {
      hull(0.36, 0.128, 0.051, wood, bronze, 0.019);
      for (let i = -1; i <= 1; i++) crate(i * 0.065, 0.052, 0, 0.054);
    }

    const palette = [wine, teal, ivory, paint, ochre, brickRed, jade];
    function container(x, y, z, i) {
      brick(x, y, z, 0.128, 0.052, 0.058, palette[i % palette.length], 0.002);
      for (const j of [-1, 1]) brick(x + 0.058 * j, y, z, 0.005, 0.051, 0.061, bronze);
      for (let n = -3; n <= 3; n++)
        brick(
          x + 0.012 * n,
          y + 0.005,
          z + 0.029,
          0.003,
          0.042,
          0.002,
          palette[i % palette.length],
        );
    }
    function gantry() {
      for (const s of both)
        for (const j of both) {
          const x = 0.083 * s,
            z = 0.109 * j;
          brick(x, 0, z, 0.04, 0.026, 0.079, iron);
          rod([x, 0.02, z], [x * 0.82, 0.37, z * 0.91], 0.014, teal, 8);
          rod([x, 0.093, z], [x * 0.82, 0.313, -z * 0.88], 0.006, brass, 6);
          brick(x * 0.82, 0.354, 0, 0.024, 0.042, 0.302, jade);
          rod([x * 0.82, 0.372, z * 0.9], [x * 0.82, 0.601, 0.052], 0.011, teal);
          rod(
            [x * 0.82, 0.597, 0.052],
            [x * 0.82, 0.38, j === 1 ? 0.625 : -0.226],
            0.004,
            brass,
            6,
          );
          rod(
            [x * 0.82, 0.594, 0.052],
            [x * 0.82, 0.38, j === 1 ? 0.377 : -0.115],
            0.004,
            bronze,
            6,
          );
        }
      for (const z of [-0.11, 0.11]) {
        brick(0, 0.336, z, 0.17, 0.034, 0.032, teal);
        brick(0, 0.192, z, 0.17, 0.011, 0.027, brass);
      }
      brick(0, 0.598, 0.05, 0.16, 0.016, 0.019, gold);
      for (let j = 0; j < 9; j++) {
        const z = -0.248 + j * 0.098;
        brick(0, 0.364, z, 0.146, 0.016, 0.013, teal);
        rod([-0.07, 0.375, z], [0.07, 0.375, z + 0.098], 0.005, teal, 6);
      }
      brick(0, 0.361, 0.633, 0.166, 0.043, 0.02, teal);
      brick(0, 0.361, 0.637, 0.127, 0.016, 0.024, gold);
      for (const s of both) {
        brick(s * 0.072, 0.358, 0.19, 0.019, 0.025, 0.895, teal);
        brick(s * 0.072, 0.391, 0.19, 0.014, 0.014, 0.895, gold);
        for (let i = 0; i < 18; i++)
          brick(s * 0.072, 0.385, -0.225 + i * 0.049, 0.007, 0.018, 0.009, teal);
      }
      brick(0, 0.38, -0.177, 0.153, 0.08, 0.135, wall, 0.005);
      brick(0, 0.308, 0.421, 0.085, 0.052, 0.093, slate);
      for (const s of both) rod([s * 0.035, 0.31, 0.421], [s * 0.035, 0.272, 0.421], 0.0028, iron);
      brick(0, 0.262, 0.421, 0.12, 0.011, 0.045, gold);
    }
    function ship() {
      hull(1.02, 0.22, 0.106, paint, slate, 0.017);
      brick(-0.316, 0.11, 0, 0.122, 0.159, 0.157, ivory, 0.005);
      brick(-0.316, 0.23, 0, 0.143, 0.036, 0.193, ivory);
      brick(-0.316, 0.253, 0, 0.151, 0.018, 0.196, slate);
      brick(-0.316, 0.273, 0, 0.145, 0.01, 0.194, brass);
      post(-0.311, 0.272, 0, 0.004, 0.088, brass);
      rod([-0.343, 0.328, 0], [-0.278, 0.328, 0], 0.003, brass);
      brick(-0.419, 0.111, 0, 0.056, 0.149, 0.086, wine);
      brick(-0.419, 0.238, 0, 0.061, 0.03, 0.089, coal);
      for (let j = 0; j < 5; j++)
        for (let i = 0; i < 3; i++)
          for (let n = 0; n < (j === 4 || i === 2 ? 1 : 2); n++)
            container(-0.18 + 0.132 * j, 0.11 + 0.053 * n, (i - 1) * 0.061, 5 * j + 2 * i + 3 * n);
    }
    // The left pier and storehouse hold their position through the sequence.
    part('Timber pier', [-0.395, 0, -0.144], [], () => pier(0.62, 0.412));
    part('Riverside store', [-0.493, 0.061, -0.215], [], () => shed(roof));
    part('Salt and spice crates', [-0.238, 0.061, -0.063], [], () => {
      crate(0, 0, 0);
      crate(-0.068, 0, 0);
      crate(-0.03, 0.063, 0, 0.052);
      barrel(0.069, 0, 0);
      barrel(0.122, 0, 0);
    });
    part('Sailing junk', [-0.377, 0, 0.373, 0.12, 0.86], [0, 0, 1914, 1940], junk, 'boat');
    part('Lighter', [0.26, 0, 0.38, -0.21], [0, 0, 1849, 1858], lighter, 'boat');
    part('More storehouses', [-0.207, 0.061, -0.216], [1838, 1850], () => shed(slate));
    part('New Harbour wharf', [0.12, 0, -0.132], [1852, 1860], () => quay(0.396, 0.422));
    part('Coaling shed', [0.083, 0.082, -0.206], [1853, 1864, 1957, 1967], () => shed(ochre));
    part('Steamer', [0.465, 0, 0.28, -0.03, 0.9], [1854, 1870, 1951, 1969], steam, 'boat');
    part('Tanjong Pagar', [0.5, 0, -0.132], [1864, 1871], () => quay(0.373, 0.422));
    part('Dock sheds', [0.417, 0.082, -0.21], [1869, 1887, 1956, 1967], () => shed(roof));
    part('Lifting crane', [0.283, 0.082, -0.044], [1892, 1913, 1961, 1969], () => {
      post(0, 0, 0, 0.045, 0.22, iron);
      post(0, 0.181, 0, 0.058, 0.04, brass);
      brick(0, 0.221, 0, 0.112, 0.073, 0.098, ochre);
      rod([0, 0.254, 0], [0.176, 0.444, 0.094], 0.013, brass);
      rod([0, 0.3, 0], [0.173, 0.45, 0.094], 0.005, bronze);
      rod([0.174, 0.451, 0.094], [0.174, 0.3, 0.094], 0.0025, bronze);
      beadAt(0.174, 0.29, 0.094, 0.014, brass);
      rod([-0.057, 0.263, 0], [0, 0.389, 0], 0.006, gold);
      rod([0, 0.389, 0], [0.175, 0.449, 0.094], 0.0025, iron);
    });
    part('Harbor lighter', [-0.467, 0, 0.218, -0.19], [1938, 1953], lighter, 'boat');
    part('Concrete apron', [0.291, 0, 0.116], [1966, 1971], () => quay(0.805, 0.141));
    part('First gantry', [0.47, 0.082, 0.047], [1969, 1972.4], gantry);
    part('Container vessel', [0.298, 0, 0.46, 0.01], [1972.48, 1976], ship, 'boat');
    part('Stack yard', [0.054, 0.082, -0.247], [1972.48, 1983], () => {
      for (let j = 0; j < 5; j++)
        for (let i = 0; i < 2; i++)
          for (let n = 0; n < 1 + ((j * 2 + i) % 3); n++)
            container(0.131 * j, 0.054 * n, 0.066 * i, j * 3 + i * 2 + n);
    });
    part('Second gantry', [0.068, 0.082, 0.047], [1982, 1991], gantry);
  }

  function town() {
    const green = metal(0x47604a, 0.29, 0.56);
    function tree(x, z, s = 1) {
      post(x, -0.02, z, 0.009, 0.09 * s, bronze, 7);
      post(x, 0.035 * s, z, 0.042 * s, 0.1 * s, green, 9, 0.002);
      post(x, 0.074 * s, z, 0.032 * s, 0.094 * s, jade, 9, 0.002);
    }
    function tower(x, z, r, h, tile, mat = stone) {
      post(x, -0.011, z, r, h + 0.011, mat, 12);
      post(x, h - 0.026, z, r + 0.005, 0.027, brass);
      post(x, h, z, r * 1.29, r * 1.58, tile, 12, 0.003);
      beadAt(x, h + r * 1.6, z, 0.008, gold);
      for (let j = 0; j < 6; j++) {
        const a = (tau * j) / 6;
        brick(
          x + (r - 0.005) * Math.sin(a),
          h - 0.068,
          z + (r - 0.005) * Math.cos(a),
          0.012,
          0.032,
          0.01,
          dark,
        ).rotation.y = a;
      }
    }
    function span(a, b, h, mat, w) {
      const [x, z] = a,
        [X, Z] = b;
      const L = Math.hypot(X - x, Z - z),
        angle = -Math.atan2(Z - z, X - x);
      for (const [y, t, u, m] of [
        [-0.026, h + 0.026, w, mat],
        [h - 0.016, 0.014, w + 0.006, brass],
      ]) {
        const obj = brick((x + X) / 2, y, (z + Z) / 2, L + 0.012, t, u, m);
        obj.rotation.y = angle;
      }
      if (mat === stone) {
        const n = Math.round(L / 0.054);
        for (let i = 0; i < n; i++) {
          const f = (i + 0.5) / n;
          brick(x + (X - x) * f, h, z + (Z - z) * f, 0.029, 0.018, w, wall).rotation.y = angle;
        }
      }
    }
    const hill = [-0.445, 0, 0.157];
    part('Wawel Hill', hill, [], () => {
      post(0, -0.03, 0, 0.296, 0.116, bronze, 24, 0.25);
      post(0, 0.073, 0, 0.251, 0.031, brass, 24, 0.24);
      post(0, 0.091, 0, 0.237, 0.021, ochre, 24);
      for (let i = 0; i < 18; i++) {
        const a = (tau * i) / 18;
        post(0.245 * Math.sin(a), -0.013, 0.245 * Math.cos(a), 0.019, 0.113, bronze, 6, 0.014);
      }
    });
    const high = [hill[0], 0.11, hill[2]];
    part('Timber enclosure', high, [0, 0, 1080, 1155], () => {
      for (let i = 1; i < 42; i++) {
        const a = (tau * i) / 43;
        post(0.222 * Math.sin(a), -0.014, 0.222 * Math.cos(a), 0.017, 0.098, wood, 7, 0.012);
      }
      hoop([0, 0.043, 0], 0.223, 0.006, brass, 'y');
    });
    part('Timber hall', high, [0, 0, 1015, 1060], () => {
      gable(0, 0, -0.048, 0.232, 0.121, 0.158, 0.093, wood, ochre);
      arch(0, 0.001, 0.034, 0.04, 0.091, iron);
      brick(0, 0.115, 0.036, 0.24, 0.017, 0.016, brass);
      for (const i of both) brick(0.087 * i, 0.018, 0.036, 0.012, 0.088, 0.01, bronze);
    });
    part('Lower settlement', [0, 0, 0], [], () => {
      for (const [x, z, s] of [
        [-0.71, -0.17, 0.85],
        [-0.655, -0.113, 0.66],
        [-0.315, 0.547, 0.78],
        [-0.237, 0.559, 1.08],
        [0.4, -0.55, 1],
        [0.773, -0.18, 1.1],
        [0.725, -0.266, 0.76],
        [-0.532, -0.371, 0.86],
        [-0.18, 0.35, 0.63],
      ])
        tree(x, z, s);
    });
    const cottages = [
      [-0.096, 0.132, 0.17],
      [-0.156, -0.083, 0.04],
      [-0.346, -0.219, 0.17],
      [0.121, 0.185, -0.23],
      [0.036, -0.064, 0.06],
      [0.206, -0.142, -0.16],
    ];
    cottages.forEach(([x, z, r], i) =>
      part(
        'Timber dwelling ' + i,
        [x, 0, z, r, 0.86],
        [
          i < 4 ? 0 : 980 + (i - 4) * 68,
          i < 4 ? 0 : 1050 + (i - 4) * 75,
          1161 + i * 12,
          1184 + i * 13,
        ],
        () => house(3),
      ),
    );
    part('Stone buildings on the hill', high, [1030, 1142], () => {
      gable(-0.042, 0.002, -0.042, 0.177, 0.183, 0.222, 0.079, wall, roof);
      for (const i of both) tower(-0.04 + i * 0.067, 0.066, 0.046, 0.234, slate, ivory);
      arch(-0.04, 0.002, 0.072, 0.042, 0.093);
      brick(-0.041, 0.246, -0.052, 0.012, 0.086, 0.011, gold);
      brick(-0.041, 0.293, -0.052, 0.055, 0.011, 0.011, gold);
      for (let i = 0; i < 3; i++)
        brick(0.049, 0.075, -0.102 + i * 0.067, 0.012, 0.062, 0.019, iron);
    });
    part('Hilltop court', high, [1115, 1190], () => {
      gable(0.121, 0, -0.019, 0.092, 0.127, 0.172, 0.063, stone, ochre);
      for (let i = 0; i < 10; i++) {
        const a = (tau * i) / 10,
          b = a + tau / 10;
        span(
          [0.217 * Math.sin(a), 0.217 * Math.cos(a)],
          [0.217 * Math.sin(b), 0.217 * Math.cos(b)],
          0.064,
          stone,
          0.023,
        );
      }
    });
    const houseRow = (prefix, coords, start, spacing = 8) => {
      coords.forEach(([x, z, r = 0, s = 1], i) =>
        part(
          prefix + ' ' + (i + 1),
          [x, 0, z, r, s],
          [start + i * spacing, start + i * spacing + 31],
          () => house(i % 3),
        ),
      );
    };
    houseRow(
      'Street',
      [
        [-0.36, -0.159, -0.2],
        [-0.19, -0.228, 0.11],
        [-0.196, 0.006, 0.02],
        [-0.091, 0.179, -0.12],
      ],
      1144,
      23,
    );
    part('Market square', [0.14, 0, -0.015], [1257, 1261], () => {
      brick(0, -0.012, 0, 0.405, 0.026, 0.31, bronze, 0.006);
      for (const s of both) {
        brick(0, 0.014, 0.15 * s, 0.4, 0.004, 0.007, brass);
        brick(0.196 * s, 0.014, 0, 0.007, 0.004, 0.3, brass);
      }
      for (let i = 0; i < 7; i++) brick(0, 0.012, -0.14 + i * 0.046, 0.394, 0.003, 0.003, brass);
    });
    part('Stalls', [0.14, 0.014, 0.01], [1258, 1276], () => {
      for (let i = 0; i < 3; i++) {
        const x = -0.12 + 0.119 * i;
        brick(x, 0, 0, 0.1, 0.042, 0.088, wood);
        for (const s of both) post(x + s * 0.042, 0, 0.04, 0.004, 0.079, brass);
        for (let j = 0; j < 5; j++)
          box(
            [x + (j - 2) * 0.02, 0.086, 0],
            [0.02, 0.013, 0.113],
            j % 2 === 0 ? [wine, teal, ochre][i] : ivory,
          ).rotation.x = 0.23;
      }
    });
    houseRow(
      'Market frontage',
      [
        [0.001, 0.254, -0.12, 0.82],
        [0.389, 0.186, -0.33],
        [0.442, 0.021, -0.35],
        [0.501, -0.165, 0.11],
        [0.289, -0.322, 0.12],
        [0.136, -0.362, 0.12],
        [-0.042, -0.369, 0.14],
      ],
      1258,
      6,
    );
    part('St Mary’s', [0.13, 0, -0.226], [1291, 1320], () => {
      gable(0, 0, 0, 0.177, 0.211, 0.166, 0.11, brickRed, roof);
      for (const s of both) {
        const h = s > 0 ? 0.309 : 0.388;
        brick(s * 0.101, 0, 0.08, 0.073, h, 0.079, brickRed);
        for (const v of [0.115, 0.208, h - 0.022])
          brick(s * 0.101, v, 0.08, 0.082, 0.012, 0.082, wall);
        arch(0.101 * s, h - 0.086, 0.12, 0.023, 0.054);
        if (s > 0) post(s * 0.101, h, 0.08, 0.062, 0.09, slate, 8, 0.004);
      }
      arch(0, 0.059, 0.084, 0.049, 0.11);
      beadAt(0, 0.204, 0.087, 0.023, gold);
    });
    part('Gothic spire', [0.029, 0.388, -0.146], [1478, 1481], () => {
      post(0, 0, 0, 0.063, 0.171, slate, 8, 0.004);
      for (let i = 0; i < 8; i++) {
        const a = (i * tau) / 8;
        post(0.054 * Math.cos(a), 0, 0.054 * Math.sin(a), 0.018, 0.081, slate, 7, 0.001);
      }
      beadAt(0, 0.172, 0, 0.011, gold);
      post(0, 0.17, 0, 0.003, 0.041, gold);
    });
    houseRow(
      'Outer houses',
      [
        [-0.459, -0.266, 0.4, 0.78],
        [0.49, 0.285, -0.6, 0.88],
        [0.594, 0.1, -1.1, 0.96],
        [0.31, 0.335, 0.1, 0.84],
        [-0.097, 0.371, 0.23, 0.8],
        [-0.04, -0.217, 0.08, 0.89],
      ],
      1326,
      17,
    );
    const edge = [
      [-0.62, -0.089],
      [-0.504, -0.387],
      [-0.21, -0.512],
      [0.24, -0.52],
      [0.528, -0.391],
      [0.69, -0.203],
      [0.703, 0.228],
      [0.459, 0.426],
      [0.196, 0.491],
      [0.053, 0.502],
      [-0.267, 0.454],
      [-0.595, 0.39],
      [-0.747, 0.108],
    ];
    const order = [2, 3, 1, 4, 0, 5, 6, 7, 9, 10, 11, 12];
    order.forEach((i, k) => {
      const a = edge[i],
        b = edge[(i + 1) % edge.length],
        year = k < 9 ? 1292 + k * 2 : 1336 + (k - 9) * 9;
      part('Town wall ' + i, [0, 0, 0], [year, year + 11], () => {
        span(a, b, i < 5 ? 0.136 : 0.091, stone, 0.042);
        if (i !== 9) tower(a[0], a[1], 0.046, i < 5 ? 0.181 : 0.134, roof);
      });
    });
    part('Gate', [0.125, 0, 0.496], [1304, 1319], () => {
      for (const s of both) tower(s * 0.074, 0, 0.046, 0.183, roof, wall);
      brick(0, 0.093, 0, 0.102, 0.047, 0.047, stone);
      mesh(new T.TorusGeometry(0.044, 0.015, 7, 20, Math.PI), brass, 0, 0.054, 0.025);
      for (const s of both) brick(s * 0.044, 0, 0.025, 0.024, 0.057, 0.021, brass);
      brick(0, -0.014, 0.084, 0.104, 0.021, 0.169, wood);
    });
  }

  if (kind === 'harbor') harbor();
  else town();
  const supports =
    kind === 'town'
      ? [
          [-0.61, 0.09],
          [-0.33, -0.32],
          [0.32, 0.3],
          [0.5, -0.22],
          [0, 0],
        ]
      : null;
  const { years } = subjects[kind];
  if (new URLSearchParams(location.search).has('live'))
    mountTimeline(kind, dayFromHistorical, historicalCivil);
  let lastDay = null;
  function tick(proxy, status) {
    const day = window.__worldTime?.state().day;
    if (day == null || day === lastDay) return false;
    lastDay = day;
    const y = historicalCivil(Math.floor(day)).year;
    const jan = (year) => dayFromHistorical({ year, month: 1, day: 1 });
    const year = y + (day - jan(y)) / (jan(y + 1) - jan(y));
    const within = y >= years[0] && y <= years.at(-1);
    const display = [];
    let dirty = false;
    for (let i = 0; i < steps.length; i++) {
      const {
        name,
        dates: [a, b, c, d],
        x,
        y,
        z,
        scale,
        move,
      } = steps[i];
      const p = model.children[i],
        q = proxy.children[i];
      const t = within
        ? (a ? ease((year - a) / (b - a)) : 1) * (c ? 1 - ease((year - c) / (d - c)) : 1)
        : 0;
      if (t > 0.001) display.push([name, +t.toFixed(4)]);
      // A change of date with unchanged buildings needs no new depth pass.
      if (steps[i].last === t) continue;
      steps[i].last = t;
      dirty = true;
      p.visible = q.visible = t > 0.001;
      if (!p.visible) continue;
      if (move === 'boat') {
        p.scale.setScalar(scale * t);
        p.position.set(x + (1 - t) * 0.13, y, z + (1 - t) * 0.18);
      } else {
        // Grow from the foundation. Keep the base in contact even halfway through a jump.
        const width = scale * Math.sqrt(t);
        p.scale.set(width, scale * t, width);
      }
      q.position.copy(p.position);
      q.scale.copy(p.scale);
    }
    status.year = year;
    status.active = display;
    return dirty;
  }
  return { model, supports, tick };
}

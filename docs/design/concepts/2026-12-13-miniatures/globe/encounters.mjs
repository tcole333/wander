// Two illustrative subjects for a single named place. The standards form one
// event mark. Both dates of Hagia Sophia use exactly the same core casting.
import * as T from 'three';
const tau = Math.PI * 2;
const signs = [-1, 1];

export function standards(k) {
  const {
    root,
    brass,
    bronze,
    iron,
    dark,
    metal,
    wood,
    rod,
    bead,
    hoop,
    wire,
    sheet,
    lathe,
    ball,
  } = k;
  root.name = 'Paired standards';
  const gold = metal(0xffcb71, 0.68, 0.36, 0.32);
  const trim = metal(0xeab950, 0.52, 0.46, 0.17, { side: T.DoubleSide });
  const colors = [0xb12a3d, 0x234b74].map((color) =>
    metal(color, 0.16, 0.54, 0.19, { map: k.cloth.map, side: T.DoubleSide }),
  );
  // A shallow knurled collet, like the foot of one of the instrument's pointers.
  lathe(
    0,
    0,
    0,
    [
      [0.001, -0.035],
      [0.164, -0.035],
      [0.177, 0.002],
      [0.177, 0.018],
      [0.15, 0.039],
      [0.14, 0.05],
      [0.01, 0.05],
    ],
    bronze,
  );
  hoop([0, 0.019, 0], 0.164, 0.009, brass, 'y');
  hoop([0, 0.042, 0], 0.138, 0.009, gold, 'y');
  k.cylinder(0.124, 0.018, 0.05, dark);
  for (let i = 0; i < 28; i++) {
    const a = (tau * i) / 28;
    ball(0.006, 0.151 * Math.sin(a), 0.034, 0.151 * Math.cos(a), gold);
  }
  // The colors and ornaments belong to the instrument. They stand for no regiment.
  for (const s of signs) {
    const mat = colors[s > 0 ? 1 : 0],
      z = 0.025 * s;
    const shaft = (t) => [s * (0.357 * t - 0.08), 0.047 + t * 0.939, z];
    rod(shaft(0), shaft(1), 0.017, wood, 16);
    rod(shaft(0.016), shaft(0.168), 0.021, brass, 16);
    rod(shaft(0.523), shaft(0.988), 0.022, bronze, 12);
    for (const t of [0.04, 0.148, 0.52, 0.54, 0.665, 0.82, 0.929, 0.973])
      rod(shaft(t), shaft(t + 0.013), 0.027, gold, 16);
    bead(shaft(1), [0.036, 0.042, 0.036], gold, 16);
    bead(shaft(1.044), [0.012, 0.014, 0.012], brass, 14);
    // A ruled cloth with its hoist fixed to the staff. Carry trim over the folds.
    const fabric = (u, v, dz = 0) => {
      const p = shaft(0.56 + v * 0.348);
      return [
        p[0] + s * (0.014 + 0.481 * u - 0.013 * Math.sin(u * 9) * Math.sin(v * Math.PI)),
        p[1] -
          0.121 * u -
          0.041 * Math.sin(Math.PI * u) +
          0.025 * u * Math.sin(2 * Math.PI * u + v * 2.7),
        p[2] +
          (0.107 * Math.sin(7.8 * u - 0.61 * v + 0.54 * s) + 0.027 * Math.sin(14 * u + 2 * v)) *
            Math.sqrt(u) +
          dz,
      ];
    };
    sheet(20, 54, (u, v) => fabric(u, v), mat, s < 0);
    const trace = (fn, r, finish, n = 32) =>
      wire(
        Array.from({ length: n + 1 }, (_, j) => fn(j / n)),
        r,
        finish,
        n,
        6,
      );
    for (const t of [0, 1]) {
      trace((a) => fabric(t, a), 0.0064, trim, 18);
      trace((a) => fabric(a, t), 0.0064, trim);
      trace((a) => fabric(a, 0.05 + t * 0.9), 0.00265, trim);
      trace((a) => fabric(0.048 + t * 0.906, a), 0.00265, trim, 18);
    }
    for (let j = 0; j < 20; j++) {
      const a = fabric(1, (j + 0.5) / 20);
      const b = [a[0] + s * 0.019, a[1] - 0.011, a[2] - 0.003];
      rod(a, b, 0.0037, trim, 6);
    }
    // Both sides of the cloth carry the same stitched sun.
    for (const sign of signs) {
      const ray = (a, r) =>
        fabric(0.5 + r * Math.cos(a), 0.5 + 1.38 * r * Math.sin(a), sign * 0.003);
      trace((t) => ray(t * tau, 0.129), 0.0056, trim);
      trace((t) => ray(t * tau, 0.086), 0.0032, trim, 24);
      for (let i = 0; i < 12; i++) {
        const a = (tau * i) / 12;
        trace((t) => ray(a, 0.143 + t * (i % 2 ? 0.048 : 0.084)), 0.0047, trim, 5);
      }
      bead(fabric(0.5, 0.5, sign * 0.005), [0.021, 0.023, 0.007], gold, 14);
    }
    for (const f of signs) {
      const p = shaft(0.966),
        tip = [p[0] - s * (0.061 + f * 0.028), p[1] - 0.25 - f * 0.045, p[2] + 0.026 * f];
      wire(
        [
          p,
          [p[0] - 0.066 * s, p[1] - 0.031, p[2] + 0.039 * f],
          [tip[0] - 0.019 * s, tip[1] + 0.124, tip[2]],
          tip,
        ],
        0.0045,
        trim,
        17,
      );
      bead(tip, [0.014, 0.017, 0.014], gold);
      k.taper(tip, [tip[0], tip[1] - 0.046, tip[2]], 0.005, 0.017, trim, 10);
    }
  }
  hoop([0, 0.257, 0.048], 0.054, 0.008, gold, 'z', 26);
  bead([0, 0.257, 0.048], [0.05, 0.05, 0.023], iron, 14);
  bead([0, 0.257, 0.069], [0.025, 0.025, 0.013], gold, 12);
  return root;
}

// In the two chosen years the central dome, half domes and arcades stay legible
// at the same footprint. Suppress the later towers in the Byzantine view.
export function basilica(k, ottoman) {
  const { root, metal, brass, bronze, dark, rod, wire, bead, box, taper, mesh, hoop } = k;
  root.name = ottoman ? 'Hagia Sophia · 1650' : 'Hagia Sophia · 1100';
  const ashlar = metal(0xe5bc8b, 0.29, 0.57, 0.12);
  const brick = metal(0xb1603d, 0.38, 0.49, 0.13);
  const ivory = metal(0xf2daa9, 0.22, 0.49, 0.14);
  const lead = metal(0x48666a, 0.65, 0.43, 0.18);
  const gold = metal(0xe9b45a, 0.7, 0.36, 0.19);
  const seam = metal(0x7d946e, 0.68, 0.41);
  function block(x, z, w, d, a, b, m, r = 0.004) {
    return box([x, (a + b) / 2, z], [w, b - a, d], m, r);
  }
  // A low sill sinks into the relief. Long axis west to east in model space.
  block(0, 0, 1.29, 0.96, -0.082, 0.012, bronze, 0.014);
  block(0, 0, 1.266, 0.932, 0.012, 0.031, brass);
  block(0, 0, 1.22, 0.887, 0.031, 0.049, brick);
  block(0, 0, 1.068, 0.78, 0.047, 0.259, ashlar);
  block(0, 0, 1.09, 0.805, 0.243, 0.268, brass);
  block(0, 0, 1.105, 0.818, 0.267, 0.295, lead, 0.012);
  // Arcade openings are round heads set on dark rectangular reveals.
  function windowAt(x, y, z, w, h, side = false) {
    box([x, y + (h - w / 2) / 2, z], side ? [0.014, h - w / 2, w] : [w, h - w / 2, 0.014], dark);
    const arc = mesh(new T.CylinderGeometry(w / 2, w / 2, 0.014, 10), dark, x, y + h - w / 2, z);
    if (side) arc.rotation.z = Math.PI / 2;
    else arc.rotation.x = Math.PI / 2;
  }
  // Lower aisles and the great arched tympana of the north and south walls.
  block(0, 0, 0.598, 0.566, 0.265, 0.57, brick);
  for (const s of signs) {
    for (let j = -8; j <= 8; j++) {
      const x = 0.058 * j;
      windowAt(x, 0.072, 0.391 * s, 0.029, 0.068);
      windowAt(x, 0.17, 0.391 * s, 0.022, 0.044);
    }
    block(0, 0.389 * s, 1.08, 0.036, 0.146, 0.159, ivory);
    block(0, 0.39 * s, 1.08, 0.032, 0.226, 0.239, brick);
    for (let j = -3; j <= 3; j++) {
      const x = 0.166 * j;
      block(x, 0.404 * s, 0.043, 0.073, 0.045, 0.195, brick);
      block(x, 0.405 * s, 0.052, 0.079, 0.19, 0.201, brass);
      block(x, 0.4 * s, 0.03, 0.043, 0.2, 0.243, ashlar);
    }
    for (const j of signs) {
      const x = 0.284 * j;
      block(x, 0.322 * s, 0.087, 0.142, 0.285, 0.551, ashlar);
      block(x, 0.319 * s, 0.099, 0.158, 0.544, 0.56, brass);
      block(x, 0.315 * s, 0.099, 0.156, 0.56, 0.587, lead, 0.009);
      block(x, 0.398 * s, 0.064, 0.088, 0.046, 0.322, ashlar);
      block(x, 0.401 * s, 0.078, 0.092, 0.315, 0.335, lead);
    }
    const a = mesh(new T.CylinderGeometry(0.249, 0.249, 0.028, 44), ashlar, 0, 0.315, 0.29 * s);
    a.rotation.x = Math.PI / 2;
    for (const [r, h, m] of [
      [0.252, 0.017, brass],
      [0.229, 0.007, brick],
    ]) {
      mesh(new T.TorusGeometry(r, h, 6, 38, Math.PI), m, 0, 0.315, s * 0.31);
    }
    for (let n = -3; n <= 3; n++) windowAt(n * 0.056, 0.316, 0.306 * s, 0.032, 0.072);
    for (let n = -2; n <= 2; n++) windowAt(n * 0.057, 0.413, 0.306 * s, 0.028, 0.064);
    block(0, 0.307 * s, 0.44, 0.02, 0.391, 0.403, brick);
  }
  // Recessed east wall openings and the apse's banded masonry.
  for (const s of signs)
    for (let j = 0; j < 4; j++) {
      for (const [y, h] of [
        [0.076, 0.064],
        [0.166, 0.048],
      ])
        windowAt(0.538, y, s * (0.154 + j * 0.061), 0.031, h, true);
    }
  for (const s of signs) block(0.535, 0.251 * s, 0.032, 0.268, 0.145, 0.158, ivory);
  // West entrance, east apse and the small exedrae below the half domes.
  block(-0.557, 0, 0.117, 0.67, 0.047, 0.207, brick);
  block(-0.56, 0, 0.126, 0.695, 0.202, 0.221, brass);
  block(-0.56, 0, 0.13, 0.699, 0.221, 0.246, lead);
  for (let n = -4; n <= 4; n++)
    windowAt(-0.618, 0.065, 0.07 * n, 0.041, n === 0 ? 0.13 : 0.099, true);
  function drum(x, y, z, r, h, m, n = 32) {
    mesh(new T.CylinderGeometry(r, r, h, n), m, x, y + h / 2, z);
  }
  function cap(x, y, z, r, h, segments, half = 0) {
    const start = half === -1 ? Math.PI : 0,
      span = half ? Math.PI : tau;
    const dome = mesh(
      new T.SphereGeometry(r, segments * 2, 14, -Math.PI / 2, span, 0, Math.PI / 2),
      lead,
      x,
      y,
      z,
    );
    dome.scale.y = h / r;
    if (half === 1) dome.rotation.y = Math.PI;
    for (let j = 0; j < segments; j++) {
      const a = start + (span * j) / segments;
      const points = Array.from({ length: 10 }, (_, i) => {
        const t = 0.022 + (i * 1.55) / 9,
          radius = (r + 0.001) * Math.sin(t);
        return [x + radius * Math.sin(a), y + h * Math.cos(t), z + radius * Math.cos(a)];
      });
      wire(points, 0.0029, seam, 10, 5);
    }
    if (half) {
      const rim = mesh(new T.TorusGeometry(r, 0.008, 6, 26, Math.PI), brass, x, y, z);
      rim.rotation.x = Math.PI / 2;
      rim.rotation.z = (-half * Math.PI) / 2;
    } else hoop([x, y, z], r, 0.009, brass, 'y', 36);
  }
  drum(0.513, 0.049, 0, 0.119, 0.261, brick, 10);
  for (const b of [0.079, 0.14, 0.234, 0.269]) drum(0.513, b, 0, 0.122, 0.011, ashlar, 10);
  for (const s of [-2, -1, 0, 1, 2]) {
    const a = (tau * s) / 10;
    const window = box(
      [0.513 + Math.cos(a) * 0.119, 0.193, Math.sin(a) * 0.119],
      [0.012, 0.063, 0.027],
      dark,
    );
    window.rotation.y = -a;
  }
  drum(0.513, 0.296, 0, 0.125, 0.021, ivory, 10);
  cap(0.513, 0.315, 0, 0.124, 0.086, 12);
  for (const s of signs) {
    drum(s * 0.285, 0.285, 0, 0.233, 0.118, ashlar);
    drum(s * 0.285, 0.39, 0, 0.247, 0.022, brass);
    cap(s * 0.285, 0.414, 0, 0.246, 0.177, 12, s);
    for (const j of signs) {
      drum(s * 0.44, 0.288, j * 0.197, 0.106, 0.05, brick, 12);
      cap(s * 0.44, 0.34, j * 0.197, 0.113, 0.078, 10);
    }
  }
  drum(0, 0.546, 0, 0.298, 0.114, ashlar, 40);
  drum(0, 0.56, 0, 0.318, 0.021, brass, 40);
  drum(0, 0.653, 0, 0.321, 0.018, bronze, 40);
  for (let i = 0; i < 40; i++) {
    const a = (tau * i) / 40,
      x = Math.sin(a),
      z = Math.cos(a);
    const opening = box([x * 0.299, 0.615, z * 0.299], [0.022, 0.057, 0.01], dark);
    opening.rotation.y = a;
    bead([x * 0.299, 0.641, z * 0.299], [0.011, 0.011, 0.011], dark, 8);
    const pier = box([x * 0.308, 0.593, z * 0.308], [0.022, 0.097, 0.021], ivory);
    pier.rotation.y = a + Math.PI / 40;
    pier.position.set(
      0.306 * Math.sin(a + Math.PI / 40),
      0.612,
      0.306 * Math.cos(a + Math.PI / 40),
    );
  }
  cap(0, 0.673, 0, 0.318, 0.199, 40);
  drum(0, 0.87, 0, 0.031, 0.015, gold);
  bead([0, 0.902, 0], [0.014, 0.022, 0.014], brass);
  if (!ottoman) {
    rod([0, 0.891, 0], [0, 0.999, 0], 0.007, gold);
    rod([-0.034, 0.965, 0], [0.034, 0.965, 0], 0.007, gold);
  } else {
    rod([0, 0.88, 0], [0, 0.952, 0], 0.007, gold);
    const moon = mesh(new T.TorusGeometry(0.034, 0.006, 7, 24, 1.47 * Math.PI), gold, 0, 0.98, 0);
    moon.rotation.z = 0.765 * Math.PI;
    for (const i of signs)
      for (const j of signs) {
        const x = 0.586 * i,
          z = 0.426 * j,
          wall = i === 1 && j === 1 ? brick : ivory;
        const tube = (a, b, ra, rb, m) => taper([x, a, z], [x, b, z], ra, rb, m, 16);
        tube(0.027, 0.23, 0.064, 0.06, wall);
        tube(0.23, 0.31, 0.061, 0.034, wall);
        tube(0.31, 0.84, 0.035, 0.027, wall);
        for (const h of [0.303, 0.383, 0.761, 0.815])
          tube(h, h + 0.009, 0.037 - 0.012 * (h - 0.31), 0.037 - 0.012 * (h - 0.31), bronze);
        for (let j = 0; j < 12; j++) {
          const a = (tau * j) / 12;
          rod(
            [x + 0.034 * Math.sin(a), 0.318, z + 0.034 * Math.cos(a)],
            [x + 0.027 * Math.sin(a), 0.82, z + 0.027 * Math.cos(a)],
            0.0023,
            wall,
            5,
          );
          rod(
            [x + 0.051 * Math.sin(a), 0.876, z + 0.051 * Math.cos(a)],
            [x + 0.051 * Math.sin(a), 0.903, z + 0.051 * Math.cos(a)],
            0.004,
            bronze,
            5,
          );
        }
        tube(0.82, 0.874, 0.029, 0.058, brass);
        tube(0.873, 0.909, 0.051, 0.051, wall);
        tube(0.903, 0.914, 0.058, 0.058, gold);
        tube(0.913, 1.014, 0.026, 0.025, wall);
        tube(1.014, 1.027, 0.031, 0.031, brass);
        tube(1.027, 1.195, 0.038, 0.003, lead);
        tube(1.164, 1.208, 0.009, 0.003, brass);
        bead([x, 1.212, z], [0.01, 0.014, 0.01], gold, 8);
      }
  }
  return root;
}

// A schematic engraving between the two attested stops. The two serpentine
// bends join at the midpoint. Their form and the caravan's position are illustrative.
// Compute on the same globe direction as the relief so the line follows ridges.
export function saltInlay() {
  return `
  vec3 here = normalize(vLookPos);
  vec2 ll = degrees(vec2(atan(here.x,here.z),asin(here.y)));
  vec2 a = studySpan.xy, b = studySpan.zw;
  vec2 along = normalize(b-a), across = vec2(-along.y,along.x);
  float len = length(b-a);
  float t = dot(ll-a,along)/len;
  float bend=.108*sin(12.566371*t)*sin(6.283185*t);
  float off = (dot(ll-a,across)-bend)*.94;
  float px = clamp(fwidth(off),.00002,.12);
  float w = clamp(.85*px,.0028,.016);
  float stop = min(distance(ll,a),distance(ll,b));
  float dist = abs(off);
  float etch=1.-smoothstep(1.7*w,2.6*w+px,dist);
  float gilt=1.-smoothstep(.36*w,.7*w+.7*px,dist);
  float segment=step(0.,t)*step(t,1.)*smoothstep(.041,.08,stop);
  float dash=smoothstep(.08,.14,abs(fract(t*39.)-.5));
  float rim=1.-smoothstep(.010,.017+px,abs(stop-.056));
  float dotMark=1.-smoothstep(.022,.028+px,stop);
  outgoingLight*=1.-.84*max(segment*etch,1.-smoothstep(.073,.092+px,stop));
  outgoingLight+=vec3(.985,.53,.14)*(.87*segment*gilt*dash+rim+dotMark);
 `;
}

// The enlarged monument sits just inland. A small point keeps the actual site clear.
export function siteLeader() {
  return `
  vec3 here = normalize(vLookPos);
  vec2 ll = degrees(vec2(atan(here.x,here.z),asin(here.y)));
  vec2 site=studySpan.zw;
  vec2 d=(ll-site)*vec2(cos(radians(site.y)),1.);
  vec2 reach = (studySpan.xy-site)*vec2(cos(radians(site.y)),1.);
  float t=clamp(dot(d,reach)/dot(reach,reach),0.,1.);
  float off=length(d-reach*t);
  float px=clamp(length(fwidth(d))*.55,.0003,.013);
  float r=length(d)/px;
  float line=(1.-smoothstep(.32,1.15,off/px))*smoothstep(6.,7.,r);
  float ring=1.-smoothstep(.5,1.5,abs(r-6.));
  float pin=1.-smoothstep(2.4,3.3,r);
  outgoingLight*=1.-.85*max(1.-smoothstep(8.,9.,r),1.-smoothstep(1.4,2.6,off/px));
  outgoingLight+=vec3(1.19,.664,.202)*(line*.81+ring+pin*1.3);
 `;
}

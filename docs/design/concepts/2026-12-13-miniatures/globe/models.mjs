import { saltInlay, siteLeader } from 'virtual:encounters';
import { sound } from 'virtual:sound';
import { growingPlace } from 'virtual:growth';
import { castStudy } from 'virtual:casts';
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { dirOf, tangents } from '../story/effects/geo';

const PI = Math.PI;
const v = (...xyz) => new T.Vector3(...xyz);
const metal = (color, metalness = 0.8, roughness = 0.37, coat = 0.16, extra = {}) =>
  new T.MeshPhysicalMaterial({
    color,
    metalness,
    roughness,
    clearcoat: coat,
    clearcoatRoughness: 0.3,
    envMapIntensity: 1.32,
    ...extra,
  });
function workshop() {
  const brass = metal(0xe1ad62, 0.81, 0.39),
    bronze = metal(0x97653a, 0.77, 0.43);
  const iron = metal(0x37302b, 0.7, 0.45),
    steel = metal(0x56504b, 0.76, 0.39);
  const dark = metal(0x211716, 0.3, 0.54),
    oak = metal(0x895032, 0.18, 0.44, 0.1);
  const root = new T.Group();
  function mesh(geo, mat, x = 0, y = 0, z = 0, parent = root) {
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  const cylinder = (r, h, y, mat = brass, n = 48, top = r) =>
    mesh(new T.CylinderGeometry(top, r, h, n), mat, 0, y);
  const ball = (r, x, y, z, mat = brass) => mesh(new T.SphereGeometry(r, 10, 7), mat, x, y, z);
  function ring(r, wire, y, mat = brass, n = 64) {
    const m = mesh(new T.TorusGeometry(r, wire, 8, n), mat, 0, y);
    m.rotation.x = PI / 2;
    return m;
  }
  function lathe(profile, mat, n = 64) {
    return mesh(
      new T.LatheGeometry(
        profile.map((p) => new T.Vector2(...p)),
        n,
      ),
      mat,
    );
  }
  function bar(a, b, r, mat = brass, n = 10) {
    const m = mesh(new T.CylinderGeometry(r, r, a.distanceTo(b), n), mat);
    m.position.lerpVectors(a, b, 0.5);
    m.quaternion.setFromUnitVectors(v(0, 1, 0), b.clone().sub(a).normalize());
    return m;
  }
  function panel(w, h, dep, angle, r, y, mat, slope = 0) {
    const m = mesh(new T.BoxGeometry(w, h, dep), mat, Math.sin(angle) * r, y, Math.cos(angle) * r);
    m.rotation.order = 'YXZ';
    m.rotation.y = angle;
    m.rotation.x = slope;
    return m;
  }
  function around(n, fn, offset = 0) {
    for (let j = 0; j < n; j++) fn(offset + (2 * PI * j) / n, j);
  }
  const radial = (a, r, y) => v(Math.sin(a) * r, y, Math.cos(a) * r);
  return {
    root,
    brass,
    bronze,
    iron,
    steel,
    dark,
    oak,
    mesh,
    cylinder,
    ball,
    ring,
    lathe,
    bar,
    panel,
    around,
    radial,
  };
}

// The grain remains on the finished piece as it turns in the lamp.
function stipple() {
  const n = 256,
    pixels = new Uint8Array(n * n * 4);
  let seed = 17;
  for (let i = 0; i < n * n; i++) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    const q = seed / 4294967296;
    const a = 227 + Math.floor(28 * q) - (q < 0.038 ? 34 : 0);
    pixels.set([a, a, a, 255], i * 4);
  }
  const tex = new T.DataTexture(pixels, n, n);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.magFilter = T.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function lantern() {
  const {
    root,
    brass,
    bronze,
    iron,
    steel,
    dark,
    oak,
    mesh,
    cylinder,
    ball,
    ring,
    lathe,
    bar,
    panel,
    around,
    radial,
  } = workshop();
  const grain = stipple();
  const ivory = metal(0xe2c89f, 0.22, 0.36, 0.4, {
    map: grain,
    bumpMap: grain,
    bumpScale: 0.18,
    roughnessMap: grain,
  });
  const copper = metal(0x515049, 0.67, 0.4);
  const honey = metal(0xef980f, 0.37, 0.23, 0.26, { emissive: 0xff8f16, emissiveIntensity: 0.49 });
  const amber = metal(0xffc961, 0.2, 0.2, 0.42, { emissive: 0xffaa32, emissiveIntensity: 0.85 });
  const glass = metal(0xb1c9cd, 0.34, 0.16, 0.42, {
    opacity: 0.17,
    transparent: true,
    depthWrite: false,
  });
  lathe(
    [
      [0, -0.052],
      [0.163, -0.052],
      [0.163, 0.017],
      [0.16, 0.023],
      [0, 0.023],
    ],
    iron,
  );
  ring(0.161, 0.003, 0.016, bronze);
  const enamel = lathe(
    [
      [0, 0.019],
      [0.158, 0.019],
      [0.157, 0.026],
      [0.149, 0.075],
      [0.085, 0.647],
      [0.086, 0.674],
      [0, 0.674],
    ],
    ivory,
  );
  const { position, uv } = enamel.geometry.attributes;
  for (let i = 0; i < uv.count; i++) uv.setY(i, position.getY(i));
  around(12, (a) => ball(0.0045, ...radial(a, 0.162, 0.009).toArray(), brass));
  // Narrow recessed-looking doors and windows in the sloped wall.
  function frame(a, y, w, h, door = false) {
    const radius = 0.149 - (y - 0.075) * 0.112;
    const rect = (W, H, Y, Z, M, angle = a) =>
      panel(W, H, 0.003, angle, radius + Z - (Y - y) * 0.112, Y, M, -0.111);
    rect(w + 0.009, h + 0.008, y, 0.001, bronze);
    rect(w + 0.003, h + 0.004, y, 0.003, brass);
    rect(w, h, y, 0.005, dark);
    if (door) {
      rect(w - 0.008, h - 0.006, y, 0.006, oak);
      for (const yy of [y - 0.031, y + 0.031]) rect(w * 0.29, 0.006, yy, 0.009, brass, a + 0.091);
      ball(0.0036, ...radial(a - 0.081, radius + 0.011, y).toArray());
    } else rect(w + 0.008, 0.005, y - h * 0.5, 0.006, brass);
  }
  frame(-0.37, 0.071, 0.043, 0.099, true);
  for (const y of [0.302, 0.435, 0.568]) frame(0.92, y, 0.018, 0.05);
  // Corbels, a turned brass balcony and an open two-rail gallery.
  around(10, (a) => bar(radial(a, 0.084, 0.608), radial(a, 0.113, 0.654), 0.0052, bronze, 6));
  lathe(
    [
      [0.072, 0.639],
      [0.104, 0.644],
      [0.116, 0.651],
      [0.116, 0.671],
      [0.111, 0.675],
      [0, 0.675],
    ],
    brass,
  );
  ring(0.114, 0.0035, 0.65, bronze);
  ring(0.116, 0.003, 0.671);
  cylinder(0.11, 0.003, 0.675, iron);
  around(14, (a) => {
    ball(0.0041, ...radial(a, 0.116, 0.661).toArray());
    bar(radial(a, 0.109, 0.676), radial(a, 0.109, 0.725), 0.0027);
  });
  ring(0.109, 0.0034, 0.726);
  ring(0.109, 0.00155, 0.701, bronze);
  cylinder(0.073, 0.023, 0.687, iron, 12);
  ring(0.073, 0.003, 0.697, bronze, 12);
  // Amber glass with separate radial lens bands behind the mullions.
  cylinder(0.041, 0.015, 0.702, bronze);
  lathe(
    [
      [0, 0.707],
      [0.043, 0.707],
      [0.045, 0.731],
      [0.043, 0.747],
      [0.038, 0.765],
      [0.027, 0.782],
      [0.012, 0.79],
      [0, 0.79],
    ],
    amber,
  );
  for (let j = 0; j < 9; j++)
    ring(0.043 - Math.max(0, j - 4) ** 2 * 0.0013, 0.0032, 0.711 + j * 0.009, honey, 40);
  const panes = mesh(new T.CylinderGeometry(0.066, 0.066, 0.102, 10, 1, true), glass, 0, 0.749);
  panes.name = 'glass';
  around(10, (a) => bar(radial(a, 0.066, 0.697), radial(a, 0.066, 0.801), 0.0034, iron, 8));
  ring(0.067, 0.003, 0.753, bronze, 10);
  cylinder(0.078, 0.012, 0.805, iron, 10);
  ring(0.077, 0.0028, 0.805, bronze, 10);
  cylinder(0.082, 0.041, 0.832, copper, 10, 0.018);
  around(10, (a) => bar(radial(a, 0.081, 0.812), radial(a, 0.016, 0.854), 0.0018, bronze, 6));
  ring(0.08, 0.0026, 0.812, brass, 10);
  cylinder(0.018, 0.009, 0.856);
  cylinder(0.008, 0.02, 0.867, bronze);
  ball(0.012, 0, 0.88, 0);
  root.name = 'Lighthouse';
  return root;
}

function oakGrain() {
  const n = 256,
    pixels = new Uint8Array(n * n * 4);
  let seed = 1193;
  function rnd() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const streaks = Array.from({ length: n }, () => rnd());
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const u = i / n,
        warp = 3.1 * Math.sin(2 * PI * u + 0.022 * j) + 1.7 * Math.sin(6 * PI * u + 0.034 * j);
      const k = j + warp,
        w = streaks[(Math.floor(k) + n) % n];
      const shade =
        158 +
        29 * Math.cos(0.31 * k) +
        34 * Math.sin(0.88 * k) +
        22 * Math.sin(1.74 * k) +
        70 * (w - 0.5) +
        24 * (rnd() - 0.5);
      const a = Math.min(255, Math.max(44, shade));
      pixels.set([a, a, a, 255], 4 * (j * n + i));
    }
  const tex = new T.DataTexture(pixels, n, n);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.magFilter = T.LinearFilter;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

// Paired rims and deep oak buckets share an axle with both bearings.
function waterwheel() {
  const { root, brass, bronze, iron, steel, oak, mesh, ball, bar, around } = workshop();
  root.name = 'Waterwheel';
  const texture = oakGrain();
  const wood = metal(0x9e754b, 0.23, 0.49, 0.15, {
    map: texture,
    bumpMap: texture,
    bumpScale: 0.12,
  });
  const edge = metal(0xb89b68, 0.39, 0.45, 0.12, {
    map: texture,
    bumpMap: texture,
    bumpScale: 0.11,
  });
  const axle = 0.441;
  function box(w, h, d, x, y, z, mat = wood, angle = 0) {
    const b = new RoundedBoxGeometry(w, h, d, 1, 0.004);
    if (mat === wood || mat === edge) {
      const { uv, position } = b.attributes;
      for (let i = 0; i < uv.count; i++) {
        const px = position.getX(i),
          py = position.getY(i),
          pz = position.getZ(i);
        uv.setXY(i, 2 * (h > w ? py : pz) + x, 2 * (h > w ? px + 0.6 * pz : px + py) + z);
      }
    }
    const m = mesh(b, mat, x, y, z);
    m.rotation.z = angle;
    return m;
  }
  function circle(r, length, z, mat, inner = 0) {
    const geo = inner
      ? new T.RingGeometry(inner, r, 72)
      : new T.CylinderGeometry(r, r, length, 64, 1, false);
    const m = mesh(geo, mat, 0, axle, z);
    if (!inner) m.rotation.x = PI * 0.5;
    return m;
  }
  function band(r, d, z, mat) {
    const m = mesh(new T.CylinderGeometry(r, r, d, 72, 1, true), mat, 0, axle, z);
    m.rotation.x = PI / 2;
    return m;
  }
  function lip(r, z, t = 0.004, mat = brass) {
    mesh(new T.TorusGeometry(r, t, 8, 80), mat, 0, axle, z);
  }
  function timber(x0, y0, x1, y1, z, width, depth, mat = wood) {
    box(
      width,
      Math.hypot(x1 - x0, y1 - y0),
      depth,
      (x0 + x1) / 2,
      (y0 + y1) / 2,
      z,
      mat,
      Math.atan2(x0 - x1, y1 - y0),
    );
  }
  for (const sign of [-1, 1]) {
    const z = sign * 0.117;
    // A rim with an open middle, inside wall, face and tire.
    band(0.423, 0.037, z, bronze);
    band(0.355, 0.037, z, oak).material.side = T.DoubleSide;
    for (const side of [-1, 1]) {
      const flange = circle(0.423, 0, z + side * 0.0185, wood, 0.355);
      const { uv, position } = flange.geometry.attributes;
      for (let i = 0; i < uv.count; i++) {
        const x = position.getX(i),
          y = position.getY(i);
        uv.setXY(i, (6 * Math.atan2(x, y)) / (2 * PI), Math.hypot(x, y) * 3);
      }
      if (side < 0) flange.rotation.y = PI;
    }
    lip(0.421, z + sign * 0.019, 0.0062);
    lip(0.356, z + sign * 0.019, 0.0037, brass);
    lip(0.424, z - sign * 0.014, 0.0035);
    around(
      8,
      (a) => {
        const x = Math.cos(a),
          y = Math.sin(a);
        timber(0.045 * x, axle + 0.045 * y, 0.386 * x, axle + 0.386 * y, z, 0.05, 0.04, wood);
        box(0.053, 0.064, 0.012, 0.388 * x, axle + 0.388 * y, z + sign * 0.022, bronze, a);
        ball(0.008, x * 0.387, axle + y * 0.387, z + sign * 0.03, brass);
      },
      0.23,
    );
    circle(0.102, 0.07, z, oak);
    circle(0.095, 0.008, z + sign * 0.032, bronze);
    lip(0.099, z + sign * 0.03, 0.0046);
    circle(0.067, 0.017, z + sign * 0.042, brass);
    circle(0.044, 0.031, z + sign * 0.053, bronze);
    lip(0.041, z + sign * 0.068, 0.0044);
    around(6, (a) =>
      ball(0.0049, 0.055 * Math.cos(a), axle + 0.055 * Math.sin(a), z + sign * 0.054),
    );
    // The splayed bearing frames stand on the globe, clear of the buckets.
    const az = sign * 0.258;
    for (const side of [-1, 1]) {
      const x = side * 0.144;
      timber(x, 0.015, side * 0.018, axle - 0.043, az, 0.046, 0.051);
      box(0.068, 0.041, 0.077, x, 0.004, az, bronze);
      box(0.073, 0.009, 0.081, x, 0.023, az, brass);
      ball(0.006, x * 0.94, 0.042, az + sign * 0.026);
    }
    box(0.206, 0.028, 0.044, 0, 0.106, az, oak);
    box(0.16, 0.03, 0.068, 0, axle - 0.043, az, bronze);
    box(0.17, 0.01, 0.076, 0, axle - 0.025, az, brass);
    box(0.084, 0.032, 0.063, 0, axle - 0.009, az, steel);
    circle(0.043, 0.065, az, steel);
    lip(0.04, az + sign * 0.033, 0.004);
    circle(0.028, 0.015, az + sign * 0.039, brass);
    circle(0.018, 0.008, az + sign * 0.046, iron);
  }
  // Separate canted boards leave real openings between the two faces.
  around(28, (a, i) => {
    const x = Math.cos(a),
      y = Math.sin(a);
    box(0.098, 0.014, 0.21, 0.368 * x, axle + 0.368 * y, 0, i % 3 ? wood : oak, a + 0.26);
    box(
      0.012,
      0.016,
      0.211,
      0.368 * x + 0.044 * Math.cos(a + 0.26),
      axle + 0.368 * y + 0.044 * Math.sin(a + 0.26),
      0,
      edge,
      a + 0.26,
    );
    for (const sign of [-1, 1]) ball(0.004, 0.424 * x, axle + 0.424 * y, sign * 0.117);
  });
  circle(0.029, 0.522, 0, steel);
  circle(0.065, 0.192, 0, oak);
  return root;
}

// One draw per finish for the static inspection views.
function batch(model) {
  const result = new T.Group(),
    groups = new Map();
  result.name = model.name;
  model.updateMatrixWorld(true);
  for (const part of model.children) {
    const g = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone();
    g.applyMatrix4(part.matrixWorld);
    if (!groups.has(part.material)) groups.set(part.material, []);
    groups.get(part.material).push(g);
    part.geometry.dispose();
  }
  for (const [material, parts] of groups) {
    const solid = new T.Mesh(mergeGeometries(parts), material);
    if (material.transparent) solid.name = 'glass';
    solid.receiveShadow = true;
    result.add(solid);
    parts.forEach((p) => p.dispose());
  }
  return result;
}

// Export the unscaled cast. All the lighting, the ground contact and the
// extra shadow map belong to Wander. Keep the source's paint in the file.
async function exportCast(model) {
  const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const copy = model.clone(true);
  const colorMaps = new Map();
  for (const piece of copy.children) {
    const m = (piece.material = piece.material.clone());
    m.name = copy.name + ' · ' + m.color.getHexString();
    // The study's tiling grain is linear. glTF base color uses sRGB.
    if (m.map?.isDataTexture) {
      const original = m.map;
      if (!colorMaps.has(original)) {
        const { width, height, data } = original.image;
        const bytes = data.slice();
        for (let i = 0; i < bytes.length; i++)
          if (i % 4 !== 3) {
            const c = bytes[i] / 255;
            bytes[i] = Math.round(
              255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055),
            );
          }
        const texture = new T.DataTexture(bytes, width, height);
        texture.colorSpace = T.SRGBColorSpace;
        texture.wrapS = texture.wrapT = T.RepeatWrapping;
        texture.magFilter = T.LinearFilter;
        texture.minFilter = T.LinearMipmapLinearFilter;
        colorMaps.set(original, texture);
      }
      m.map = colorMaps.get(original);
    }
    if (m.roughnessMap?.isDataTexture) {
      const { width, height, data } = m.roughnessMap.image;
      const bytes = data.slice();
      for (let j = 2; j < bytes.length; j += 4) bytes[j] = 255;
      m.roughnessMap = m.metalnessMap = new T.DataTexture(bytes, width, height);
      m.roughnessMap.wrapS = m.roughnessMap.wrapT = T.RepeatWrapping;
    }
  }
  const glb = await new GLTFExporter().parseAsync(copy, { binary: true });
  const decoded = await new GLTFLoader().parseAsync(glb, '');
  const triangleCount = (group) => {
    let count = 0;
    group.traverse((p) => {
      if (p.isMesh) count += (p.geometry.index?.count ?? p.geometry.attributes.position.count) / 3;
    });
    return count;
  };
  if (triangleCount(decoded.scene) !== triangleCount(model)) throw Error('Incomplete GLB');
  const url = await new Promise((done, fail) => {
    const r = new FileReader();
    r.onload = () => done(r.result);
    r.onerror = fail;
    r.readAsDataURL(new Blob([glb]));
  });
  return url.split(',')[1];
}

// Query the displaced mesh at a handful of contacts once the view has settled.
// This readback belongs to the capture tool and never runs in a normal frame.
function seat(renderer, globe, depthMaterial, anchor, feet) {
  const n = 192;
  const s = anchor.scale.x;
  const view = new T.OrthographicCamera(-s, s, s, -s, 0.5 * s, 3.5 * s);
  const normal = v(0, 1, 0).applyQuaternion(anchor.quaternion);
  view.position.copy(anchor.position).addScaledVector(normal, 2 * s);
  view.up.set(0, 0, -1).applyQuaternion(anchor.quaternion);
  view.lookAt(anchor.position);
  const material = depthMaterial.clone();
  material.defines = { ...depthMaterial.defines };
  material.side = T.DoubleSide;
  material.colorWrite = true;
  material.depthWrite = true;
  material.onBeforeCompile = (shader, driver) => {
    depthMaterial.onBeforeCompile(shader, driver);
    shader.fragmentShader = `void main() {
      float depth=gl_FragCoord.z*255.;
      gl_FragColor=vec4(floor(depth)/255.,fract(depth),1.,1.);
    }`;
  };
  const tile = new T.Mesh(globe.geometry, material);
  tile.frustumCulled = false;
  const patch = new T.Scene();
  patch.add(tile);
  const pixels = new Uint8Array(n * n * 4);
  const buffer = new T.WebGLRenderTarget(n, n);
  const prev = renderer.getRenderTarget();
  try {
    renderer.setRenderTarget(buffer);
    renderer.clear();
    renderer.render(patch, view);
    renderer.readRenderTargetPixels(buffer, 0, 0, n, n, pixels);
  } finally {
    renderer.setRenderTarget(prev);
    buffer.dispose();
    material.dispose();
  }
  const ground = feet.map(([x, z]) => {
    const i = 4 * (Math.floor(((1 + x) * n) / 2) + n * Math.floor(((1 - z) * n) / 2));
    if (pixels[i + 2] !== 255)
      throw Error(
        'Missing height at ' +
          [x, z] +
          ' (' +
          pixels.slice(i, i + 4) +
          ') of ' +
          pixels.filter((b, j) => j % 4 === 2 && b === 255).length +
          ' on ' +
          globe.geometry.instanceCount +
          ' tiles',
      );
    return 1.5 - (3 * (pixels[i] + pixels[i + 1] / 255)) / 255;
  });
  const avg = (values) => values.reduce((a, b) => a + b, 0) / values.length;
  const meanX = avg(feet.map((p) => p[0])),
    meanY = avg(ground);
  const slope =
    avg(feet.map(([x], j) => (x - meanX) * (ground[j] - meanY))) /
    avg(feet.map(([x]) => (x - meanX) ** 2));
  const base = meanY - meanX * slope;
  anchor.position.addScaledVector(normal, s * base);
  anchor.rotateZ(Math.atan(slope));
  const residuals = feet.map(([x], i) => ground[i] - base - x * slope);
  return {
    base: +base.toFixed(4),
    pitch: +((Math.atan(slope) * 180) / Math.PI).toFixed(2),
    maxGap: +Math.max(...residuals.map(Math.abs)).toFixed(4),
  };
}

// The instrument lamp covers a whole globe. Give the study its own small shadow map,
// looking from that same light. The receiver is the already displaced surface.
export function study({ renderer, museum, look }) {
  const lamp = museum.scene.getObjectByProperty('isSpotLight', true);
  // Local +X east, +Y radial up and +Z south, before the optional turn about +Y.
  const anchor = new T.Group();
  museum.globeMount.add(anchor);
  const kind = new URLSearchParams(location.search).get('study') || 'lamp';
  // Use the globe's water-level setting for the canoe and port. Otherwise the hull
  // follows the relief of the seabed, which slopes steeply off Guam.
  const regional = kind === 'sound';
  if (regional || kind === 'sakman' || kind === 'harbor') look.params.bathymetry = false;
  const designs = { lamp: lantern, wheel: waterwheel };
  const changing = regional
    ? sound({ workshop, metal, oakGrain, stipple }, batch)
    : kind === 'harbor' || kind === 'town'
      ? growingPlace(kind, { workshop, metal, oakGrain, stipple }, batch)
      : null;
  const model =
    changing?.model ??
    batch(
      designs[kind] ? designs[kind]() : castStudy(kind, { workshop, metal, oakGrain, stipple }),
    );
  const bounds = new T.Box3().setFromObject(model);
  // Supports use the same local frame as the model. Sample across the wheelbase,
  // the waterline, the two runners or the length of the train of camels.
  const footprint = [-0.46, 0.46].flatMap((x) => [-0.34, 0.34].map((z) => [x, z]));
  const supports = {
    church: footprint,
    mosque: footprint,
    standards: [
      [-0.129, 0],
      [0.129, 0],
      [0, -0.129],
      [0, 0.129],
    ],
    engine: [-0.464, -0.29, -0.014, 0.36].flatMap((x) => [-0.144, 0.144].map((z) => [x, z])),
    sakman: [
      [-0.49, 0],
      [0, 0],
      [0.49, 0],
      [-0.26, 0.38],
      [0.18, 0.38],
    ],
    pump: [-0.46, -0.18, 0.18, 0.43].flatMap((x) => [-0.132, 0.132].map((z) => [x, z])),
    caravan: [
      [-0.62, 0],
      [-0.43, 0],
      [-0.09, 0],
      [0.15, 0],
      [0.54, 0],
      [0.65, 0],
    ],
  };
  if (changing) supports[kind] = changing.supports;
  supports.salt = supports.caravan;
  const sill = '1.-smoothstep(.01,.075,length(max(abs(q.xz)-vec2(.624,.452),vec2(0.))))';
  const contacts = {
    church: sill,
    mosque: sill,
    standards: '1.-smoothstep(.15,.22,length(q.xz))',
    lamp: '1.-smoothstep(.126,.225,length(q.xz))',
    wheel: '1.-smoothstep(.018,.083,length(abs(q.xz)-vec2(.144,.224)))',
    engine: '(1.-smoothstep(.01,.112,abs(abs(q.z)-.144)))*(1.-smoothstep(.39,.58,abs(q.x+.045)))',
    pump: '(1.-smoothstep(.012,.055,abs(abs(q.z)-.132)))*(1.-smoothstep(.43,.53,abs(q.x)))',
    sakman:
      'max((1.-smoothstep(.03,.113,abs(q.z)))*(1.-smoothstep(.4,.62,abs(q.x))),(1.-smoothstep(.01,.048,abs(q.z-.38)))*(1.-smoothstep(.18,.32,abs(q.x+.04))))',
    caravan:
      '(1.-smoothstep(.008,.1,abs(q.z)))*(1.-smoothstep(.1,.24,min(abs(q.x+.51),min(abs(q.x-.03),abs(q.x-.59)))))',
  };
  const contact = changing ? '0.' : contacts[kind === 'salt' ? 'caravan' : kind];
  anchor.add(model);
  window.__exportCast = () => exportCast(model);
  const proxy = new T.Scene(),
    cast = model.clone(true);
  proxy.add(cast);
  const glass = cast.getObjectByName('glass');
  if (glass) glass.visible = false;
  proxy.overrideMaterial = new T.MeshDepthMaterial({ side: T.DoubleSide });
  const lampView = new T.OrthographicCamera(-1.16, 1.16, 1.16, -1.16, 0.1, 6);
  // The six sites share one wider patch, with finer contact shadows in local units.
  const size = regional ? 2048 : 512;
  const depth = new T.WebGLRenderTarget(size, size, {
    depthTexture: new T.DepthTexture(size, size, T.UnsignedIntType),
  });
  const fromGlobe = new T.Matrix4(),
    fromLamp = new T.Matrix4(),
    previous = v(0, 0, 0);
  // Cast the gallery's shade back onto the model too.
  const fromView = new T.Matrix4();
  const materials = new Set();
  model.traverse((node) => {
    if (node.isMesh && !node.material.transparent) materials.add(node.material);
  });
  for (const mat of materials) {
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        localLight: { value: fromView },
        localDepth: { value: depth.depthTexture },
      });
      shader.fragmentShader =
        'uniform mat4 localLight;\nuniform sampler2D localDepth;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
      vec3 ls=(localLight*vec4(-vViewPosition,1.)).xyz*.5+.5;
      float localShade=0.;
      for(int k=0;k<13;k++){
        float a=float(k)*2.4;
        vec2 edge=vec2(cos(a),sin(a))*${regional ? '.0011' : '.005'}*sqrt(float(k)/12.);
        localShade+=smoothstep(${regional ? '.00016,.0006' : '.002,.006'},ls.z-texture(localDepth,ls.xy+edge).r);
      }
      outgoingLight*=(1.-localShade*(.49/13.));
      #include <opaque_fragment>`,
        );
    };
  }
  const enabled = { value: 0 };
  const studySpan = { value: new T.Vector4() };
  const before = look.material.onBeforeCompile.bind(look.material);
  look.material.onBeforeCompile = (shader, renderer) => {
    before(shader, renderer);
    Object.assign(shader.uniforms, {
      studyAnchor: { value: fromGlobe },
      studyShadow: { value: fromLamp },
      studyDepth: { value: depth.depthTexture },
      studyOn: enabled,
      studyDark: changing?.shadeStrength ?? { value: 0.68 },
      studySpan,
    });
    shader.fragmentShader =
      'uniform mat4 studyAnchor, studyShadow;\nuniform sampler2D studyDepth;\nuniform float studyOn;\nuniform float studyDark;\nuniform vec4 studySpan;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
    if(studyOn>0.){
      ${kind === 'salt' ? saltInlay() : kind === 'church' || kind === 'mosque' ? siteLeader() : ''}
      vec3 q=(studyAnchor*vec4(vLookPos,1.)).xyz;
      if(dot(q,q)<14.0){
        vec3 s=(studyShadow*vec4(q,1.)).xyz*.5+.5;
        float shade=0.;
        float blur=${regional ? '.0013' : '.007+min(.024,.018*length(q))'};
        for(int j=0;j<24;j++){
          float phi=float(j)*2.399963;
          vec2 offset=vec2(sin(phi),cos(phi))*sqrt((float(j)+.5)/24.);
          vec2 uv=s.xy+offset*blur;
          float d=texture(studyDepth,uv).r;
          if(s.z<1.0 && all(lessThan(abs(uv-.5),vec2(.499)))) shade+=smoothstep(${regional ? '.00005,.00024' : '.0002,.0018'},s.z-d);
        }
        float contact=${contact};
        outgoingLight*=(1.-studyDark*shade/24.)*(1.-.68*contact);
      }
    }
    #include <opaque_fragment>`,
      );
  };
  look.material.customProgramCacheKey = () => 'miniature-study-v2-' + kind;
  look.material.needsUpdate = true;
  let active = false;
  const status = { model: model.name, parts: 0, triangles: 0 };
  model.traverse((n) => {
    if (n.isMesh) {
      status.parts++;
      status.triangles += (n.geometry.index?.count ?? n.geometry.attributes.position.count) / 3;
    }
  });
  window.__mountStudy = (config) => {
    active = !!config;
    if (!active) return;
    const { at, scale = 48, spin = 0 } = config;
    if (config.route) studySpan.value.fromArray(config.route.flat());
    if (config.site) studySpan.value.set(...at, ...config.site);
    const dir = dirOf(at);
    const { east, north } = tangents(at);
    anchor.position.copy(dir).multiplyScalar(1 + (config.alt || 0) / 6371008.8);
    anchor.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(east, dir, north.negate()));
    anchor.rotateY((spin * PI) / 180);
    anchor.scale.setScalar(scale / 6371.0088);
    anchor.updateMatrix();
    fromGlobe.copy(anchor.matrix).invert();
  };
  window.__seatModel = () => {
    if (!supports[kind]) return;
    const globe = museum.globeMount.children.find((o) => o.material === look.material);
    status.contact = seat(renderer, globe, look.depthMaterial, anchor, supports[kind]);
    anchor.updateMatrix();
    fromGlobe.copy(anchor.matrix).invert();
  };
  window.__studyStatus = status;
  if (regional) changing.start();
  return (camera, view) => {
    anchor.visible = active && view.viewKm < (regional ? 760 : kind === 'salt' ? 2500 : 1600);
    if (!anchor.visible && regional) changing.hide();
    enabled.value = anchor.visible ? 1 : 0;
    if (!anchor.visible) return;
    anchor.updateWorldMatrix(true, true);
    const local = anchor.worldToLocal(lamp.getWorldPosition(v())).normalize();
    const updated = changing?.tick(cast, status);
    if (updated || previous.distanceTo(local) > 0.0001) {
      previous.copy(local);
      lampView.position.copy(local).multiplyScalar(3);
      lampView.up.set(0, 0, -1);
      lampView.lookAt(0, 0, 0);
      lampView.updateMatrixWorld();
      fromLamp.multiplyMatrices(lampView.projectionMatrix, lampView.matrixWorldInverse);
      const prev = renderer.getRenderTarget();
      renderer.setRenderTarget(depth);
      renderer.clear();
      renderer.render(proxy, lampView);
      renderer.setRenderTarget(prev);
    }
    fromView
      .copy(fromLamp)
      .multiply(new T.Matrix4().copy(anchor.matrixWorld).invert())
      .multiply(camera.matrixWorld);
    const screen = (x, y, z) => {
      const p = v(x, y, z).applyMatrix4(anchor.matrixWorld).project(camera);
      return [Math.round(((1 + p.x) * innerWidth) / 2), Math.round(((1 - p.y) * innerHeight) / 2)];
    };
    if (regional) {
      changing.project(screen, status, view);
      return;
    }
    status.foot = screen(0, 0, 0);
    status.tip = screen(0, bounds.max.y, 0);
    window.__studyBounds = () => {
      const box = new T.Box2();
      model.traverseVisible((node) => {
        if (!node.geometry) return;
        const p = node.geometry.attributes.position;
        for (let i = 0; i < p.count; i += 12) {
          const xyz = v().fromBufferAttribute(p, i).applyMatrix4(node.matrixWorld).project(camera);
          const x = ((xyz.x + 1) * innerWidth) / 2,
            y = ((1 - xyz.y) * innerHeight) / 2;
          box.expandByPoint(new T.Vector2(x, y));
        }
      });
      return [box.min.x, box.min.y, box.max.x, box.max.y].map(Math.round);
    };
    status.light = local.toArray().map((x) => Number(x.toFixed(2)));
  };
}

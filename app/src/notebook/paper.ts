import {
  Color,
  CylinderGeometry,
  DirectionalLight,
  Float32BufferAttribute,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  SRGBColorSpace,
  WebGLRenderTarget,
  type BufferGeometry,
  type Material,
  type WebGLRenderer,
} from 'three';
import { el } from '../story/ui/dom';
import './paper.css';

// Model units are pixels at the book's natural size. The typeset page stays
// flat in the DOM. Only the paper around and under it catches the light.
const width = 540;
const height = 740;

function leaf() {
  const paper = new PlaneGeometry(480, 687, 80, 48);
  const position = paper.getAttribute('position');
  const colors = [];
  const linen = new Color('#eedbb9');
  const ochre = new Color('#aa7542');
  const color = new Color();
  for (let n = 0; n < position.count; n++) {
    const x = position.getX(n) + 240;
    const y = position.getY(n) + 343.5;
    const u = x / 480;
    const v = y / 687;
    const crest = 1 - Math.exp(-x / 23);
    const wave = Math.sin((u + 0.02) * Math.PI);
    position.setXYZ(
      n,
      37 + x,
      y + 25 + (v - 0.5) * 2 * (wave * 8 + 3 * crest) + 1.25 * Math.sin(13 * u + 2 * v),
      9 + 15 * crest + 6 * wave + 8 * Math.sin(u * 2.3 + v * 0.64),
    );
    // A shadow in the gutter, and darkening at the exposed edges.
    color
      .copy(linen)
      .lerp(ochre, 0.2 * (1 - v) * u + 0.12 * (1 - wave) + 0.08 * (1 - Math.sin(v * Math.PI)));
    color.multiplyScalar(
      (1 - 0.6 * Math.exp(-x / 14)) * (1 - 0.19 * Math.exp((x - 480) / 8)) * (0.92 + 0.08 * wave),
    );
    colors.push(color.r, color.g, color.b);
  }
  paper.setAttribute('color', new Float32BufferAttribute(colors, 3));
  paper.computeVertexNormals();
  return paper;
}

function binding() {
  const scene = new Scene();
  // The leaves and the spine bands share their geometry and materials.
  const resources = new Set<BufferGeometry | Material>();
  function put(mesh: Mesh<BufferGeometry, Material>, x = 0, y = 0, z = 0) {
    resources.add(mesh.geometry);
    resources.add(mesh.material);
    mesh.position.set(x, y, z);
    scene.add(mesh);
  }
  const key = new DirectionalLight(0xfff5e7, 2.15);
  key.position.set(-220, 360, 550);
  scene.add(key, new HemisphereLight(0xfff5e5, 0xd2ae81, 1.55));
  const paper = leaf();
  put(new Mesh(paper, new MeshStandardMaterial({ vertexColors: true, roughness: 1 })));
  const edges = ['#643b1a', '#f2d5a1', '#ac804b', '#f5dab2', '#926d39', '#e1bd84'];
  edges.forEach((color, i) => {
    put(new Mesh(paper, new MeshBasicMaterial({ color })), 10 - 1.6 * i, -9 + 1.4 * i, -7 + i);
  });

  const spine = new CylinderGeometry(13, 13, 695, 48);
  const leather = new MeshStandardMaterial({ color: '#522316', roughness: 0.75 });
  put(new Mesh(spine, leather), 25, 366, 15);
  const band = new CylinderGeometry(14, 14, 6, 48);
  const trim = new CylinderGeometry(14, 14, 2, 48);
  const brown = new MeshStandardMaterial({ color: '#723f1a', roughness: 0.52, metalness: 0.38 });
  const gold = new MeshStandardMaterial({ color: '#dfa753', roughness: 0.52, metalness: 0.38 });
  for (const y of [67, 100, 637, 670]) {
    for (const offset of [-4, 0, 4]) {
      const ridge = offset ? new Mesh(trim, gold) : new Mesh(band, brown);
      put(ridge, 25, y + offset, 15);
    }
  }
  return { scene, resources };
}

// Borrow the globe renderer for one still. Keep only the resulting bitmap, so
// paging, resizing and even context loss need no further work from the globe.
function printPaper(renderer: WebGLRenderer, canvas: HTMLCanvasElement): boolean {
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context || renderer.getContext().isContextLost()) return false;
  const previous = renderer.getRenderTarget();
  const face = renderer.getActiveCubeFace();
  const level = renderer.getActiveMipmapLevel();
  const color = renderer.getClearColor(new Color());
  const alpha = renderer.getClearAlpha();
  const camera = new OrthographicCamera(0, width, height, 0, 0.1, 2000);
  camera.position.z = 1000;
  const { scene, resources } = binding();
  const target = new WebGLRenderTarget(width, height, { colorSpace: SRGBColorSpace });
  const image = context.createImageData(width, height);
  try {
    renderer.setRenderTarget(target);
    renderer.setClearColor(0, 0);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.readRenderTargetPixels(target, 0, 0, width, height, new Uint8Array(image.data.buffer));
  } finally {
    renderer.setRenderTarget(previous, face, level);
    renderer.setClearColor(color, alpha);
    target.dispose();
    for (const resource of resources) resource.dispose();
  }
  // WebGL can silently skip a read during context loss. The middle is opaque.
  if (!image.data[4 * (width * (height / 2) + width / 2) + 3]) return false;
  context.putImageData(image, 0, 0);
  return true;
}

export function makePaper(root: HTMLElement, renderer?: WebGLRenderer) {
  const book = el('div', 'fn-binding');
  book.setAttribute('aria-hidden', 'true');
  book.append(el('div', 'fn-ribbon'), el('div', 'fn-board'));
  const sheet = el('div', 'fn-sheet');
  let page: HTMLElement = sheet;
  if (renderer) {
    const canvas = el('canvas', 'fn-vellum');
    try {
      if (printPaper(renderer, canvas)) {
        book.append(canvas);
        page = canvas;
      }
    } catch {
      // The CSS sheet remains readable if the device cannot supply a bitmap.
    }
  }
  book.append(sheet);
  root.append(book);

  let lift: Animation | undefined;
  return {
    turn() {
      lift?.cancel();
      if (
        typeof matchMedia !== 'undefined' &&
        matchMedia('(prefers-reduced-motion: reduce)').matches
      )
        return;
      lift = page.animate?.(
        [{ filter: 'brightness(1)' }, { filter: 'brightness(1.08)' }, { filter: 'brightness(1)' }],
        { duration: 420, easing: 'ease-in-out' },
      );
    },
    dispose() {
      lift?.cancel();
      book.remove();
    },
  };
}

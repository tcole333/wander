import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = dirname(fileURLToPath(import.meta.url));
export const studyPlugin = {
  name: 'wander-miniature-study',
  enforce: 'pre',
  resolveId(id) {
    if (id === 'virtual:timeline') return resolve('src/walk/timeline.js');
    if (id === 'virtual:growth') return resolve('src/walk/growth.js');
    if (id === 'virtual:encounters') return resolve('src/walk/encounters.js');
    if (id === 'virtual:casts') return resolve('src/walk/casts.js');
    if (id === 'virtual:miniatures') return resolve('src/walk/localMiniature.js');
  },
  load(id) {
    if (id === resolve('src/walk/timeline.js'))
      return readFileSync(resolve(root, 'timeline.mjs'), 'utf8');
    if (id === resolve('src/walk/growth.js'))
      return readFileSync(resolve(root, 'growth.mjs'), 'utf8');
    if (id === resolve('src/walk/encounters.js'))
      return readFileSync(resolve(root, 'encounters.mjs'), 'utf8');
    if (id === resolve('src/walk/casts.js'))
      return readFileSync(resolve(root, 'casts.mjs'), 'utf8');
    if (id === resolve('src/walk/localMiniature.js'))
      return readFileSync(resolve(root, 'models.mjs'), 'utf8');
  },
  transform(src, id) {
    if (!id.endsWith('/src/walk/boot.ts')) return;
    const render = 'museum.render(camera);',
      loop = 'renderer.setAnimationLoop((now:';
    if (!src.includes(render) || !src.includes(loop))
      throw Error('Check the frame hooks in walk/boot.ts');
    return (
      "import {study} from 'virtual:miniatures';\n" +
      src
        .replace(loop, 'const drawStudy=study({museum,renderer,look});\n  ' + loop)
        .replace(render, 'drawStudy(camera,drawn);\n    ' + render)
    );
  },
};

import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = dirname(fileURLToPath(import.meta.url));
const modules = new Map(
  ['timeline', 'growth', 'encounters', 'casts', 'sound', 'sound-pieces', 'sound-controls'].map(
    (name) => ['virtual:' + name, name],
  ),
);
modules.set('virtual:miniatures', 'models');
export const studyPlugin = {
  name: 'wander-miniature-study',
  enforce: 'pre',
  resolveId(id) {
    const file = modules.get(id);
    if (file) return resolve('src/walk/' + file + '.js');
  },
  load(id) {
    for (const file of modules.values()) {
      if (id === resolve('src/walk/' + file + '.js'))
        return readFileSync(resolve(root, file + '.mjs'), 'utf8');
    }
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

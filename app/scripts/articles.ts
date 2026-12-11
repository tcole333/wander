// Reading pages share the walk's parser, dates and locked images. Vite treats each page as an
// HTML entry, bundling the sheet and fonts while leaving the article readable without JavaScript.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';
import release from '../src/generated/release.json' with { type: 'json' };
import { articlePath, storyIds } from '../src/story/articlePath.ts';
import { withLock, type StoryLock } from '../src/story/lock.ts';
import { parseStory, type Story, type StoryBeat, type StoryImage } from '../src/story/story.ts';
import { curlyQuotes, dateLine, yearsLabel } from '../src/story/ui/format.ts';

const app = fileURLToPath(new URL('../', import.meta.url));
const pages = [undefined, ...storyIds].map((id) => {
  const route = articlePath(id);
  return { id, route, entry: resolve(app, '.' + route, 'index.html') };
});

function escape(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function figure(image: StoryImage, first: boolean): string {
  const lock = image.locked;
  const files = lock?.files.toSorted((a, b) => a.w - b.w) ?? [];
  const large = files.findLast((file) => file.key.endsWith('.jpg'));
  if (!lock || !large) throw new Error(`Missing baked article image for ${image.commons}`);
  if (!lock.source.startsWith('https://'))
    throw new Error(`Invalid image credit for ${image.commons}`);
  const url = (key: string) => escape(`${release.dataHost}/${key}`);
  const srcset = (ext: string) =>
    files
      .filter((f) => f.key.endsWith(ext))
      .map((f) => `${url(f.key)} ${f.w}w`)
      .join(', ');
  const sizes = '(max-width: 52rem) 88vw, 42rem';
  const avif = srcset('.avif');
  const credit = [lock.credit, lock.license].filter(Boolean).join(' · ');
  return `<figure>
    <picture>${avif ? `<source type="image/avif" srcset="${avif}" sizes="${sizes}">` : ''}
    <img src="${url(large.key)}" srcset="${srcset('.jpg')}" sizes="${sizes}"
      width="${large.w}" height="${large.h}" loading="${first ? 'eager' : 'lazy'}" alt="${escape(image.alt)}"></picture>
    <figcaption><a href="${escape(lock.source)}">${escape(credit)}</a>${lock.collection ? `<br>${escape(lock.collection)}` : ''}</figcaption>
  </figure>`;
}

function chapter(beat: StoryBeat, index: number): string {
  const sources = beat.sources
    .map((s) => {
      const by = [s.author, s.publisher, s.year].filter((v) => v != null && v !== '').join(', ');
      return `<li><a href="${escape(s.url)}">${escape(s.title)}</a>. ${escape(by)}</li>`;
    })
    .join('');
  return `<section id="${escape(beat.id)}">
    <p class="years">${escape(dateLine(beat))}</p><h2>${escape(curlyQuotes(beat.title))}</h2>
    ${beat.paragraphs.map((p) => `<p>${escape(curlyQuotes(p))}</p>`).join('')}
    ${figure(beat.image, index === 0)}
    <details><summary>Sources</summary><ol>${sources}</ol></details>
  </section>`;
}

function document(title: string, blurb: string, body: string): string {
  return `<!doctype html><html lang="en"><head>
    <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <title>${escape(title)} · Wander</title><meta name="description" content="${escape(blurb)}">
    <meta property="og:title" content="${escape(title)}"><meta property="og:description" content="${escape(blurb)}">
    <link rel="icon" href="/favicon.svg"><link rel="stylesheet" href="/src/page/articles.css">
  </head><body><nav aria-label="Wander"><a href="/">Wander globe</a>
    <a href="/stories/">Illustrated stories</a><a href="/credits">Credits</a></nav>
    <main>${body}</main></body></html>`;
}

export function renderArticle(story: Story): string {
  const contents = story.beats
    .map(
      (beat) =>
        `<li><a href="#${encodeURIComponent(beat.id)}">${escape(curlyQuotes(beat.title))}</a></li>`,
    )
    .join('');
  return document(
    story.title,
    story.blurb,
    `<article><header>
    <p class="years">${escape(yearsLabel(story.beats))}</p><h1>${escape(story.title)}</h1>
    <p class="intro">${escape(story.blurb)}</p></header>
    <details class="contents"><summary>Contents</summary><ol>${contents}</ol></details>
    ${story.beats.map(chapter).join('')}
    <footer><a href="/stories/">All illustrated stories</a></footer></article>`,
  );
}

function index(stories: Story[]): string {
  const title = 'Illustrated stories';
  const entries = stories.map(
    (s) => `<section><p class="years">${escape(yearsLabel(s.beats))}</p>
      <h2><a href="${articlePath(s.id)}">${escape(s.title)}</a></h2><p>${escape(s.blurb)}</p></section>`,
  );
  return document(
    title,
    'Read the illustrated histories from the Wander globe.',
    `<header><p class="years">Wander</p><h1>${title}</h1></header>${entries.join('')}`,
  );
}

function pageHtml(id?: string, watch?: (path: string) => void): string {
  const read = (id: string) => {
    const file = (name: string) => {
      const path = resolve(app, '../stories', id, name);
      watch?.(path);
      return readFileSync(path, 'utf8');
    };
    const story = parseStory(file('story.md'));
    if (story.id !== id) throw new Error(`${id}/story.md names ${story.id}`);
    return withLock(story, JSON.parse(file('story.lock.json')) as StoryLock);
  };
  return id ? renderArticle(read(id)) : index(storyIds.map(read));
}

export function articles(): Plugin {
  return {
    name: 'wander-articles',
    enforce: 'pre',
    config() {
      const input = Object.fromEntries(
        pages.map(({ id, entry }) => [`article-${id ?? 'index'}`, entry]),
      );
      return { build: { rolldownOptions: { input } } };
    },
    resolveId(id) {
      if (pages.some(({ entry }) => entry === id)) return id;
    },
    load(id) {
      const page = pages.find(({ entry }) => entry === id);
      if (page) return pageHtml(page.id, (path) => this.addWatchFile(path));
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = req.url
          ?.split('?')[0]
          ?.replace(/\/index\.html$/, '/')
          .replace(/\/?$/, '/');
        const page = pages.find(({ route }) => route === path);
        if (!page) return next();
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.end(pageHtml(page.id));
      });
    },
  };
}

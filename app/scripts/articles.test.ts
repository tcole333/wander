import { expect, it } from 'vitest';
import { renderArticle } from './articles';
import { stories } from '../src/story/catalog';
import { curlyQuotes } from '../src/story/ui/format';
import release from '../src/generated/release.json';

const text = (html: string) =>
  html
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&#39;', "'")
    .replaceAll('&quot;', '"');

it.each(stories)(
  'prints each beat of $story.id with its locked illustration and citations',
  ({ story }) => {
    const html = renderArticle(story);
    const sections = [...html.matchAll(/<section id="([^"]+)">([\s\S]*?)<\/section>/g)];
    expect(sections.map((match) => match[1])).toEqual(story.beats.map((beat) => beat.id));
    for (const [i, beat] of story.beats.entries()) {
      const content = text(sections[i]![2]!);
      for (const paragraph of beat.paragraphs) expect(content).toContain(curlyQuotes(paragraph));
      const lock = beat.image.locked!;
      for (const file of lock.files) expect(content).toContain(release.dataHost + '/' + file.key);
      for (const line of [
        beat.image.alt,
        lock.credit,
        lock.license,
        lock.source,
        ...beat.sources.map((s) => s.url),
      ]) {
        expect(content).toContain(line);
      }
      if (lock.collection) expect(content).toContain(lock.collection);
      expect(html).toContain(`href="#${beat.id}"`);
    }
    expect(html).not.toContain('<script');
  },
);

it('renders plain text as text in the article and its share metadata', () => {
  const story = { ...stories[0]!.story, title: 'Land & sea <atlas>', blurb: '"A & B"' };
  const html = renderArticle(story);
  expect(html).toContain('<h1>Land &amp; sea &lt;atlas&gt;</h1>');
  expect(html).toContain('content="&quot;A &amp; B&quot;"');
});

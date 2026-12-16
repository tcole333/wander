import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseStory } from '../story';
import { storyCue } from './rulerCue';

const story = parseStory(
  readFileSync(new URL('../../../../stories/tambora/story.md', import.meta.url), 'utf8'),
);
const eruption = { beat: 2, mode: 'paused', flying: false } as const;
const snow = { ...eruption, beat: 6 };

describe('Tambora’s invitation on the ruler', () => {
  it('offers a dated jump after landing and a way back after following it', () => {
    const cue = storyCue(story)!;
    expect(cue({ ...eruption, flying: true })).toBeNull();
    expect(cue(eruption)).toEqual({
      target: snow.beat,
      title: 'Snow in June',
      place: 'New England · June 1816',
      back: false,
    });
    expect(cue({ ...snow, flying: true })).toBeNull();
    const back = cue(snow);
    expect(back).toMatchObject({
      target: eruption.beat,
      place: 'Sumbawa · 10 April 1815',
      back: true,
    });
    expect(cue({ ...snow, mode: 'breakout' })).toBeNull();
    expect(cue(snow)).toBe(back);
    expect(cue(eruption)?.title).toBe('Snow in June');
  });

  it('leaves normal reading and playback alone', () => {
    const cue = storyCue(story)!;
    expect(cue({ ...eruption, mode: 'playing' })).toBeNull();
    expect(cue(eruption)).not.toBeNull();
    expect(cue({ ...snow, beat: 3 })).toBeNull();
    expect(cue(snow)).toBeNull();
    cue(eruption);
    cue(snow);
    expect(cue({ ...snow, mode: 'playing' })).toBeNull();
    expect(cue(snow)).toBeNull();
  });

  it('stays off other stories and requires both named beats', () => {
    expect(storyCue({ ...story, id: 'another' })).toBeUndefined();
    expect(
      storyCue({ ...story, beats: story.beats.filter((b) => b.id !== 'sumbawa') }),
    ).toBeUndefined();
    expect(storyCue({ ...story, beats: story.beats.slice(0, 6) })).toBeUndefined();
  });
});

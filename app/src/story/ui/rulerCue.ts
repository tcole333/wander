// A single invitation on the ruler, drawn from two beats already in the walk. Its matching
// light belongs to the whole-story tier, even when the destination lies beyond the day band.
import './rulerCue.css';
import type { Walk, WalkState } from '../contract';
import { formatDay } from '../dates';
import type { Story } from '../story';
import { el, onPress, passFocus } from './dom';

interface Cue {
  target: number;
  place: string;
  title: string;
  back: boolean;
}

export function storyCue(story: Story) {
  if (story.id !== 'tambora') return;
  const eruption = story.beats.findIndex((beat) => beat.id === 'sumbawa');
  const snow = story.beats.findIndex((beat) => beat.id === 'new-england-1816');
  const from = story.beats[eruption];
  const to = story.beats[snow];
  if (!from || !to) return;

  const onward: Cue = {
    target: snow,
    place: `New England · ${formatDay(to.day, 'month')}`,
    title: 'Snow in June',
    back: false,
  };
  const back: Cue = {
    target: eruption,
    place: `Sumbawa · ${formatDay(from.day, from.precision)}`,
    title: 'Back to Tambora',
    back: true,
  };
  let offered = false;
  let followed = false;
  return ({ beat, mode, flying }: Pick<WalkState, 'beat' | 'mode' | 'flying'>): Cue | null => {
    // Following the label or its lit dot goes directly to New England. Offer a way back
    // only after that jump, and keep it through an excursion on the globe and Resume.
    if (beat !== snow || mode === 'playing') followed = false;
    else if (offered) followed = true;
    const landed = mode === 'paused' && !flying;
    offered = landed && beat === eruption;
    if (offered) return onward;
    return landed && followed ? back : null;
  };
}

export function createRulerCue(
  story: Story,
  walk: Walk,
  dots: HTMLButtonElement[],
  play: HTMLButtonElement,
) {
  const cueFor = storyCue(story);
  if (!cueFor) return;
  let shown: Cue | null = null;
  const element = el('button', 'rc-cue wu-brass wu-lit');
  element.type = 'button';
  element.hidden = true;
  onPress(element, () => {
    if (shown) walk.goTo(shown.target);
  });

  return {
    element,
    update(state: WalkState) {
      const cue = cueFor(state);
      if (cue === shown) return;
      if (shown) dots[shown.target]?.classList.remove('is-cued');
      shown = cue;
      if (cue) {
        dots[cue.target]?.classList.add('is-cued');
        element.classList.toggle('is-return', cue.back);
        element.replaceChildren(
          el('span', 'rc-cue-place', cue.place),
          el('span', 'rc-cue-title', cue.title),
        );
      } else {
        passFocus(element, play);
      }
      element.hidden = !cue;
    },
  };
}

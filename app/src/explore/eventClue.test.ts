import { describe, expect, it } from 'vitest';
import { placeClue, relativeDay } from './eventClue';

const layout = {
  view: { width: 1440, height: 900 },
  plate: { left: 430, right: 730, top: 290, bottom: 440 },
  date: { left: 660, right: 780, top: 770, bottom: 810 },
  target: null,
  blockers: [],
};
const size = { width: 145, height: 50 };

describe('one way on from a pin', () => {
  it('distinguishes the same day, a day earlier and several days later', () => {
    expect([0, -1, 26].map(relativeDay)).toEqual(['Same day', '1 day earlier', '26 days later']);
  });

  it('moves from the plate or ruler to a distinct seal as soon as it has space', () => {
    expect(placeClue(layout, size, 0)?.at).toBe('plate');
    expect(placeClue(layout, size, 26)?.at).toBe('date');
    const target = { x: 940, y: 410, gap: 22 };
    const clue = placeClue({ ...layout, target }, size, 26);
    expect(clue).toMatchObject({ at: 'mark', box: { left: 962, top: 385 } });
  });

  it('keeps the invitation clear of the ruler and the plate in a short view', () => {
    const compact = {
      view: { width: 680, height: 430 },
      plate: { left: 387, top: 81, right: 659, bottom: 217 },
      date: { left: 287, top: 313, right: 393, bottom: 343 },
      blockers: [{ left: 0, top: 343, right: 680, bottom: 430 }],
      target: null,
    };
    const clue = placeClue(compact, size, 26)!;
    expect(clue.box.top).toBeGreaterThan(compact.plate.bottom);
    expect(clue.box.bottom).toBeLessThan(compact.blockers[0]!.top);
  });

  it('stays out of the way when the other controls leave no room', () => {
    const blockers = [{ left: 0, top: 0, right: 1440, bottom: 900 }];
    expect(placeClue({ ...layout, blockers }, size, 0)).toBeNull();
  });
});

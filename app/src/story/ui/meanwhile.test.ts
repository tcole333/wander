import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  byClass,
  fake,
  stubDocument,
  type FakeDocument,
  type FakeElement,
} from '../../test/fakeDom';
import type { MeanwhileEntry, Walk } from '../contract';
import { MeanwhileList, MeanwhilePanel } from './meanwhile';

let document: FakeDocument;

beforeEach(() => {
  document = stubDocument();
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
});
afterEach(() => vi.unstubAllGlobals());

function panel() {
  const meanwhile = new MeanwhilePanel({} as Walk, { beats: {}, months: [] });
  const element = fake(meanwhile.element);
  const knob = byClass(element, 'wu-mw-head');
  const press = () => knob.dispatchEvent(new CustomEvent('click', { detail: 0 }));
  return { element, knob, press, region: byClass(element, 'wu-mw-list') };
}

describe('Meanwhile', () => {
  it('starts closed and exposes the list only on request', () => {
    const { knob, press, region } = panel();
    const state = () => [knob.getAttribute('aria-expanded'), region.hidden];
    expect(knob.textContent).toBe('Elsewhere');
    expect(knob.getAttribute('aria-controls')).toBe(region.id);
    expect(state()).toEqual(['false', true]);
    press();
    expect(state()).toEqual(['true', false]);
    press();
    expect(state()).toEqual(['false', true]);
  });
});

describe('Meanwhile’s list', () => {
  const entries: MeanwhileEntry[] = [
    {
      label: 'Battle of Ligny',
      day: 1,
      dateLabel: '16 June 1815',
      at: [4.62, 50.52],
      source: { title: 'Wikipedia', url: 'https://example.invalid/ligny' },
    },
    {
      label: 'Congress of Vienna',
      day: 2,
      dateLabel: '1814–1815',
      at: [16.37, 48.21],
      source: { title: 'Wikipedia', url: 'https://example.invalid/vienna' },
    },
  ];
  const rows = (element: FakeElement) =>
    (byClass(element, 'wu-mw-list').children as FakeElement[]).map((item) =>
      byClass(item, 'wu-mw-entry'),
    );

  it('lists the entries it is given, with no walk, and flies to the one chosen', () => {
    const chosen: MeanwhileEntry[] = [];
    const list = new MeanwhileList((entry) => chosen.push(entry));
    const element = fake(list.element);
    list.show(entries);
    expect(element.hidden).toBe(false);
    const toggle = byClass(element, 'wu-mw-head');
    toggle.dispatchEvent(new CustomEvent('click', { detail: 0 }));
    const buttons = rows(element);
    expect(buttons.map((button) => button.textContent)).toEqual([
      'Battle of Ligny16 June 1815',
      'Congress of Vienna1814–1815',
    ]);
    buttons[1]!.dispatchEvent(new CustomEvent('click', { detail: 0 }));
    expect(chosen).toEqual([entries[1]]);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(toggle);
  });

  it('points each entry’s compass from the view’s center, or names it here', () => {
    const list = new MeanwhileList(() => {});
    const element = fake(list.element);
    list.show(entries);
    byClass(element, 'wu-mw-head').dispatchEvent(new CustomEvent('click', { detail: 0 }));
    list.update({ lon: 4.62, lat: 50.52, viewKm: 3000, tilt: 0, heading: 0 });
    const points = rows(element).map((row) => byClass(row, 'wu-compass-point').textContent);
    expect(points).toEqual(['Here', 'E']);
  });

  it('hides with nothing to list', () => {
    const list = new MeanwhileList(() => {});
    list.show(entries);
    list.show([]);
    expect(fake(list.element).hidden).toBe(true);
  });

  describe('keeps a keyboard visitor’s place as its entries change', () => {
    const [ligny, vienna] = entries as [MeanwhileEntry, MeanwhileEntry];
    const waterloo: MeanwhileEntry = {
      ...ligny,
      label: 'Battle of Waterloo',
      day: 3,
      dateLabel: '18 June 1815',
    };
    const focused = () => document.activeElement?.textContent;

    it('on their entry, where the new list still has it', () => {
      const list = new MeanwhileList(() => {});
      const element = fake(list.element);
      list.show([ligny, vienna]);
      rows(element)[1]!.focus();
      list.show([waterloo, ligny, vienna]);
      expect(document.activeElement).toBe(rows(element)[2]);
      expect(focused()).toBe('Congress of Vienna1814–1815');
    });

    it('on the entry now standing where theirs stood, once theirs has gone', () => {
      const list = new MeanwhileList(() => {});
      const element = fake(list.element);
      list.show([ligny, vienna, waterloo]);
      rows(element)[1]!.focus();
      list.show([ligny, waterloo]);
      expect(focused()).toBe('Battle of Waterloo18 June 1815');
      list.show([ligny]);
      expect(focused()).toBe('Battle of Ligny16 June 1815');
    });

    it('at its heir, once nothing is listed and the panel hides', () => {
      const heir = document.createElement('div');
      const list = new MeanwhileList(() => {}, {
        heir: () => heir as unknown as HTMLElement,
      });
      list.show([ligny]);
      rows(fake(list.element))[0]!.focus();
      list.show([]);
      expect(document.activeElement).toBe(heir);
    });

    it('and leaves a focus held elsewhere alone', () => {
      const elsewhere = document.createElement('button');
      const list = new MeanwhileList(() => {});
      list.show([ligny, vienna]);
      elsewhere.focus();
      list.show([vienna]);
      expect(document.activeElement).toBe(elsewhere);
    });
  });
});

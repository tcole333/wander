import { oilAmount, output, type OilSeries } from '../ground/oil';
import type { ShelfReader } from '../ground/shelf';
import { yearLabel } from '../story/dates';
import { el } from '../story/ui/dom';
import { copies, readerTabs } from './shelfPage';
import './fieldLeaf.css';

export interface FieldReading {
  year(): number;
  seek(year: number): void;
  selected(): OilSeries | undefined;
}

const questions = {
  energy: 'How can oil flow three years before this platform produces a drop?',
  geography: 'From the yard to the field. How far north must the deck travel?',
  materials: 'The legs go in first. Turn to 1974 to see 2/4 A produce oil.',
};

const stages = [
  'Gulftide begins test production',
  'The steel legs go in',
  'Challenger lifts the deck into place',
  'First oil from 2/4 A',
];

// A magnified part of Explore’s ruler. The clock owns the year even when
// the visitor moves beyond these four bars or turns to a different copy.
export class FieldLeaf {
  readonly element = el('div', 'fn-field');
  readonly #print = el('img', 'fn-art');
  readonly #question = el('div', 'fn-hand');
  readonly #plate = el('div', 'fn-plate');
  readonly #caption = el('div', 'fn-result');
  readonly #bars = el('div', 'fn-bars');
  readonly #slider = el('input');
  #year?: number;
  #reader?: ShelfReader;
  #series?: OilSeries;

  constructor(
    readonly field: FieldReading,
    choose: (reader: ShelfReader) => void,
    title: HTMLElement,
  ) {
    this.#print.alt = '';
    const chart = el('div', 'fn-years');
    this.#slider.type = 'range';
    this.#slider.min = '1971';
    this.#slider.max = '1974';
    this.#slider.setAttribute('aria-label', 'Ekofisk year, 1971 to 1974');
    this.#slider.addEventListener('input', () => field.seek(this.#slider.valueAsNumber));
    this.#slider.addEventListener('click', () => {
      if (this.#year !== this.#slider.valueAsNumber) field.seek(this.#slider.valueAsNumber);
    });
    this.#bars.setAttribute('aria-hidden', 'true');
    for (let year = 1971; year <= 1974; year++) {
      const mark = el('span');
      mark.append(el('i'), String(year));
      this.#bars.append(mark);
    }
    chart.append(this.#bars, this.#slider);
    this.#plate.append(chart, this.#caption);
    this.element.append(readerTabs(choose), this.#print, title, this.#question, this.#plate);
  }

  update(reader: ShelfReader) {
    const year = this.field.year();
    const field = this.field.selected();
    if (this.#reader === reader && this.#year === year && this.#series === field) return;
    this.#year = year;
    if (this.#reader !== reader) {
      this.#reader = reader;
      this.element.dataset.reader = reader;
      this.#print.src = copies[reader].art;
      this.#question.textContent = questions[reader];
      for (const tab of this.element.querySelectorAll<HTMLButtonElement>('[data-book]')) {
        tab.setAttribute('aria-pressed', String(tab.dataset.book === reader));
      }
    }
    this.#plate.hidden = !field;
    if (!field) {
      this.#series = undefined;
      return;
    }
    if (this.#series !== field) {
      this.#series = field;
      const amounts = stages.map((_, i) => output(field, 1971 + i) ?? 0);
      const peak = Math.max(...amounts, 1);
      this.#bars.querySelectorAll('i').forEach((bar, i) => {
        bar.style.height = (amounts[i]! / peak) * 25 + 'px';
      });
    }
    this.#slider.value = String(year);
    this.#bars.querySelector('.active')?.classList.remove('active');
    this.#bars.children[year - 1971]?.classList.add('active');
    const amount = oilAmount(output(field, year), 'fields');
    // Latitude difference (56.54° N to 51.92° N) rounded to tens of km,
    // independent of the path of the tow.
    const message =
      reader === 'energy'
        ? 'Whole field · ' + amount
        : reader === 'materials'
          ? (stages[year - 1971] ??
            (year < 1971 ? 'Before test production' : '2/4 A first produced in 1974'))
          : 'About 510 km north of Rotterdam';
    this.#caption.textContent = yearLabel(year) + '   ·   ' + message;
    this.#slider.setAttribute('aria-valuetext', this.#caption.textContent);
  }
}

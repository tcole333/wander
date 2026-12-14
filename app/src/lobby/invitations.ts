// One question for each place on the opening list. The event, position and year come from
// Explore's lock so the light and the landing always describe the same moment.
import type { Opening } from '../explore/openings';
import { historicalCivil, yearLabel } from '../story/dates';

const invitations: Record<string, [place: string, question: string]> = {
  Q203729: ['Kadesh', 'How many chariots can a city draw?'],
  Q31900: ['Marathon', 'Who stands with Athens?'],
  Q200056: ['Zama', 'What ends a war with Rome?'],
  Q1025466: ['Rome', 'What awaits Caesar in the Senate?'],
  Q2411998: ['Vesuvius', 'What lies beneath the ash?'],
  Q83224: ['Hastings', 'Who will rule England?'],
  Q369560: ['Baghdad', 'How does a caliphate end?'],
  Q160077: ['Constantinople', 'Where does Rome finally fall?'],
  Q593267: ['Tenochtitlan', 'Who surrounds the Mexica capital?'],
  Q191293: ['Shaanxi', 'What if the cliffs give way?'],
  Q234188: ['Sekigahara', 'How does the Tokugawa age begin?'],
  Q164679: ['London', 'How far can a bakery fire spread?'],
  Q191055: ['Lisbon', 'What happens when the sea returns?'],
  Q203233: ['Plassey', 'Why does a company have an army?'],
  Q127912: ['Philadelphia', 'Who declares independence?'],
  Q505802: ['Missouri River', 'Which way to the Pacific?'],
  Q48314: ['Waterloo', 'Where does Napoleon meet defeat?'],
  Q1564366: ['Galápagos', 'What does Darwin find on the islands?'],
  Q188371: ['Ireland', 'What happens when the potatoes rot?'],
  Q8094772: ['Krakatoa', 'How far can an eruption be heard?'],
  Q302519: ['Adwa', 'Who turns back Italy’s invasion?'],
  Q211386: ['San Francisco', 'What follows the shaking?'],
  Q2577588: ['North Atlantic', 'Where does the first voyage end?'],
  Q52418: ['Pearl Harbor', 'What brings America into the war?'],
  Q212618: ['Valdivia', 'Can a wave cross the Pacific?'],
};

export function invitation(opening: Opening): { question: string; caption: string } {
  const [place, question] = invitations[opening.qid] ?? [opening.name, 'What happened here?'];
  return { question, caption: `${place} · ${yearLabel(historicalCivil(opening.day).year)}` };
}

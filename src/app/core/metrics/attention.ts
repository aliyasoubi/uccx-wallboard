import { Card, itemsOf, measuresOf } from '../config/card';
import { BoardData } from '../data-access/resources';
import { byUrgency, Measure } from './metric';

/** A number that is amber or red, and whose it is: a queue's, or that of all calls. */
export interface Flag {
  place: string;
  measure: Measure;
}

export interface Attention {
  /** Someone can still do something about it, such as callers who are waiting. */
  now: Flag[];
  /** How the day went so far, such as the share of abandoned calls. */
  today: Flag[];
}

const ALL_CALLS = 'All calls';

// Everything on the board that is amber or red, the worst first. It adds nothing up and
// has no limits of its own, so it can't say anything that the cards don't.
export function findAttention(cards: readonly Card[], data: Partial<BoardData>): Attention {
  const flags = cards
    // Old numbers are no reason to run.
    .filter((card) => card.status.freshness === 'fresh')
    .flatMap((card) => {
      const sources: [place: string, source: object][] = card.info.each
        ? itemsOf(card, data).map((item) => [item.name, item])
        : [[ALL_CALLS, data]];
      return sources.flatMap(([place, source]) =>
        measuresOf(card, source).map((measure): Flag => ({ place, measure })),
      );
    })
    .filter(({ measure }) => measure.severity !== 'normal')
    .sort((a, b) => byUrgency(a.measure, b.measure));

  // Two cards can show the same number, also under two names and with two limits. The
  // worst of them is the first.
  const seen = new Set<string>();
  const once = flags.filter(({ place, measure }) => {
    const number = `${place}\t${measure.field}`;
    return !seen.has(number) && seen.add(number);
  });
  return {
    now: once.filter(({ measure }) => measure.now),
    today: once.filter(({ measure }) => !measure.now),
  };
}

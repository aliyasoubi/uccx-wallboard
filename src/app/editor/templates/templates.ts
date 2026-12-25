import { Board, DEFAULT_BOARD } from '../../core/config/board';

/** A board to start from. */
export interface Template {
  name: string;
  /** What it is good for, in a few words. */
  hint: string;
  board: Board;
}

export const TEMPLATES: readonly Template[] = [
  { name: 'Standard', hint: 'A bit of everything', board: DEFAULT_BOARD },
  {
    name: 'Small team',
    hint: 'Few cards, more room for each',
    board: {
      columns: [
        { width: 1.4, rows: [['queues'], ['calls-summary', 'agent-state']] },
        { width: 1, rows: [['agent-summary']] },
      ],
    },
  },
  {
    name: 'Large team',
    hint: 'Room for many names',
    board: {
      columns: [
        { width: 1, rows: [['calls-summary'], ['queues'], ['agent-state']] },
        { width: 1.6, rows: [['agent-summary'], ['top-agents', 'agent-of-month']] },
      ],
    },
  },
  {
    name: 'Many queues',
    hint: 'All numbers of every queue',
    board: {
      columns: [
        { width: 2, rows: [['queues'], ['calls-summary', 'agent-state']] },
        { width: 1, rows: [['sla'], ['csat'], ['kpi']] },
      ],
    },
  },
  {
    name: 'For visitors',
    hint: 'Large results, no names',
    board: {
      columns: [
        {
          width: 1,
          rows: [
            ['calls-summary', 'kpi'],
            ['sla', 'csat'],
          ],
        },
      ],
    },
  },
];

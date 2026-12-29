import { Board, DEFAULT_BOARD } from './board';

/** A board to start from. The admin offers them; no board needs them. */
export interface Template {
  name: string;
  board: Board;
}

export const TEMPLATES: readonly Template[] = [
  { name: 'Standard', board: DEFAULT_BOARD },
  {
    name: 'Small team',
    board: {
      columns: [
        { width: 1.4, rows: [['queues'], ['calls-summary', 'agent-state']] },
        { width: 1, rows: [['agent-summary']] },
      ],
    },
  },
  {
    name: 'Large team',
    board: {
      columns: [
        { width: 1, rows: [['calls-summary'], ['queues'], ['agent-state']] },
        { width: 1.6, rows: [['agent-summary'], ['top-agents', 'agent-of-month']] },
      ],
    },
  },
  {
    name: 'Many queues',
    board: {
      columns: [
        { width: 2, rows: [['queues'], ['calls-summary', 'agent-state']] },
        { width: 1, rows: [['sla'], ['csat'], ['kpi']] },
      ],
    },
  },
  {
    name: 'For visitors',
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

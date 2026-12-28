import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { BoardComponent } from '../../board/board.component';
import { DEFAULT_CONFIG, parseConfig, toConfigFile } from '../../core/config/app-config';
import { Board, cardsOn, fills } from '../../core/config/board';
import { moduleInfo } from '../../core/config/modules';
import { DATA_SOURCE } from '../../core/data-access/data-source.token';
import { BoardData } from '../../core/data-access/resources';
import {
  boardData,
  buildAgent,
  buildQueue,
  loadFonts,
  provideConfig,
  testConfig,
} from '../../testing';
import { TEMPLATES } from './templates';

describe('TEMPLATES', () => {
  // In rem, the same two screens as in the preview: 1920x1080 and 1366x768.
  const SCREENS = [
    { width: 106.67, height: 60 },
    { width: 97.57, height: 54.86 },
  ];
  // What each one has to have room for, on both of them.
  const ROOM_FOR: Record<string, { queues: number; agents: number }> = {
    Standard: { queues: 9, agents: 28 },
    'Small team': { queues: 3, agents: 14 },
    'Large team': { queues: 6, agents: 50 },
    'Many queues': { queues: 9, agents: 0 },
    'For visitors': { queues: 0, agents: 0 },
  };

  beforeAll(loadFonts);
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  const render = (board: Board, data: BoardData) => {
    const updates$ = of({ data, fetchedAt: new Date() });
    TestBed.configureTestingModule({
      providers: [
        provideConfig(testConfig({ board })),
        { provide: DATA_SOURCE, useValue: { updates$, connectionState$: of('live') } },
      ],
    });
    const fixture = TestBed.createComponent(BoardComponent);
    const element: HTMLElement = fixture.nativeElement;

    const resize = async ({ width, height }: { width: number; height: number }) => {
      // The cards are measured, so they have to be in their places.
      element.style.cssText = `width: ${width}rem; height: ${height}rem; --motion-rise: 0ms`;
      fixture.detectChanges();
      // The sizes arrive just before the next paint: first the one that turns the queues
      // into a table, then the one of that table.
      for (let round = 0; round < 2; round++) {
        await new Promise((done) => requestAnimationFrame(() => setTimeout(done)));
        fixture.detectChanges();
      }
    };
    return { element, resize };
  };

  for (const { name, board } of TEMPLATES) {
    describe(name, () => {
      it('is a board that config.json can hold', () => {
        const problems: string[] = [];
        const file = JSON.stringify(toConfigFile({ ...DEFAULT_CONFIG, board }));
        const read = parseConfig(JSON.parse(file), (problem) => problems.push(problem));
        expect(read.board).toEqual(board);
        expect(problems).toEqual([]);
      });

      it('leaves no space at the bottom of a column', () => {
        expect(board.columns.every(({ rows }) => rows.some(fills))).toBeTrue();
      });

      it('has room for all of its cards, and for what is in them', async () => {
        const { queues, agents } = ROOM_FOR[name];
        const data = {
          ...boardData,
          queues: Array.from({ length: queues }, (_, i) => buildQueue({ name: `Queue ${i}` })),
          agents: Array.from({ length: agents }, (_, i) =>
            buildAgent({ id: `A${i}`, name: 'Christopher Williams' }),
          ),
        };
        const { element, resize } = render(board, data);
        const all = (selector: string) => [...element.querySelectorAll(selector)];
        const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);

        for (const screen of SCREENS) {
          await resize(screen);

          const edge = element.getBoundingClientRect().bottom - rem;
          const rows = all('.column > .row');
          const lowest = Math.max(...rows.map((row) => row.getBoundingClientRect().bottom));
          expect(lowest)
            .withContext('the lowest card')
            .toBeLessThan(edge + 1);
          const heights = all('.row--fill').map((row) => row.clientHeight / rem);
          expect(Math.min(...heights))
            .withContext('height of a dial or a list')
            .toBeGreaterThan(10);

          if (board.columns.some(({ rows }) => rows.flat().includes('queues'))) {
            const text = element.querySelector('app-queues')!.textContent;
            const missing = data.queues.filter((queue) => !text!.includes(queue.name));
            expect(missing).withContext('queues that are left out').toEqual([]);
          }
          const cutOff = all('app-agent-summary .name').filter(
            (person) => person.scrollWidth > person.clientWidth,
          );
          expect(cutOff.length).withContext('names that are cut off').toBe(0);
        }
      });
    });
  }

  // With fewer queues they are cards, whose lines were once printed over each other.
  for (const { name, board } of TEMPLATES) {
    if (!cardsOn(board).includes('queues')) continue;

    for (const count of [1, 2, 3]) {
      it(`keeps the lines of ${count} queues apart in ${name}`, async () => {
        const queues = Array.from({ length: count }, (_, i) => buildQueue({ name: `Queue ${i}` }));
        const { element, resize } = render(board, { ...boardData, queues });
        for (const screen of SCREENS) {
          await resize(screen);
          const cards = [...element.querySelectorAll('app-queue-card')];
          const gaps = cards.flatMap((card) => {
            const values = [...card.querySelectorAll('.detail .value')].map((value) => {
              // The text itself, and not the box around it, which can be lower.
              const range = document.createRange();
              range.selectNodeContents(value);
              return range.getBoundingClientRect();
            });
            return values.slice(1).map(({ top }, i) => top - values[i].bottom);
          });
          expect(Math.min(...gaps, 0))
            .withContext(`${screen.width}rem wide`)
            .toBe(0);
        }
      });
    }
  }

  it('shows visitors no names of people', () => {
    const { board } = TEMPLATES.find(({ name }) => name === 'For visitors')!;
    const used = cardsOn(board).flatMap((card) => moduleInfo(card).uses ?? []);
    expect(used).not.toContain('agents');
    expect(used).not.toContain('agentsOfMonth');
  });
});

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Agent, AgentStatus } from '../../core/models';
import { buildAgent, buildCard, loadFonts } from '../../testing';
import { AgentSummaryComponent } from './agent-summary.component';

const { Ready, Talking, NotReady } = AgentStatus;

function buildAgents(count: number): Agent[] {
  return Array.from({ length: count }, (_, i) =>
    buildAgent({ id: `A${i + 1}`, name: `Agent ${i + 1}`, statusDurationSeconds: 6000 - 60 * i }),
  );
}

describe('AgentSummaryComponent', () => {
  let fixture: ComponentFixture<AgentSummaryComponent>;
  let element: HTMLElement;

  // Before there is a component: Angular draws one while it waits, also without its inputs.
  beforeAll(loadFonts);
  beforeEach(() => {
    fixture = TestBed.createComponent(AgentSummaryComponent);
    element = fixture.nativeElement;
    fixture.componentRef.setInput('card', buildCard('agent-summary'));
  });

  const show = (agents: Agent[]) => {
    fixture.componentRef.setInput('agents', agents);
    fixture.detectChanges();
  };
  const all = (selector: string) => [...element.querySelectorAll<HTMLElement>(selector)];
  const texts = (selector: string) => all(selector).map((found) => found.textContent!.trim());

  it('says so when there are no agents', () => {
    show([]);
    expect(all('.row').length).toBe(0);
    expect(element.textContent).toContain('No activity');
    expect(element.textContent).not.toContain('online');
  });

  it('has a row for every agent, each with their own values', () => {
    show([
      buildAgent({ id: 'A1', name: 'Ana', statusDurationSeconds: 180, inboundCalls: 4 }),
      buildAgent({ id: 'A2', name: 'Ben', statusDurationSeconds: 60, outboundCalls: 9 }),
    ]);
    expect(texts('.name')).toEqual(['Ana', 'Ben']);
    expect(texts('.duration')).toEqual(['3:00', '1:00']);
    expect(texts('.calls')).toEqual(['5 calls', '14 calls']);
    expect(texts('.count')).toEqual(['2 online']);
  });

  it('follows the team, up and down', () => {
    show(buildAgents(2));
    show(buildAgents(6));
    expect(all('.row').length).toBe(6);
    show(buildAgents(1));
    expect(texts('.count')).toEqual(['1 online']);
  });

  it('shows who is ready first, and in each state who is in it the longest', () => {
    const agent = (name: string, status: AgentStatus, statusDurationSeconds: number) =>
      buildAgent({ id: name, name, status, statusDurationSeconds });
    const team = [
      agent('Break', NotReady, 900),
      agent('Just ready', Ready, 5),
      agent('Talking', Talking, 300),
      agent('Long ready', Ready, 80),
    ];
    show(team);
    expect(texts('.name')).toEqual(['Long ready', 'Just ready', 'Talking', 'Break']);

    const given = { settings: { choices: { order: 'given' } } };
    fixture.componentRef.setInput('card', buildCard('agent-summary', given));
    fixture.detectChanges();
    expect(texts('.name')).toEqual(['Break', 'Just ready', 'Talking', 'Long ready']);
  });

  it('is a table whose cells can be traced to a person and a column', () => {
    show(buildAgents(2));
    expect(texts('[role=columnheader]')).toEqual(['Agent', 'State', 'Duration', 'Calls']);
    expect(all('tbody [role=rowheader][scope=row]').length).toBe(2);
    expect(all('tbody [role=row]:first-child [role=cell]').length).toBe(3);
  });

  it('shows people the way the company chose', () => {
    show(buildAgents(1));
    expect(all('app-avatar svg').length).toBeGreaterThan(0);
    const card = buildCard('agent-summary');
    fixture.componentRef.setInput('card', { ...card, faces: 'initials' });
    fixture.detectChanges();
    expect(texts('app-avatar')).toEqual(['A1']);
  });

  // Regression guard: 30 agents used to be squeezed into one column with every
  // row cut in half.
  describe('on a wall', () => {
    // In rem: as large as the card is on the usual board at 1920x1080.
    const CARD = { width: 30.4, height: 49.3 };

    const useWallLayout = (wall: boolean) =>
      spyOn(window, 'matchMedia').and.returnValue({ matches: !wall } as MediaQueryList);
    const showIn = async (count: number, { width, height } = CARD) => {
      document.body.append(element);
      element.style.cssText = `display: block; width: ${width}rem; height: ${height}rem`;
      // The rows are measured, so they have to be in their places.
      element.style.setProperty('--motion-glide', '0ms');
      show(buildAgents(count));
      // The size arrives through a ResizeObserver, just before the next paint.
      await new Promise((done) => requestAnimationFrame(() => setTimeout(done)));
      fixture.detectChanges();
      const { look, columns } = fixture.componentInstance.layout();
      return { look, columns };
    };
    const cutOff = () => {
      const panel = element.getBoundingClientRect();
      return all('.row')
        .filter((row) => {
          const { bottom, right } = row.getBoundingClientRect();
          return (
            row.scrollHeight > row.clientHeight + 1 || bottom > panel.bottom || right > panel.right
          );
        })
        .map((row) => row.textContent!.trim());
    };

    it('gets more columns and simpler rows as the team grows, and leaves nobody out', async () => {
      useWallLayout(true);
      for (const [count, look, columns] of [
        [5, 'full', 1],
        [14, 'full', 1],
        [15, 'picture', 2],
        [28, 'picture', 2],
        [29, 'words', 2],
        [32, 'words', 2],
        [33, 'line', 2],
        [50, 'line', 2],
        [51, 'names', 3],
        [75, 'names', 3],
      ] as const) {
        expect(await showIn(count))
          .withContext(`${count} agents`)
          .toEqual({ look, columns });
        expect(new Set(all('.row').map((row) => row.offsetLeft)).size).toBe(columns);
        expect(all('.row').length).toBe(count);
        expect(all('app-avatar').length).toBe(count <= 28 ? count : 0);
        expect(cutOff()).withContext(`${count} agents`).toEqual([]);
      }
    });

    // With 16 agents, somebody who had been on the phone for an hour used to be "Ch…".
    it('always has room for the name', async () => {
      useWallLayout(true);
      const shortened = (count: number, name: string) => {
        show(buildAgents(count).map((agent) => ({ ...agent, name })));
        return all('.name').filter((found) => found.scrollWidth > found.clientWidth).length;
      };
      for (const [count, name] of [
        [5, 'Christopher Williams'],
        [14, 'Christopher Williams'],
        [15, 'Christopher Williams'],
        [20, 'Christopher Williams'],
        [28, 'Christopher Williams'],
        [32, 'Christopher Williams'],
        [50, 'Sarah Johnson'],
        [75, 'Emily Davis'],
      ] as const) {
        await showIn(count);
        expect(shortened(count, name)).withContext(`${count} agents`).toBe(0);
      }
    });

    it('starts a second column only when the first one is full', async () => {
      useWallLayout(true);
      let count = 10;
      while ((await showIn(count)).columns === 1 && count < 40) {
        expect(cutOff()).withContext(`${count} agents`).toEqual([]);
        count++;
      }
      expect(count).toBe(15);
    });

    it('goes back to pictures in one column when there is room again', async () => {
      useWallLayout(true);
      expect((await showIn(32)).look).toBe('words');
      expect(await showIn(12)).toEqual({ look: 'full', columns: 1 });
    });

    // It still says everything to someone who can't see the screen.
    it('keeps the words for what it leaves out', async () => {
      useWallLayout(true);
      for (const count of [28, 32, 50, 75]) {
        await showIn(count);
        expect(texts('.state')[0]).toBe('Ready');
        expect(texts('.duration')[0]).toBe('1:40:00');
        expect(texts('.calls')[0]).toBe('6 calls');
      }
    });

    it('stays in one column in the stacked layout, where the page scrolls', async () => {
      useWallLayout(false);
      expect(await showIn(60, { width: 44, height: 56 })).toEqual({ look: 'full', columns: 1 });
      expect(all('.row')[0].clientHeight).toBeGreaterThanOrEqual(40);
    });
  });
});

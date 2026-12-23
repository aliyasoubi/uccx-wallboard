import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { AgentSummaryComponent } from './agent-summary.component';
import { Agent, AgentStatus } from '../../../../core/models/domain';

function buildAgents(count: number): Agent[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `A${i + 1}`,
    name: `Agent ${i + 1}`,
    status: AgentStatus.Ready,
    statusDurationSeconds: 60 * (i + 1),
    reason: null,
    inboundCalls: 0,
    outboundCalls: 0,
  }));
}

describe('AgentSummaryComponent', () => {
  let fixture: ComponentFixture<AgentSummaryComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [AgentSummaryComponent] }).compileComponents();
    fixture = TestBed.createComponent(AgentSummaryComponent);
  });

  it('shows the empty state when there are no agents', () => {
    fixture.componentRef.setInput('agents', []);
    fixture.detectChanges();
    const rows = fixture.debugElement.queryAll(By.css('.row'));
    expect(rows.length).toBe(0);
    expect(fixture.nativeElement.textContent).toContain('No activity');
  });

  // This is the direct regression test for the reported "only the first
  // list item works" symptom: every agent in the input array must render
  // as its own row, not just the first.
  it('renders a row for every agent, not just the first', () => {
    const agents = buildAgents(5);
    fixture.componentRef.setInput('agents', agents);
    fixture.detectChanges();

    const rows = fixture.debugElement.queryAll(By.css('.row'));
    expect(rows.length).toBe(5);

    const renderedNames = rows.map((row) =>
      row.query(By.css('.name')).nativeElement.textContent.trim(),
    );
    expect(renderedNames).toEqual(['Agent 1', 'Agent 2', 'Agent 3', 'Agent 4', 'Agent 5']);
  });

  it('renders each row´s own duration and status, not a copy of the first row', () => {
    const agents = buildAgents(3);
    fixture.componentRef.setInput('agents', agents);
    fixture.detectChanges();

    const durations = fixture.debugElement
      .queryAll(By.css('.duration'))
      .map((el) => el.nativeElement.textContent.trim());

    // 60s, 120s, 180s -> "1:00", "2:00", "3:00" — three distinct values,
    // proving each row is bound to its own agent rather than all rows
    // rendering the first agent's data.
    expect(durations).toEqual(['1:00', '2:00', '3:00']);
  });

  it('updates the online count to match the full agent list', () => {
    fixture.componentRef.setInput('agents', buildAgents(4));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('4 agents online');
  });

  it('re-renders all rows again after the agents input changes (no stale first-row-only cache)', () => {
    fixture.componentRef.setInput('agents', buildAgents(2));
    fixture.detectChanges();
    expect(fixture.debugElement.queryAll(By.css('.row')).length).toBe(2);

    fixture.componentRef.setInput('agents', buildAgents(6));
    fixture.detectChanges();
    expect(fixture.debugElement.queryAll(By.css('.row')).length).toBe(6);
  });

  // Regression guard: see the matching test in QueueListComponent's spec.
  it('keeps its rows readable when the card has no height to fill', () => {
    Object.assign(fixture.nativeElement.style, { width: '700px', height: 'auto' });
    fixture.componentRef.setInput('agents', buildAgents(3));
    fixture.detectChanges();
    for (const row of fixture.debugElement.queryAll(By.css('.row'))) {
      expect(row.nativeElement.clientHeight).toBeGreaterThanOrEqual(16);
    }
  });

  it('is a table whose cells can be traced to a person and a column', () => {
    fixture.componentRef.setInput('agents', buildAgents(2));
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    const headers = Array.from(el.querySelectorAll('[role=columnheader]'));
    expect(headers.map((h) => h.textContent)).toEqual(['Agent', 'State', 'Duration', 'Calls']);
    expect(el.querySelectorAll('tbody [role=rowheader][scope=row]').length).toBe(2);
    expect(el.querySelectorAll('tbody [role=row]:first-child [role=cell]').length).toBe(3);
  });

  // Regression guard: 30 agents used to be squeezed into one column with every
  // row cut in half.
  describe('large teams', () => {
    const show = async (count: number, width = 560, height = 900) => {
      // Not cssText, which would wipe the row sizes the component sets on itself.
      Object.assign(fixture.nativeElement.style, { width: `${width}px`, height: `${height}px` });
      fixture.componentRef.setInput('agents', buildAgents(count));
      fixture.detectChanges();
      // The size arrives through a ResizeObserver, just before the next paint.
      await new Promise((done) => requestAnimationFrame(() => setTimeout(done)));
      fixture.detectChanges();
    };
    const columnCount = (): number => {
      const rows = Array.from<HTMLElement>(fixture.nativeElement.querySelectorAll('.row'));
      return new Set(rows.map((row) => row.offsetLeft)).size;
    };
    const cutOff = (): string[] => {
      const panel = fixture.nativeElement.getBoundingClientRect();
      return Array.from<HTMLElement>(fixture.nativeElement.querySelectorAll('.row'))
        .filter((row) => {
          const box = row.getBoundingClientRect();
          return (
            row.scrollHeight > row.clientHeight ||
            box.bottom > panel.bottom ||
            box.right > panel.right
          );
        })
        .map((row) => row.textContent!.trim());
    };
    const useWallLayout = (wall: boolean) =>
      spyOn(window, 'matchMedia').and.returnValue({ matches: !wall } as MediaQueryList);

    it('adds columns as the team grows, and never cuts off or drops a row', async () => {
      useWallLayout(true);
      for (const [count, columns] of [
        [5, 1],
        [30, 2],
        [50, 3],
      ]) {
        await show(count);
        expect(columnCount()).withContext(`${count} agents`).toBe(columns);
        expect(fixture.nativeElement.querySelectorAll('.row').length).toBe(count);
        expect(cutOff()).withContext(`${count} agents`).toEqual([]);
      }
    });

    it('fits every row at the exact point where a second column is needed', async () => {
      useWallLayout(true);
      await show(1);
      let count = 1;
      while (columnCount() === 1 && count < 40) {
        expect(cutOff()).withContext(`${count} agents`).toEqual([]);
        await show(++count);
      }
      // 900px holds about 20 rows; far fewer would mean space is being wasted.
      expect(count).toBeGreaterThan(17);
      expect(columnCount()).toBe(2);
      expect(cutOff()).withContext(`${count} agents`).toEqual([]);
    });

    it('goes back to one column when there is room again', async () => {
      useWallLayout(true);
      await show(30);
      expect(fixture.componentInstance.isCompact()).toBeTrue();
      await show(30, 560, 1800);
      expect(fixture.componentInstance.isCompact()).toBeFalse();
    });

    it('says what the call count is once the column headers are hidden', async () => {
      useWallLayout(true);
      await show(5);
      expect(fixture.nativeElement.querySelector('.calls').textContent.trim()).toBe('0');
      await show(30);
      expect(fixture.nativeElement.querySelector('.calls').textContent).toMatch(/0\s+calls/);
    });

    it('stays in one column in the stacked layout, where the page scrolls', async () => {
      useWallLayout(false);
      await show(60, 700);
      expect(fixture.componentInstance.columns()).toBe(1);
    });
  });
});

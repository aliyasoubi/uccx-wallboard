import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AgentStateSummary } from '../../core/models';
import { buildCard } from '../../testing';
import { AgentStateComponent } from './agent-state.component';

describe('AgentStateComponent', () => {
  let fixture: ComponentFixture<AgentStateComponent>;

  beforeEach(() => {
    fixture = TestBed.createComponent(AgentStateComponent);
    const card = buildCard('agent-state', { settings: { title: 'Team now' } });
    fixture.componentRef.setInput('card', card);
  });

  const show = (summary?: AgentStateSummary) => {
    fixture.componentRef.setInput('summary', summary);
    fixture.detectChanges();
    const element: HTMLElement = fixture.nativeElement;
    const texts = (selector: string) =>
      [...element.querySelectorAll(selector)].map((found) => found.textContent!.trim());
    return { title: texts('h2'), labels: texts('.label'), values: texts('.value') };
  };
  const ends = () => fixture.componentInstance.states().map(({ end }) => end);

  it('shows how many agents are in each state, under the title of the card', () => {
    expect(show({ total: 9, ready: 4, talking: 1, notReady: 4 })).toEqual({
      title: ['Team now'],
      labels: ['Ready', 'Talking', 'Not ready'],
      values: ['4', '1', '4'],
    });
  });

  // The total of the backend can include states that the board doesn't show.
  it('fills the bar with the three numbers above it, whatever the total is', () => {
    show({ total: 20, ready: 5, talking: 3, notReady: 2 });
    expect(ends()).toEqual([0.5, 0.8, 1]);
  });

  it('shows dashes and an empty bar without data, and zeros when nobody is there', () => {
    expect(show().values).toEqual(['—', '—', '—']);
    expect(ends()).toEqual([0, 0, 0]);
    expect(show({ total: 0, ready: 0, talking: 0, notReady: 0 }).values).toEqual(['0', '0', '0']);
    expect(ends()).toEqual([0, 0, 0]);
  });
});

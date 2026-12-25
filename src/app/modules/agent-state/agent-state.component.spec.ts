import { TestBed } from '@angular/core/testing';
import { settingsOf } from '../../testing';
import { AgentStateComponent } from './agent-state.component';

describe('AgentStateComponent', () => {
  it('shows how many agents are in each state, under the configured title', () => {
    const fixture = TestBed.createComponent(AgentStateComponent);
    fixture.componentRef.setInput('settings', settingsOf('agent-state', { title: 'Team now' }));
    fixture.componentRef.setInput('summary', { total: 9, ready: 4, talking: 1, notReady: 4 });
    fixture.detectChanges();
    const text = (selector: string) =>
      [...fixture.nativeElement.querySelectorAll(selector)].map((e) => e.textContent.trim());
    expect(text('h2')).toEqual(['Team now']);
    expect(text('.ring-total')).toEqual(['9']);
    expect(text('.legend-value')).toEqual(['4', '1', '4']);
  });
});

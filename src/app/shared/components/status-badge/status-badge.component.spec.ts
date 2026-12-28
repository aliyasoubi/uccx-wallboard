import { TestBed } from '@angular/core/testing';
import { AgentStatus } from '../../../core/models';
import { StatusBadgeComponent } from './status-badge.component';

describe('StatusBadgeComponent', () => {
  const show = (status: AgentStatus, reason: string | null = null) => {
    const fixture = TestBed.createComponent(StatusBadgeComponent);
    fixture.componentRef.setInput('status', status);
    fixture.componentRef.setInput('reason', reason);
    fixture.detectChanges();
    const element: HTMLElement = fixture.nativeElement;
    return {
      text: element.textContent!.trim(),
      icon: element.querySelector('app-icon')!.className,
      color: element.style.color,
    };
  };

  it('names each state with a word, an icon and a color', () => {
    expect(show(AgentStatus.Ready)).toEqual({
      text: 'Ready',
      icon: 'ti ti-circle-check',
      color: 'var(--color-status-normal)',
    });
    expect(show(AgentStatus.Talking)).toEqual({
      text: 'Talking',
      icon: 'ti ti-phone',
      color: 'var(--color-status-accent)',
    });
    expect(show(AgentStatus.NotReady)).toEqual({
      text: 'Not ready',
      icon: 'ti ti-player-pause',
      color: 'var(--color-status-neutral)',
    });
  });

  it('says why an agent is not ready, and changes nothing else for that', () => {
    const usual = show(AgentStatus.NotReady);
    expect(show(AgentStatus.NotReady, 'Lunch')).toEqual({ ...usual, text: 'Lunch' });
  });

  it('shortens a long reason instead of cutting through a letter', () => {
    const fixture = TestBed.createComponent(StatusBadgeComponent);
    fixture.componentRef.setInput('status', AgentStatus.NotReady);
    fixture.componentRef.setInput('reason', 'After call work');
    fixture.nativeElement.style.width = '5rem';
    fixture.detectChanges();
    const word: HTMLElement = fixture.nativeElement.querySelector('.word');
    expect(word.scrollWidth).toBeGreaterThan(word.clientWidth);
    expect(getComputedStyle(word).textOverflow).toBe('ellipsis');
    expect(fixture.nativeElement.scrollWidth).toBe(fixture.nativeElement.clientWidth);
  });

  it('ignores a reason in every other state', () => {
    expect(show(AgentStatus.Ready, 'Lunch').text).toBe('Ready');
  });
});

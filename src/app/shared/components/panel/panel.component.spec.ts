import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  FRESH_STATUS,
  LOADING_STATUS,
  ResourceStatus,
} from '../../../core/policies/freshness.policy';
import { Severity } from '../../../core/models';
import { PanelComponent } from './panel.component';

@Component({
  imports: [PanelComponent],
  template: `
    <app-panel
      [card]="{ info, settings, status: status() }"
      [heading]="heading()"
      [severity]="severity()"
      [emptyText]="emptyText()"
    >
      <span panelAside class="aside">On Target</span>
      <p class="content">42</p>
    </app-panel>
  `,
})
class HostComponent {
  readonly info = { icon: 'ti-users', fill: true };
  readonly settings = { title: 'Queues' };
  readonly heading = signal<string | undefined>(undefined);
  readonly status = signal<ResourceStatus>(FRESH_STATUS);
  readonly severity = signal<Severity>('normal');
  readonly emptyText = signal('');
}

describe('PanelComponent', () => {
  let fixture: ComponentFixture<HostComponent>;
  let el: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  const show = (status: ResourceStatus, emptyText = '') => {
    fixture.componentInstance.status.set(status);
    fixture.componentInstance.emptyText.set(emptyText);
    fixture.detectChanges();
  };

  it('renders a real heading, the aside and the content', () => {
    expect(el.querySelector('h2')?.textContent).toContain('Queues');
    expect(el.querySelector('h2 .ti-users')).not.toBeNull();
    expect(el.querySelector('.aside')).not.toBeNull();
    expect(el.querySelector('.content')).not.toBeNull();
    expect(el.querySelector('.panel--stale')).toBeNull();
  });

  it('can have another heading than the title of the card', () => {
    fixture.componentInstance.heading.set('Sales');
    fixture.detectChanges();
    expect(el.querySelector('h2')?.textContent!.trim()).toBe('Sales');
  });

  // The aside is where "On Target" or "5 agents online" sits, which is exactly
  // what must not stay up beside old data.
  it('when stale, keeps the content but swaps the aside for when it was last good', () => {
    show({ freshness: 'stale', lastUpdated: new Date(2026, 6, 21, 14, 2) });
    expect(el.querySelector('.panel--stale')).not.toBeNull();
    expect(el.querySelector('.content')).not.toBeNull();
    expect(el.querySelector('.aside')).toBeNull();
    expect(el.querySelector('.stale-chip')?.textContent).toMatch(/Stale since\s*14:02/);
  });

  // Regression guard: the chip squeezed the heading of a narrow queue card to
  // "S…", so a stale board no longer said which queue was which.
  it('leaves room for the heading beside the stale chip in a narrow card', () => {
    el.style.cssText = 'display: block; width: 150px';
    show({ freshness: 'stale', lastUpdated: new Date(2026, 6, 21, 14, 2) });
    const heading = el.querySelector('.panel-heading-text')!;
    expect(heading.scrollWidth).toBeLessThanOrEqual(heading.clientWidth);
    expect(el.querySelector('.stale-chip')?.textContent).toContain('14:02');
  });

  it('says "No data" when the resource never loaded', () => {
    show({ freshness: 'stale', lastUpdated: null });
    expect(el.querySelector('.stale-chip')?.textContent).toContain('No data');
  });

  it('replaces the content with the empty message', () => {
    show(FRESH_STATUS, 'No activity');
    expect(el.querySelector('.content')).toBeNull();
    expect(el.textContent).toContain('No activity');
  });

  it('does not claim "No activity" before it knows', () => {
    show(LOADING_STATUS, 'No activity');
    expect(el.textContent).toContain('Loading…');
    expect(el.textContent).not.toContain('No activity');

    show({ freshness: 'stale', lastUpdated: null }, 'No activity');
    expect(el.textContent).toContain('Unavailable');
    expect(el.textContent).not.toContain('No activity');
  });

  it('lights up for a problem, but not for one that is only in old numbers', () => {
    fixture.componentInstance.severity.set('critical');
    fixture.detectChanges();
    expect(el.querySelector('.panel--critical')).not.toBeNull();
    show({ freshness: 'stale', lastUpdated: new Date() });
    expect(el.querySelector('.panel--critical')).toBeNull();
  });
});

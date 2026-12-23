import { ComponentFixture, TestBed } from '@angular/core/testing';
import { GaugePanelComponent } from './gauge-panel.component';

// Real readings, missing readings and threshold behavior are covered through
// the SLA and CSAT gauge specs; this covers what those two don't vary.
describe('GaugePanelComponent', () => {
  let fixture: ComponentFixture<GaugePanelComponent>;
  let el: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [GaugePanelComponent] }).compileComponents();
    fixture = TestBed.createComponent(GaugePanelComponent);
    el = fixture.nativeElement;
    fixture.componentRef.setInput('heading', 'Quality');
    fixture.componentRef.setInput('max', 10);
    fixture.componentRef.setInput('unit', ' pts');
    fixture.componentRef.setInput('thresholds', { warning: 7, critical: 4 });
    fixture.componentRef.setInput('severityLabels', {
      normal: 'Good',
      warning: 'Fair',
      critical: 'Bad',
    });
  });

  it('describes any lower-is-worse metric purely from its inputs', () => {
    for (const [value, label, icon] of [
      [9, 'Good', 'ti-circle-check'],
      [6, 'Fair', 'ti-alert-triangle'],
      [2, 'Bad', 'ti-alert-octagon'],
    ] as const) {
      fixture.componentRef.setInput('value', value);
      fixture.detectChanges();
      const chip = el.querySelector('.status-chip');
      expect(chip?.textContent).toContain(label);
      expect(chip?.querySelector(`.${icon}`))
        .withContext(label)
        .not.toBeNull();
      expect(el.querySelector('.meter-value')?.textContent).toContain(`${value}.0 pts`);
    }
  });

  it('withdraws its verdict when the data is stale', () => {
    fixture.componentRef.setInput('value', 9);
    fixture.componentRef.setInput('status', { freshness: 'stale', lastUpdated: new Date() });
    fixture.detectChanges();
    expect(el.textContent).not.toContain('Good');
    expect(el.querySelector('.panel--stale')).not.toBeNull();
  });

  it('announces a missing reading as "No data", not as a value of 0', () => {
    fixture.detectChanges();
    const meter = el.querySelector('[role=meter]');
    expect(meter?.getAttribute('aria-valuetext')).toBe('No data');

    fixture.componentRef.setInput('value', 9);
    fixture.detectChanges();
    expect(meter?.getAttribute('aria-valuetext')).toBe('9.0 pts');
  });
});

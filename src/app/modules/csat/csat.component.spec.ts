import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { GaugePanelComponent } from '../../shared/components';
import { provideConfig, provideLimits, serviceMetrics } from '../../testing';
import { CsatComponent } from './csat.component';

describe('CsatComponent', () => {
  let fixture: ComponentFixture<CsatComponent>;

  const create = (provider = provideConfig()) => {
    TestBed.resetTestingModule().configureTestingModule({ providers: [provider] });
    fixture = TestBed.createComponent(CsatComponent);
  };
  beforeEach(() => create());

  const show = (changes: object = {}): GaugePanelComponent => {
    fixture.componentRef.setInput('serviceMetrics', { ...serviceMetrics, ...changes });
    fixture.detectChanges();
    return fixture.debugElement.query(By.directive(GaugePanelComponent)).componentInstance;
  };

  it('shows a good score', () => {
    expect(show().severity()).toBe('normal');
    // The same green as a good SLA beside it.
    expect(show().colorVar()).toBe('var(--color-status-normal)');
    expect(fixture.nativeElement.textContent).toContain('4.6');
  });

  it('turns red at the critical limit', () => {
    const gauge = show({ csatScore: 2 });
    expect(gauge.severity()).toBe('critical');
    expect(gauge.colorVar()).toBe('var(--color-status-critical)');
  });

  it('takes its limits from the config', () => {
    create(provideLimits({ csatScore: { warning: 99, critical: 97 } }));
    expect(show().severity()).toBe('critical');
  });

  it('shows a dash for a missing score instead of failing', () => {
    for (const missing of [undefined, null, NaN]) {
      expect(show({ csatScore: missing }).hasData()).toBeFalse();
      expect(fixture.nativeElement.textContent).toContain('—');
      expect(fixture.nativeElement.textContent).not.toContain('NaN');
    }
  });

  it('takes 0 for a real score', () => {
    expect(show({ csatScore: 0 }).hasData()).toBeTrue();
    expect(fixture.nativeElement.textContent).toContain('0.0');
  });
});

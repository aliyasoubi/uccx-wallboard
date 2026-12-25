import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CardName } from '../../core/config/modules';
import { ServiceMetrics } from '../../core/models';
import { boardData, buildCard } from '../../testing';
import { GaugeComponent } from './gauge.component';

const MINUTE = 60_000;

describe('GaugeComponent', () => {
  let fixture: ComponentFixture<GaugeComponent>;
  let element: HTMLElement;

  beforeEach(() => {
    fixture = TestBed.createComponent(GaugeComponent);
    element = fixture.nativeElement;
  });

  const show = (name: CardName, changes: Partial<Record<keyof ServiceMetrics, unknown>> = {}) => {
    const serviceMetrics = { ...boardData.serviceMetrics, ...changes } as ServiceMetrics;
    fixture.componentRef.setInput('card', buildCard(name));
    fixture.componentRef.setInput('data', { serviceMetrics });
    fixture.detectChanges();
    const { measure, caption, colorVar } = fixture.componentInstance;
    return [measure().value, caption(), colorVar()];
  };

  it('says how good the number is, in a word and a color', () => {
    const [normal, warning, critical] = ['normal', 'warning', 'critical'].map(
      (severity) => `var(--color-status-${severity})`,
    );
    expect(show('sla')).toEqual(['94.6%', 'On target', normal]);
    expect(show('sla', { slaPercent: 80 })).toEqual(['80.0%', 'At risk', warning]);
    expect(show('sla', { slaPercent: 0 })).toEqual(['0.0%', 'Breached', critical]);
    expect(show('csat')).toEqual(['4.6', 'Satisfied', normal]);
    expect(show('csat', { csatScore: 2 })).toEqual(['2.0', 'Poor', critical]);
  });

  // Once a green 0% on every page load, and "NaN" in an outage.
  it('claims nothing without a number', () => {
    for (const slaPercent of [undefined, null, NaN]) {
      const [value, caption, color] = show('sla', { slaPercent });
      expect([value, caption]).toEqual(['—', 'No data']);
      expect(color).not.toContain('status');
    }
    expect(element.querySelector('.sweep--empty')).not.toBeNull();
  });

  describe('trend', () => {
    const trend = (...values: number[]) => {
      const points = values.map((value, i) => ({ at: i * MINUTE, value }));
      fixture.componentRef.setInput('trend', points);
      show('sla');
      return fixture.componentInstance.change();
    };

    it('says how the number changed, and in which time', () => {
      expect(trend(90, 91, 92, 91, 94.5)).toEqual({
        icon: 'ti-trending-up',
        text: '+4.5 in 4 min',
      });
      const hour = Array.from({ length: 60 }, (_, i) => 90 - i / 10);
      expect(trend(...hour)).toEqual({ icon: 'ti-trending-down', text: '−5.9 in an hour' });
      expect(trend(90, 95, 95, 95, 90.01)).toEqual({ icon: '', text: 'Same for 4 min' });
    });

    it('says nothing about a direction after a minute or two', () => {
      expect(trend(90, 91)).toBeNull();
      expect(element.querySelector('app-sparkline')).toBeNull();
    });

    it('draws the line only where the dial leaves room for it', async () => {
      document.body.append(element);
      const isDrawn = async (height: number) => {
        element.style.cssText = `display: block; width: 260px; height: ${height}px`;
        trend(90, 91, 92, 93, 94);
        await new Promise((done) => requestAnimationFrame(() => setTimeout(done)));
        fixture.detectChanges();
        return element.querySelector('app-sparkline') !== null;
      };
      expect(await isDrawn(420)).toBeTrue();
      expect(await isDrawn(210)).toBeFalse();
    });
  });
});

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FieldOf } from '../../core/config/modules';
import {
  callSummary,
  provideConfig,
  provideLimits,
  serviceMetrics,
  settingsOf,
} from '../../testing';
import { KpiComponent } from './kpi.component';

describe('KpiComponent', () => {
  let fixture: ComponentFixture<KpiComponent>;

  const create = (provider = provideConfig()) => {
    TestBed.resetTestingModule().configureTestingModule({ providers: [provider] });
    fixture = TestBed.createComponent(KpiComponent);
    fixture.componentRef.setInput('callSummary', callSummary);
    fixture.componentRef.setInput('serviceMetrics', serviceMetrics);
  };
  beforeEach(() => create());

  const ALL: FieldOf<'kpi'>[] = ['fcr', 'awd', 'aht', 'calls-in-queue'];
  const show = (fields: FieldOf<'kpi'>[]) =>
    fixture.componentRef.setInput('settings', settingsOf('kpi', { title: 'Numbers', fields }));
  const tiles = () => {
    fixture.detectChanges();
    return fixture.componentInstance.tiles();
  };

  // "Calls in queue" is left out by a product decision, so a company has to ask for it.
  it('shows FCR, AWD and AHT by default', () => {
    expect(tiles().map((tile) => [tile.label, tile.value])).toEqual([
      ['FCR', '85%'],
      ['AWD', '0:20'],
      ['AHT', '1:40'],
    ]);
    expect(fixture.nativeElement.querySelector('h2').textContent).toContain('KPI Metrics');
  });

  it('shows what a company chose instead, in its order and under its title', () => {
    show(['calls-in-queue', 'awd']);
    fixture.detectChanges();
    const labels = [...fixture.nativeElement.querySelectorAll('.label')];
    expect(labels.map((label) => label.textContent.trim())).toEqual(['Calls in queue', 'AWD']);
    expect(fixture.nativeElement.querySelector('h2').textContent).toContain('Numbers');
  });

  it('calls a number what the company calls it', () => {
    const labels = { ...settingsOf('kpi').labels, aht: 'Speed' };
    fixture.componentRef.setInput('settings', settingsOf('kpi', { labels }));
    expect(tiles().map((tile) => tile.label)).toEqual(['FCR', 'AWD', 'Speed']);
  });

  it('turns red at the critical limit', () => {
    show(ALL);
    fixture.componentRef.setInput('callSummary', {
      ...callSummary,
      avgWaitSeconds: 90,
      avgTalkSeconds: 200,
      callsWaiting: 10,
    });
    fixture.componentRef.setInput('serviceMetrics', { ...serviceMetrics, fcrPercent: 40 });
    expect(tiles().every((tile) => tile.severity === 'critical')).toBeTrue();
  });

  it('takes the limits from the config', () => {
    create(provideLimits({ avgWaitSeconds: { warning: 10, critical: 15 } }));
    expect(tiles().find((tile) => tile.label === 'AWD')?.severity).toBe('critical');
  });

  it('shows placeholders, without a color, before the data arrives', () => {
    show(ALL);
    fixture.componentRef.setInput('callSummary', undefined);
    fixture.componentRef.setInput('serviceMetrics', undefined);
    expect(tiles().map((tile) => tile.value)).toEqual(['—', '--:--', '--:--', '—']);
    expect(tiles().every((tile) => tile.severity === 'normal')).toBeTrue();
  });

  it('never shows "NaN%" for a missing FCR', () => {
    for (const bad of [undefined, null, NaN]) {
      fixture.componentRef.setInput('serviceMetrics', { ...serviceMetrics, fcrPercent: bad });
      expect(tiles()[0]).toEqual({ label: 'FCR', value: '—', severity: 'normal' });
    }
  });
});

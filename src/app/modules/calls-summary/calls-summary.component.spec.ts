import { ComponentFixture, TestBed } from '@angular/core/testing';
import { callSummary, provideConfig, provideLimits, settingsOf } from '../../testing';
import { CallsSummaryComponent } from './calls-summary.component';

describe('CallsSummaryComponent', () => {
  let fixture: ComponentFixture<CallsSummaryComponent>;

  const create = (provider = provideConfig()) => {
    TestBed.resetTestingModule().configureTestingModule({ providers: [provider] });
    fixture = TestBed.createComponent(CallsSummaryComponent);
  };
  beforeEach(() => create());

  const tiles = (changes = {}) => {
    fixture.componentRef.setInput('callSummary', { ...callSummary, ...changes });
    fixture.componentRef.setInput('outboundCalls', 31);
    fixture.detectChanges();
    return fixture.componentInstance.tiles();
  };
  const icon = (name: string): HTMLElement =>
    fixture.nativeElement.querySelector(`i.ti-phone-${name}`);

  it('shows the four counts, each with its icon', () => {
    expect(tiles().map((tile) => [tile.label, tile.value])).toEqual([
      ['Incoming', 500],
      ['Outbound', 31],
      ['Answered', 483],
      ['Abandoned', 17],
    ]);
    for (const name of ['incoming', 'outgoing', 'check', 'x']) {
      expect(icon(name)).withContext(name).not.toBeNull();
    }
  });

  it('shows only what a company chose', () => {
    fixture.componentRef.setInput(
      'settings',
      settingsOf('calls-summary', { fields: ['abandoned'] }),
    );
    expect(tiles().map((tile) => tile.label)).toEqual(['Abandoned']);
  });

  it('shows dashes before the data arrives', () => {
    fixture.detectChanges();
    const tilesNow = fixture.componentInstance.tiles();
    expect(tilesNow.map((tile) => tile.value)).toEqual(['—', '—', '—', '—']);
    expect(tilesNow[3].severity).toBe('normal');
  });

  it('flags Abandoned by its share of all calls, with the limit from the config', () => {
    expect(tiles({ totalCalls: 100, abandonedCalls: 3 })[3].severity).toBe('normal');
    expect(tiles({ totalCalls: 100, abandonedCalls: 15 })[3].severity).toBe('critical');

    create(provideLimits({ abandonedRatio: { warning: 0.01, critical: 0.02 } }));
    expect(tiles({ totalCalls: 100, abandonedCalls: 3 })[3].severity).toBe('critical');
  });

  // Outbound was once always amber and Abandoned always red, so the board looked
  // alarmed on a good day.
  it('uses the colors of an alarm only for an alarm', () => {
    tiles();
    for (const name of ['incoming', 'outgoing', 'check', 'x']) {
      expect(icon(name).style.color)
        .withContext(name)
        .not.toMatch(/warning|critical/);
    }
    tiles({ totalCalls: 100, abandonedCalls: 15 });
    expect(icon('x').style.color).toBe('var(--color-status-critical)');
    expect(icon('outgoing').style.color).not.toMatch(/warning|critical/);
  });
});

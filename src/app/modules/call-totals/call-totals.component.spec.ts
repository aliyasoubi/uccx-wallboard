import { TestBed } from '@angular/core/testing';
import { boardData, settingsOf } from '../../testing';
import { CallTotalsComponent } from './call-totals.component';

describe('CallTotalsComponent', () => {
  const tiles = (inputs: Record<string, unknown>) => {
    const fixture = TestBed.createComponent(CallTotalsComponent);
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    fixture.detectChanges();
    return [...fixture.nativeElement.querySelectorAll('.tile')].map((tile) => [
      tile.querySelector('.label').textContent.trim(),
      tile.querySelector('.value').textContent.trim(),
    ]);
  };

  it('shows calls and talk time for both directions', () => {
    expect(tiles({ callTotals: boardData.callTotals })).toEqual([
      ['Inbound', '114,795'],
      ['Outbound', '69,866'],
      ['Talk in', '3,842h'],
      ['Talk out', '1,401h'],
    ]);
  });

  it('shows only what a company chose', () => {
    const settings = settingsOf('call-totals', { fields: ['talk-out'] });
    expect(tiles({ callTotals: boardData.callTotals, settings })).toEqual([['Talk out', '1,401h']]);
  });

  it('shows dashes before the totals arrive', () => {
    expect(tiles({}).map(([, value]) => value)).toEqual(['—', '—', '—', '—']);
  });
});

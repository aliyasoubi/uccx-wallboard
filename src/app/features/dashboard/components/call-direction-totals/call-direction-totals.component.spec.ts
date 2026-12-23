import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CallDirectionTotalsComponent } from './call-direction-totals.component';

describe('CallDirectionTotalsComponent', () => {
  let fixture: ComponentFixture<CallDirectionTotalsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CallDirectionTotalsComponent],
    }).compileComponents();
    fixture = TestBed.createComponent(CallDirectionTotalsComponent);
  });

  const tiles = () =>
    [...fixture.nativeElement.querySelectorAll('.tile')].map((tile) => [
      tile.querySelector('.label').textContent.trim(),
      tile.querySelector('.value').textContent.trim(),
    ]);

  it('shows calls and talk time for both directions', () => {
    fixture.componentRef.setInput('summary', {
      inboundCalls: 114795,
      inboundTalkSeconds: 13833946,
      outboundCalls: 69866,
      outboundTalkSeconds: 5045989,
    });
    fixture.detectChanges();
    expect(tiles()).toEqual([
      ['Inbound', '114,795'],
      ['Outbound', '69,866'],
      ['Talk in', '3,842h'],
      ['Talk out', '1,401h'],
    ]);
  });

  it('shows dashes before the totals arrive', () => {
    fixture.detectChanges();
    expect(tiles().map(([, value]) => value)).toEqual(['—', '—', '—', '—']);
  });
});

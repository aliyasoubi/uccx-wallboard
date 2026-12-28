import { TestBed } from '@angular/core/testing';
import { findAttention } from '../../core/cards/attention';
import { boardData, buildCard } from '../../testing';
import { FlagComponent } from './flag.component';

describe('FlagComponent', () => {
  const thresholds = { abandonedRatio: { warning: 0.01, critical: 0.02 } };
  const card = buildCard('calls-summary', { settings: { limits: thresholds } });
  const [flag] = findAttention([card], boardData).today;

  const show = (small: boolean) => {
    const fixture = TestBed.createComponent(FlagComponent);
    fixture.componentRef.setInput('flag', flag);
    fixture.componentRef.setInput('small', small);
    fixture.detectChanges();
    const element: HTMLElement = fixture.nativeElement;
    return {
      text: element.textContent!.replace(/\s+/g, ' ').trim(),
      icon: element.querySelector('app-icon')!.getAttribute('aria-label'),
    };
  };

  it('says how bad which number is, and whose it is', () => {
    expect(show(false)).toEqual({ text: '17 All callsAbandoned', icon: 'Critical' });
  });

  it('gives the share instead of the count when it is small', () => {
    expect(show(true).text).toEqual('3% All callsAbandoned');
  });
});

import { DEFAULT_CONFIG } from '../../core/config/app-config';
import { settingsOf } from '../../core/config/card-settings';
import { showForm } from '../../testing/form';
import { CardLimitsComponent } from './card-limits.component';

describe('CardLimitsComponent', () => {
  const NUMBER = 'input[type="number"]';
  const show = (name: string) => showForm(CardLimitsComponent, { name, draft: DEFAULT_CONFIG });

  it('shows a share as a percentage and saves it as a share', () => {
    const { enter, find, form } = show('calls-summary');
    const amber = find<HTMLInputElement>(NUMBER)!;
    expect(amber.value).toBe('5');
    enter(NUMBER, '7');
    expect(form.draft().thresholds.abandonedRatio).toEqual({ warning: 0.07, critical: 0.1 });
    expect(amber.value).toBe('7');
  });

  it('says which other cards use the same limit', () => {
    const { text } = show('sla');
    expect(text()).toContain('Amber at or below');
    expect(text()).toContain('Also changes Queues');
  });

  it('gives a card limits of its own, and takes them away again', () => {
    const { enter, find, form, text, tick } = show('sla');
    const own = () => settingsOf(form.draft().modules, 'sla').limits;
    tick('Only on this card');
    enter(NUMBER, '95');
    expect(own()).toEqual({ slaPercent: { warning: 95, critical: 50 } });
    expect(form.draft().thresholds).toEqual(DEFAULT_CONFIG.thresholds);
    expect(text()).not.toContain('Also changes');

    tick('Only on this card');
    expect(own()).toEqual({});
    expect(find<HTMLInputElement>(NUMBER)!.value).toBe('80');
  });
});

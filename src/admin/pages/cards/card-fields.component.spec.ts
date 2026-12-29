import { TestBed } from '@angular/core/testing';
import { defaultSettings } from '../../../app/core/config/card-settings';
import { moduleInfo } from '../../../app/core/config/modules';
import { showForm } from '../../testing/form';
import { CardFieldsComponent } from './card-fields.component';

describe('CardFieldsComponent', () => {
  const show = () => {
    const shown = showForm(CardFieldsComponent, {
      usual: moduleInfo('kpi').fields,
      settings: defaultSettings('kpi'),
    });
    return { ...shown, order: () => shown.form.settings().fields };
  };

  it('hides a field, and shows it again at the end', () => {
    const { enter, find, order } = show();
    enter('[aria-label="Show FCR"]', '');
    expect(order()).toEqual(['awd', 'aht']);
    expect(find('[aria-label="Move FCR up"]')).toBeNull();
    enter('[aria-label="Show FCR"]', '');
    expect(order()).toEqual(['awd', 'aht', 'fcr']);
  });

  it('moves a field with the arrows, keeps the focus there, and stops at both ends', () => {
    const { find, host, order, press } = show();
    document.body.append(host);
    const up = find('[aria-label="Move AHT up"]')!;
    up.focus();
    press('Move AHT up');
    TestBed.tick();
    expect(order()).toEqual(['fcr', 'aht', 'awd']);
    expect(document.activeElement).toBe(up);

    press('Move AHT up');
    press('Move AHT up');
    expect(order()).toEqual(['aht', 'fcr', 'awd']);
    press('Move AWD down');
    expect(order()).toEqual(['aht', 'fcr', 'awd']);
    press('Move FCR down');
    expect(order()).toEqual(['aht', 'awd', 'fcr']);
  });

  it('gives a field another name', () => {
    const { enter, form } = show();
    enter('[aria-label="Name of FCR"]', 'Solved at once');
    expect(form.settings().labels).toEqual({
      ...defaultSettings('kpi').labels,
      fcr: 'Solved at once',
    });
  });
});

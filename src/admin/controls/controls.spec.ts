import { LIMIT_NAMES, LIMITS } from '../../app/core/policies/status-thresholds.policy';
import { showForm } from '../testing/form';
import { LimitFieldsComponent } from './limit-fields.component';
import { NumberFieldComponent } from './number-field.component';
import { TextFieldComponent } from './text-field.component';
import { ToggleGroupComponent } from './toggle-group.component';

describe('the controls of the admin', () => {
  it('a text field has a name, gives every letter, and says what is wrong', () => {
    const { enter, find, form, labelled, set } = showForm(TextFieldComponent, {
      ...{ label: 'Title', placeholder: 'Any', value: 'Ours' },
    });
    const input = labelled('Title');
    expect([input.value, input.placeholder, input.ariaInvalid]).toEqual(['Ours', 'Any', 'false']);
    enter('input', 'Theirs');
    expect(form.value()).toBe('Theirs');
    set({ value: '', problem: 'Has to be text' });
    expect([input.value, input.ariaInvalid]).toEqual(['', 'true']);
    expect(find('[role="status"]')!.textContent).toBe('Has to be text');
  });

  it('a number field gives its number when it is finished, also none', () => {
    const { fill, form, labelled } = showForm(NumberFieldComponent, {
      ...{ label: 'Seconds', value: 3, min: 1, max: 60, step: 0.5 },
    });
    const given: number[] = [];
    form.valueChange.subscribe((value) => given.push(value));
    const input = labelled('Seconds');
    expect([input.value, input.min, input.max, input.step]).toEqual(['3', '1', '60', '0.5']);
    input.value = '1';
    input.dispatchEvent(new Event('input'));
    expect(given).toEqual([]);
    fill(input, '15');
    fill(input, '');
    expect(given).toEqual([15, NaN]);
  });

  it('a toggle group has one button that is pressed', () => {
    const options = [
      { value: 'small', label: 'Small' },
      { value: 'large', label: 'Large' },
    ];
    const { all, form, host, press } = showForm(ToggleGroupComponent, {
      ...{ label: 'Size', options, value: 'small' },
    });
    const pressed = () =>
      all('button')
        .filter((button) => button.ariaPressed === 'true')
        .map((button) => button.textContent!.trim());
    expect([host.role, host.ariaLabel]).toEqual(['group', 'Size']);
    expect(pressed()).toEqual(['Small']);
    press('Large');
    expect([pressed(), form.value()]).toEqual([['Large'], 'large']);
  });

  for (const name of LIMIT_NAMES) {
    it(`the limits of ${LIMITS[name].label} have an amber and a red side`, () => {
      const value = { warning: 0.05, critical: 0.1 };
      const { all, fill, form, host } = showForm(LimitFieldsComponent, { name, value });
      const [amber, red] = all<HTMLInputElement>('input');
      const isShare = LIMITS[name].unit === 'share';
      expect([amber.value, red.value]).toEqual(isShare ? ['5', '10'] : ['0.05', '0.1']);
      expect(host.textContent).toContain(LIMITS[name].lowerIsWorse ? 'Amber up to' : 'Amber from');
      fill(red, '20');
      expect(form.value()).toEqual({ warning: 0.05, critical: isShare ? 0.2 : 20 });
    });
  }
});

import { DEFAULT_CONFIG } from '../../../app/core/config/app-config';
import { defaultSettings, settingsOf } from '../../../app/core/config/card-settings';
import { CardName, MODULE_NAMES } from '../../../app/core/config/modules';
import { buildQueue } from '../../../app/testing';
import { showForm } from '../../testing/form';
import { CardFormComponent } from './card-form.component';

describe('CardFormComponent', () => {
  const show = (name: CardName) => {
    const shown = showForm(CardFormComponent, { name, draft: DEFAULT_CONFIG });
    return { ...shown, settings: () => settingsOf(shown.form.draft().modules, name) };
  };

  for (const name of MODULE_NAMES) {
    it(`has a form for ${name}`, () => {
      const { all, find, press } = show(name);
      expect(find<HTMLInputElement>('[type="text"]')!.value).toBe(defaultSettings(name).title);
      for (const { textContent } of all('app-toggle-group button')) press(textContent!.trim());
    });
  }

  it('changes the title of this card only', () => {
    const { enter, form } = show('kpi');
    enter('input[type="text"]', 'Today');
    expect(form.draft().modules).toEqual({ kpi: { ...defaultSettings('kpi'), title: 'Today' } });
  });

  it('offers the choices of a module', () => {
    const { labelled, settings, tick } = show('queues');
    expect(labelled('What fits best').checked).toBeTrue();
    tick('Table, worst first');
    expect(settings().choices).toEqual({ view: 'table' });
    expect(show('sla').find('[type="radio"]')).toBeNull();
  });

  it('has only the parts that there is something in', () => {
    const parts = (name: CardName) =>
      show(name)
        .all('app-toggle-group button')
        .map((button) => button.textContent!.trim());
    expect(parts('queues')).toEqual(['General', 'What it shows', 'Limits']);
    expect(parts('sla')).toEqual(['General', 'Limits']);
    expect(parts('agent-of-month')).toEqual([]);
  });

  // Each part gives back its own changes, which have to arrive in the same draft.
  it('puts the changes of all its parts together', () => {
    const { enter, press, set, settings, tick } = show('queues');
    set({ data: { queues: ['Sales', 'VIP'].map((name) => buildQueue({ name })) } });
    tick('VIP');
    press('What it shows');
    enter('[aria-label="Name of AVG Talk Time"]', 'Handle time');
    press('Limits');
    tick('Only on this card');
    expect(settings().only).toEqual(['Sales']);
    expect(settings().labels['talk-time']).toBe('Handle time');
    expect(Object.keys(settings().limits).length).toBe(1);
  });

  it('starts with the first part for another card, and says what is wrong with this one', () => {
    const { find, press, set, text } = show('queues');
    const mistake = { page: 'cards', label: 'Queues: title', text: 'Has to be text' } as const;
    set({ mistakes: [{ ...mistake, path: 'modules.queues.title' }] });
    expect(text()).toContain('Has to be text');
    press('Limits');
    set({ name: 'sla' });
    expect(find('[aria-pressed="true"]')!.textContent!.trim()).toBe('General');
    expect(text()).not.toContain('Has to be text');
  });
});

import { DEFAULT_CONFIG } from '../../core/config/app-config';
import { defaultSettings, settingsOf } from '../../core/config/card-settings';
import { CardName, MODULE_NAMES } from '../../core/config/modules';
import { buildQueue } from '../../testing';
import { showForm } from '../../testing/form';
import { CardFormComponent } from './card-form.component';

describe('CardFormComponent', () => {
  const show = (name: CardName) => {
    const shown = showForm(CardFormComponent, { name, draft: DEFAULT_CONFIG });
    return { ...shown, settings: () => settingsOf(shown.form.draft().modules, name) };
  };

  for (const name of MODULE_NAMES) {
    it(`has a form for ${name}`, () => {
      const onBoard = !['call-totals', 'numbers'].includes(name);
      expect(show(name).find('button')!.ariaLabel).toBe(onBoard ? 'Move up' : null);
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

  // Each part gives back its own changes, which have to arrive in the same draft.
  it('puts the changes of all its parts together', () => {
    const { enter, form, press, set, settings, tick } = show('queues');
    const added = jasmine.createSpy();
    form.added.subscribe(added);
    set({ data: { queues: ['Sales', 'VIP'].map((name) => buildQueue({ name })) } });
    tick('VIP');
    enter('[aria-label="Name of AVG Talk Time"]', 'Handle time');
    tick('Only on this card');
    press('Move down');
    expect(settings().only).toEqual(['Sales']);
    expect(settings().labels['talk-time']).toBe('Handle time');
    expect(Object.keys(settings().limits).length).toBe(1);
    expect(form.draft().board).not.toEqual(DEFAULT_CONFIG.board);
    press('Duplicate');
    expect(added).toHaveBeenCalledOnceWith('queues:2');
  });
});

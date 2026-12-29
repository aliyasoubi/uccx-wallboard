import { DEFAULT_CONFIG } from '../../../app/core/config/app-config';
import { defaultSettings, settingsOf } from '../../../app/core/config/card-settings';
import { showForm } from '../../testing/form';
import { CardPlaceComponent } from './card-place.component';

describe('CardPlaceComponent', () => {
  const show = (name: string, draft: object = {}) => {
    const shown = showForm(CardPlaceComponent, { name, draft: { ...DEFAULT_CONFIG, ...draft } });
    return { ...shown, rows: (column: number) => shown.form.draft().board.columns[column].rows };
  };

  it('moves the card without dragging, and says where it is', () => {
    const { find, press, rows } = show('kpi');
    expect(find('[role="status"]')!.textContent).toContain('Column 1, row 4');
    press('Move right');
    expect(rows(1)[2]).toEqual(['kpi']);
    expect(find('[role="status"]')!.textContent).toContain('Column 2, row 3');
  });

  it('takes the card off the board and puts it back', () => {
    const { press, rows } = show('kpi');
    press('Remove');
    expect(rows(0).length).toBe(3);
    press('Add to the board');
    expect(rows(2)).toEqual([['agent-summary'], ['kpi']]);
  });

  it('puts a card on a board without columns', () => {
    const { form, press } = show('kpi', { board: { columns: [] } });
    press('Add to the board');
    expect(form.draft().board.columns).toEqual([{ width: 1, rows: [['kpi']] }]);
  });

  it('adds another card with the same settings, under this one', () => {
    const modules = { queues: { ...defaultSettings('queues'), title: 'Lines' } };
    const { form, press, rows } = show('queues', { modules });
    const added = jasmine.createSpy();
    form.added.subscribe(added);
    press('Duplicate');
    expect(added).toHaveBeenCalledOnceWith('queues:2');
    expect(rows(1).slice(0, 2)).toEqual([['queues'], ['queues:2']]);
    expect(settingsOf(form.draft().modules, 'queues:2').title).toBe('Lines');
    press('Duplicate');
    expect(added).toHaveBeenCalledWith('queues:3');
  });
});

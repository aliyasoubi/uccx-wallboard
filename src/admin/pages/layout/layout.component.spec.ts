import { DEFAULT_CONFIG } from '../../../app/core/config/app-config';
import { TEMPLATES } from '../../../app/core/config/templates';
import { buildDraft } from '../../testing/companies';
import { showForm } from '../../testing/form';
import { LayoutComponent } from './layout.component';

describe('LayoutComponent', () => {
  const show = () => {
    const company = buildDraft();
    return { ...showForm(LayoutComponent, { company }), company };
  };

  it('starts from a template, and keeps all that is no layout', () => {
    const { company, press } = show();
    company.change({ title: 'Ours' });
    press(TEMPLATES[1].name);
    expect(company.config().board).toEqual(TEMPLATES[1].board);
    expect(company.config().title).toBe('Ours');
    company.undo();
    expect(company.config().board).toEqual(DEFAULT_CONFIG.board);
  });

  it('has the buttons for a card once it is clicked, and the way to its settings', () => {
    const { button, find, press } = show();
    expect(button('Duplicate')).toBeUndefined();
    press('Queues');
    expect(find('.tools h2')!.textContent).toBe('Queues');
    expect(find<HTMLAnchorElement>('.tools a')!.hash).toBe('#/acme/cards/queues');
  });

  it('adds a second card like the clicked one, and goes on with that', () => {
    const { company, find, press } = show();
    press('Queues');
    press('Duplicate');
    expect(find<HTMLAnchorElement>('.tools a')!.hash).toBe('#/acme/cards/queues:2');
    expect(company.config().board.columns[1].rows[1]).toEqual(['queues:2']);
    expect(company.mistakes()).toEqual([]);
  });

  it('has no step for an arrow that has nowhere to go', () => {
    const { company, press } = show();
    press('Calls Summary');
    press('Move up');
    expect(company.canUndo()).toBeFalse();
    press('Move down');
    expect(company.canUndo()).toBeTrue();
  });

  it('says so when no card is left', () => {
    const { company, find, form, set } = show();
    company.change({ board: { columns: [] } });
    set({ company });
    expect(form).toBeDefined();
    expect(find('.tools .problem')!.textContent).not.toBe('');
  });
});

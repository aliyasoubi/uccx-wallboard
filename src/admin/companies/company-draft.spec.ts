import { DEFAULT_CONFIG } from '../../app/core/config/app-config';
import { boardData } from '../../app/testing';
import { buildDraft, buildSaved } from '../testing/companies';
import { CompanyDraft } from './company-draft';

describe('CompanyDraft', () => {
  const backend = 'http://10.0.0.5/api';
  const { thresholds } = DEFAULT_CONFIG;

  it('has the settings of the files, and gives them back the same way', () => {
    const files = { config: { title: 'Acme' }, server: { backend } };
    const company = new CompanyDraft({ name: 'acme', revision: '1', ...files });
    expect(company.config()).toEqual({ ...DEFAULT_CONFIG, title: 'Acme' });
    expect(company.server().backend).toBe(backend);
    expect(company.files().config).toEqual(jasmine.objectContaining({ title: 'Acme' }));
    expect([company.isChanged(), company.isReadable()]).toEqual([false, true]);
  });

  it('is changed until the files have the change, or it is undone', () => {
    const company = buildDraft();
    company.change({ title: 'New' });
    expect(company.isChanged()).toBeTrue();
    company.undo();
    expect(company.isChanged()).toBeFalse();
    company.redo();
    company.markAsSaved(buildSaved({ config: { title: 'New' }, revision: '2' }));
    expect([company.isChanged(), company.revision()]).toEqual([false, '2']);
    // Saved, but no reason to forget how it was before.
    expect(company.canUndo()).toBeTrue();
  });

  it('says on which page a change was made that is undone', () => {
    let here = '#/acme/general';
    const company = new CompanyDraft(buildSaved(), () => here);
    company.change({ title: 'New' });
    here = '#/acme/data';
    company.changeServer({ backend });
    here = '#/acme/release';
    expect([company.undo(), company.undo()]).toEqual(['#/acme/data', '#/acme/general']);
    expect([company.redo(), company.redo()]).toEqual(['#/acme/general', '#/acme/data']);
    expect([company.config().title, company.server().backend]).toEqual(['New', backend]);
  });

  it('makes no step of a change that changes nothing, but one of an empty column', () => {
    const company = buildDraft();
    company.change({ title: DEFAULT_CONFIG.title });
    company.changeServer({ backend: '' });
    expect(company.canUndo()).toBeFalse();
    const columns = [...DEFAULT_CONFIG.board.columns, { width: 1, rows: [] }];
    company.change({ board: { columns } });
    expect([company.canUndo(), company.isChanged()]).toEqual([true, false]);
  });

  it('takes a word that is typed for one step', () => {
    const company = buildDraft({ config: { title: 'A' } });
    for (const title of ['Ac', 'Acm', 'Acme']) company.change({ title });
    company.undo();
    expect([company.config().title, company.canUndo()]).toEqual(['A', false]);
  });

  it('knows the mistakes in the draft, and those that were in the files', () => {
    const company = new CompanyDraft({ name: 'acme', revision: '1', config: { title: 5 } });
    expect(company.mistakesInFiles().length).toBe(1);
    expect(company.mistakes()).toEqual([]);
    company.change({ thresholds: { ...thresholds, slaPercent: { warning: 50, critical: 80 } } });
    company.changeServer({ backend: 'nope' });
    expect(company.mistakes().map(({ page }) => page)).toEqual(['limits', 'data']);
  });

  it('can’t be opened without a config.json', () => {
    const company = new CompanyDraft({ name: 'acme', revision: '1', config: null });
    expect(company.isReadable()).toBeFalse();
  });

  it('lists what is new since the last release', () => {
    expect(buildDraft().notReleased()).toEqual([]);
    const { config, server } = buildSaved();
    const released = { version: '1.0.0', date: '2026-01-01T00:00:00Z', config, server };
    const company = buildDraft({ released });
    expect(company.notReleased()).toEqual([]);
    company.change({ title: 'New' });
    company.changeServer({ backend });
    expect(company.notReleased().map(({ label }) => label)).toEqual([
      'Title',
      'Address of the API',
    ]);
  });

  it('keeps what the API answered, for the names in it', () => {
    const company = buildDraft();
    company.tested.set(boardData);
    expect(company.tested().queues).toBe(boardData.queues);
  });
});

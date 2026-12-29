import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Companies } from '../../companies/companies';
import { CompanyDraft } from '../../companies/company-draft';
import { buildDraft, buildSaved } from '../../testing/companies';
import { showForm } from '../../testing/form';
import { CompaniesComponent } from './companies.component';

describe('CompaniesComponent', () => {
  const add = jasmine.createSpy();
  const show = (...all: CompanyDraft[]) => {
    add.calls.reset();
    add.and.resolveTo();
    TestBed.configureTestingModule({
      providers: [
        { provide: Companies, useValue: { add, all: signal(all), isBusy: signal(false) } },
      ],
    });
    return showForm(CompaniesComponent);
  };

  it('says for each what has to happen next', () => {
    const { config, server } = buildSaved();
    const released = { version: '1.0.0', date: '2026-01-02T12:00:00Z', config, server };
    const [old, changed, wrong] = [
      buildDraft({ released, config: { title: 'New', pollIntervalMs: 5000 } }),
      buildDraft({ released }),
      buildDraft({ released }),
    ];
    changed.change({ title: 'Not saved' });
    wrong.change({ pollIntervalMs: 1 });
    const unreadable = new CompanyDraft({ name: 'broken', revision: '1', config: null });
    const { all, text } = show(
      ...[buildDraft(), buildDraft({ released }), old, changed, wrong, unreadable],
    );
    const states = all('tbody tr').map((row) => row.lastElementChild!.textContent!.trim());
    expect(states).toEqual([
      ...['Not released', 'Released', '2 changes not released', 'Not saved', '1 mistake'],
      'Its config.json can’t be read',
    ]);
    expect(text()).toContain('1.0.0 2 Jan 2026');
    // There is nothing to open in the last one, and it would be written over.
    expect(all('tbody a').length).toBe(5);
  });

  it('says so when there are none', () => {
    expect(show().text()).toContain('There are no companies yet');
  });

  it('adds one, as usual or like another one', () => {
    const beta = buildDraft({ name: 'beta', config: { title: 'Beta' } });
    const { button, enter, press } = show(beta);
    press('New company');
    expect(button('Add')!.disabled).toBeTrue();
    enter('[type="text"]', ' acme ');
    press('Add');
    expect(add).toHaveBeenCalledWith('acme', undefined);
    enter('select', 'beta');
    press('Add');
    expect(add).toHaveBeenCalledWith('acme', beta);
    press('Cancel');
    expect(button('New company')).toBeDefined();
  });

  it('refuses a name that is no folder, or taken', () => {
    const { button, enter, find, press } = show(buildDraft());
    press('New company');
    for (const name of ['a b', '../x', 'ACME']) {
      enter('[type="text"]', name);
      expect(find('.problem')!.textContent).withContext(name).not.toBe('');
      expect(button('Add')!.disabled).toBeTrue();
    }
  });
});

import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Companies } from '../../companies/companies';
import { buildDraft } from '../../testing/companies';
import { showForm } from '../../testing/form';
import { GeneralComponent } from './general.component';

describe('GeneralComponent', () => {
  const remove = jasmine.createSpy();
  const show = () => {
    remove.calls.reset();
    TestBed.configureTestingModule({
      providers: [{ provide: Companies, useValue: { remove, isBusy: signal(false) } }],
    });
    const company = buildDraft();
    return { ...showForm(GeneralComponent, { company }), company };
  };

  it('changes the title, and whether there is a band at the top', () => {
    const { company, enter, tick } = show();
    enter('[type="text"]', 'Ours');
    tick('Show what needs attention at the top of the board');
    expect([company.config().title, company.config().attention]).toEqual(['Ours', false]);
  });

  it('asks before it deletes a company', () => {
    const { button, company, press } = show();
    press('Delete…');
    press('Cancel');
    expect(button('Delete acme')).toBeUndefined();
    press('Delete…');
    expect(remove).not.toHaveBeenCalled();
    press('Delete acme');
    expect(remove).toHaveBeenCalledOnceWith(company);
  });
});

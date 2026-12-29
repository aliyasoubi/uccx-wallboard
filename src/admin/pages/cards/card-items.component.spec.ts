import { defaultSettings } from '../../../app/core/config/card-settings';
import { moduleInfo } from '../../../app/core/config/modules';
import { buildQueue } from '../../../app/testing';
import { showForm } from '../../testing/form';
import { CardItemsComponent } from './card-items.component';

describe('CardItemsComponent', () => {
  const show = (queues: string[], only: string[] = []) => {
    const shown = showForm(CardItemsComponent, {
      each: moduleInfo('queues').each,
      settings: { ...defaultSettings('queues'), only },
      data: { queues: queues.map((name) => buildQueue({ name })) },
    });
    return { ...shown, only: () => shown.form.settings().only };
  };

  it('lets a company choose which ones a card shows', () => {
    const { labelled, only, tick } = show(['Sales', 'VIP', 'Billing']);
    tick('VIP');
    expect(only()).toEqual(['Sales', 'Billing']);
    tick('Sales');
    expect(only()).toEqual(['Billing']);
    // Without any, all of them would show.
    expect(labelled('Billing').disabled).toBeTrue();
  });

  // Taking the only one off gave an empty list, and with that every queue there will be.
  it('keeps the only one there is', () => {
    const { labelled, only, tick } = show(['Sales']);
    expect(labelled('Sales').checked).toBeTrue();
    expect(labelled('Sales').disabled).toBeTrue();
    tick('Sales');
    expect(only()).toEqual([]);
  });

  // A list with all of today's would hide one that is new tomorrow.
  it('has no list when all of them show', () => {
    const { only, text, tick } = show(['Sales', 'VIP']);
    tick('VIP');
    expect(text()).toContain('New ones stay hidden');
    tick('VIP');
    expect(only()).toEqual([]);
    expect(text()).toContain('also new ones');
  });

  it('still lists a chosen one that is not there today', () => {
    const { labelled } = show(['Sales'], ['Night line']);
    expect(labelled('Night line').checked).toBeTrue();
    expect(labelled('Sales').checked).toBeFalse();
  });

  it('takes a name by hand before the API was ever asked', () => {
    const { button, enter, only, press, set } = show([]);
    set({ data: {} });
    expect(button('Show only this one')!.disabled).toBeTrue();
    enter('[type="text"]', ' Night line ');
    press('Show only this one');
    expect(only()).toEqual(['Night line']);
    enter('[type="text"]', 'Night line');
    expect(button('Show this one too')!.disabled).toBeTrue();
    enter('[type="text"]', 'VIP');
    press('Show this one too');
    expect(only()).toEqual(['Night line', 'VIP']);
  });
});

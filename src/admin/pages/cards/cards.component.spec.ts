import { TestBed } from '@angular/core/testing';
import { defaultSettings } from '../../../app/core/config/card-settings';
import { Navigation } from '../../navigation';
import { buildDraft } from '../../testing/companies';
import { showForm } from '../../testing/form';
import { CardsComponent } from './cards.component';

describe('CardsComponent', () => {
  const show = (address: string) => {
    TestBed.inject(Navigation).go(address);
    const modules = { 'queues:vip': { ...defaultSettings('queues'), title: 'VIP' } };
    const board = { columns: [{ width: 1, rows: [['sla' as const], ['queues:vip' as const]] }] };
    const company = buildDraft({ config: { board, modules } });
    return { ...showForm(CardsComponent, { company }), company };
  };
  afterEach(() => (location.hash = ''));

  it('lists the cards on the board first, then all others', () => {
    const { all } = show('#/acme/cards');
    const rows = all('tbody tr').map((row) => [...row.children].map((c) => c.textContent!.trim()));
    expect(rows[0]).toEqual(['SLA', 'SLA', 'Column 1']);
    expect([rows[1][0], rows[1][2]]).toEqual(['VIP', 'Column 1']);
    expect(rows[2][2]).toBe('Not on the board');
    expect(all<HTMLAnchorElement>('tbody a')[1].hash).toBe('#/acme/cards/queues:vip');
  });

  it('opens the one in the address, and changes it', () => {
    const { company, enter, find } = show('#/acme/cards/queues:vip');
    expect([find('h2')!.textContent, find('table')]).toEqual(['VIP', null]);
    enter('[type="text"]', 'Our best');
    expect(company.config().modules['queues:vip']?.title).toBe('Our best');
    expect(find('h2')!.textContent).toBe('Our best');
  });

  it('says so when the card is not on the board', () => {
    expect(show('#/acme/cards/kpi').text()).toContain('Not on the board');
    expect(show('#/acme/cards/sla').text()).not.toContain('Not on the board');
  });
});

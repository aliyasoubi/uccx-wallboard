import { TestBed } from '@angular/core/testing';
import { addressOf, HOME, labelOf, MENU, Navigation, placeAt } from './navigation';

describe('the addresses of the admin', () => {
  afterEach(() => (location.hash = ''));

  it('lead to every page and back', () => {
    for (const { name } of MENU.flatMap(({ pages }) => [...pages])) {
      const place = { company: 'acme', page: name };
      expect(placeAt(addressOf(place))).toEqual(place);
      expect(labelOf(name)).not.toBe('');
    }
    const card = { company: 'acme', page: 'cards', card: 'queues:vip' } as const;
    expect(placeAt(addressOf(card))).toEqual(card);
  });

  it('that are wrong lead to a page as well', () => {
    for (const nothing of ['', '#', HOME]) expect(placeAt(nothing)).toBeUndefined();
    expect(placeAt('#/acme')).toEqual({ company: 'acme', page: 'layout' });
    expect(placeAt('#/acme/nope')).toEqual({ company: 'acme', page: 'layout' });
    expect(placeAt('#/acme/cards/nope')).toEqual({ company: 'acme', page: 'cards' });
  });

  it('change the page, at once or with the buttons of the browser', async () => {
    const navigation = TestBed.inject(Navigation);
    navigation.go('#/acme/data');
    expect(navigation.place()?.page).toBe('data');
    navigation.go('#/acme/limits');
    const isBack = new Promise((done) => addEventListener('popstate', done, { once: true }));
    history.back();
    await isBack;
    await new Promise((done) => setTimeout(done));
    expect(navigation.place()?.page).toBe('data');
  });
});

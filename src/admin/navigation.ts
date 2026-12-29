import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import { CardName, isCardName } from '../app/core/config/modules';

/** The pages of a company, as in the menu. */
export const MENU = [
  {
    label: 'Board',
    pages: [
      { name: 'layout', label: 'Layout', icon: 'ti-layout-dashboard' },
      { name: 'cards', label: 'Cards', icon: 'ti-cards' },
      { name: 'appearance', label: 'Appearance', icon: 'ti-palette' },
    ],
  },
  {
    label: 'Settings',
    pages: [
      { name: 'general', label: 'General', icon: 'ti-settings' },
      { name: 'data', label: 'Data source', icon: 'ti-plug-connected' },
      { name: 'limits', label: 'Limits', icon: 'ti-adjustments-horizontal' },
    ],
  },
  {
    label: 'Publish',
    pages: [
      { name: 'preview', label: 'Preview', icon: 'ti-eye' },
      { name: 'release', label: 'Release', icon: 'ti-package' },
    ],
  },
] as const;

export type PageName = (typeof MENU)[number]['pages'][number]['name'];

const PAGES = MENU.flatMap(({ pages }) => [...pages]);
/** What a page is called. */
export function labelOf(page: PageName): string {
  return PAGES.find(({ name }) => name === page)!.label;
}

export interface Place {
  company: string;
  page: PageName;
  /** On the page with the cards, the one that is open. */
  card?: CardName;
}

/** Of the list of all companies. */
export const HOME = '#/';

/** Such as #/dotone/cards/queues. */
export function addressOf({ company, page, card }: Place): string {
  return `#/${[company, page, card].filter(Boolean).join('/')}`;
}

/** Undefined for the list of all companies. */
export function placeAt(address: string): Place | undefined {
  const [, company, name, card] = address.split('/');
  if (!company) return undefined;
  const page = PAGES.find((known) => known.name === name)?.name ?? 'layout';
  return { company, page, ...(page === 'cards' && isCardName(card) && { card }) };
}

// Which page is open. It is in the address, so that the browser's own buttons work and a page
// can be opened again. Nothing here needs more than this of a router.
@Injectable({ providedIn: 'root' })
export class Navigation {
  private readonly address = signal(location.hash);
  readonly place = computed(() => placeAt(this.address()));

  constructor() {
    const follow = () => this.address.set(location.hash);
    addEventListener('hashchange', follow);
    inject(DestroyRef).onDestroy(() => removeEventListener('hashchange', follow));
  }

  go(address: string): void {
    location.hash = address;
    // The event comes later, and until then the page would show something that is over.
    this.address.set(address);
  }
}

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DEFAULT_BOARD } from '../../../app/core/config/board';
import { AdminApi } from '../../admin-api';
import { CompanyDraft } from '../../companies/company-draft';
import { Navigation } from '../../navigation';
import { buildDraft } from '../../testing/companies';
import { PreviewComponent } from './preview.component';

// The board itself is another page, which only the server of the admin has. Here, a page with
// the same parts stands in for it.
const BOARD = `
  <style>
    body { margin: 0 }
    .column { float: left; width: 600px }
    .row > * { height: 100px; overflow: hidden }
  </style>
  ${DEFAULT_BOARD.columns
    .map(({ rows }) => {
      const cards = rows.flat().map((card) => `<div class="panel"><h2>${card}</h2></div>`);
      return `<div class="column"><div class="row">${cards.join('')}</div></div>`;
    })
    .join('')}`;

describe('PreviewComponent', () => {
  let fixture: ComponentFixture<PreviewComponent>;
  let element: HTMLElement;
  let company: CompanyDraft;
  let preview: jasmine.Spy<AdminApi['preview']>;
  const frame = () => element.querySelector('iframe')!;

  const loaded = () =>
    new Promise((done) => frame().addEventListener('load', done, { once: true }));
  const update = async (change: () => void) => {
    const isLoaded = loaded();
    change();
    fixture.detectChanges();
    await isLoaded;
    frame().contentDocument!.body.innerHTML = BOARD;
  };

  beforeEach(async () => {
    location.hash = '#/acme/preview';
    preview = jasmine.createSpy().and.resolveTo({});
    TestBed.configureTestingModule({
      providers: [{ provide: AdminApi, useValue: { preview } }],
    });
    company = buildDraft();
    fixture = TestBed.createComponent(PreviewComponent);
    element = fixture.nativeElement;
    element.style.cssText = 'width: 60rem; height: 40rem';
    fixture.componentRef.setInput('company', company);
    await update(() => undefined);
    // The room there is arrives just before the next paint.
    await new Promise((done) => requestAnimationFrame(() => setTimeout(done)));
    fixture.detectChanges();
  });
  afterEach(() => (location.hash = ''));

  it('shows the settings as they are here, also before they are saved', async () => {
    expect(preview).toHaveBeenCalledOnceWith('acme', company.files().config);
    expect(frame().contentWindow!.location.href).toContain('/preview/?board=acme');
    await update(() => company.change({ title: 'New' }));
    expect(preview.calls.mostRecent().args[1]).toEqual(jasmine.objectContaining({ title: 'New' }));
  });

  it('can show a large call center', async () => {
    const button = [...element.querySelectorAll('button')].find((found) =>
      found.textContent!.includes('Large call center'),
    )!;
    await update(() => button.click());
    expect(frame().contentWindow!.location.search).toBe('?board=acme&sample=large');
    expect(element.querySelector('a')!.search).toBe('?board=acme&sample=large');
  });

  it('is as large as the screen, and drawn as large as there is room', () => {
    const [large, small] = element.querySelectorAll('button');
    for (const [button, width] of [
      [large, 1920],
      [small, 1366],
    ] as const) {
      button.click();
      fixture.detectChanges();
      expect(frame().clientWidth).toBe(width);
      const drawn = frame().getBoundingClientRect();
      const place = element.querySelector('.place')!.getBoundingClientRect();
      expect(drawn.width).toBeLessThanOrEqual(place.width + 1);
      expect(drawn.height).toBeLessThanOrEqual(place.height + 1);
      expect(drawn.width / width).toBeGreaterThan(0.3);
    }
  });

  it('opens the settings of the card that is clicked, and of nothing beside it', () => {
    const place = () => TestBed.inject(Navigation).place();
    const click = (x: number, y: number) => {
      const { left, top, width } = frame().getBoundingClientRect();
      const scale = width / 1920;
      const [clientX, clientY] = [left + x * scale, top + y * scale];
      const target = document.elementFromPoint(clientX, clientY)!;
      target.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX, clientY }));
    };
    click(1900, 1000);
    expect(place()?.page).toBe('preview');
    click(10, 110);
    expect(place()).toEqual({ company: 'acme', page: 'cards', card: 'top-agents' });
    click(610, 10);
    expect(place()?.card).toBe('queues');
  });

  it('says which cards have more in them than fits', async () => {
    const hint = () => element.querySelector('[role="status"]')!.textContent;
    expect(hint()).toBe('');
    const [panel] = frame().contentDocument!.querySelectorAll('.panel');
    panel.append(Object.assign(document.createElement('p'), { style: 'height: 200px' }));
    await new Promise((done) => setTimeout(done, 1100));
    fixture.detectChanges();
    expect(hint()).toBe('Cut off on this screen: calls-summary');
  });

  it('says so when there is no preview', async () => {
    preview.and.rejectWith(new Error('The admin has stopped'));
    company.change({ title: 'New' });
    fixture.detectChanges();
    await new Promise((done) => setTimeout(done));
    fixture.detectChanges();
    expect(element.querySelector('[role="status"]')!.textContent).toBe('The admin has stopped');
  });

  it('is a picture for the keyboard and for screen readers', () => {
    expect(frame().hasAttribute('inert')).toBeTrue();
  });
});

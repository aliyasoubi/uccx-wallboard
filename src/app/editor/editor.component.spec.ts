import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NEVER, of } from 'rxjs';
import { AppConfig, DEFAULT_CONFIG } from '../core/config/app-config';
import { AppConfigService } from '../core/config/app-config.service';
import { BOARD_NAME } from '../core/config/board-name';
import { settingsOf } from '../core/config/card-settings';
import { DATA_SOURCE } from '../core/data-access/data-source.token';
import { APP_VERSION } from '../core/version';
import { boardData } from '../testing';
import { EditorStore } from './editor-store';
import { EditorComponent } from './editor.component';
import { ReleaseService } from './release/release.service';
import { NO_SERVER } from './release/server';
import { TEMPLATES } from './templates/templates';

describe('EditorComponent', () => {
  let fixture: ComponentFixture<EditorComponent>;
  let editor: EditorComponent;
  let store: EditorStore;
  const config = signal<AppConfig>(DEFAULT_CONFIG);
  const server = { ...NO_SERVER, backend: 'http://10.0.0.5/api' };

  beforeEach(() => {
    config.set(DEFAULT_CONFIG);
    TestBed.configureTestingModule({
      providers: [
        { provide: BOARD_NAME, useValue: 'dotone' },
        {
          provide: ReleaseService,
          useValue: {
            files: signal([]),
            load: async () => undefined,
            serverOf: async () => server,
          },
        },
        {
          provide: AppConfigService,
          useValue: {
            config,
            path: 'assets/boards/dotone/config.json',
            preview: (value: AppConfig) => config.set(value),
          },
        },
        {
          provide: DATA_SOURCE,
          useValue: {
            updates$: of({ data: boardData, fetchedAt: new Date() }),
            connectionState$: NEVER,
          },
        },
      ],
    });
    fixture = TestBed.createComponent(EditorComponent);
    editor = fixture.componentInstance;
    store = fixture.debugElement.injector.get(EditorStore);
    fixture.detectChanges();
  });

  const text = () => fixture.nativeElement.textContent as string;
  const element = <T extends HTMLElement>(selector: string): T =>
    fixture.nativeElement.querySelector(selector);
  const button = (label: string): HTMLButtonElement =>
    [...fixture.nativeElement.querySelectorAll('button')].find(
      (b) => b.textContent.trim() === label,
    );
  const press = (label: string) => {
    button(label).click();
    fixture.detectChanges();
  };
  const change = (changes: Partial<AppConfig>) => {
    store.change(changes);
    fixture.detectChanges();
  };
  /** Types letter by letter, without a pause. */
  const type = (selector: string, value: string) => {
    for (let length = 1; length <= value.length; length++) {
      element<HTMLInputElement>(selector).value = value.slice(0, length);
      element(selector).dispatchEvent(new Event('input', { bubbles: true }));
      fixture.detectChanges();
    }
  };
  /** Says whether the editor took the shortcut, and not the browser. */
  const shortcut = (keys: KeyboardEventInit, target: HTMLElement = fixture.nativeElement) => {
    const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...keys });
    target.dispatchEvent(event);
    fixture.detectChanges();
    return event.defaultPrevented;
  };
  const open = async (content: string) => {
    const files = [new File([content], 'config.json')];
    await editor.openFile({ files, value: 'config.json' } as unknown as HTMLInputElement);
    fixture.detectChanges();
  };
  // Not sent to the window, where Karma would take it for a reload of the tests.
  const asksBeforeLeaving = () => {
    const event = new Event('beforeunload', { cancelable: true });
    editor.warnAboutChanges(event);
    return event.defaultPrevented;
  };

  it('starts from the settings of the board and shows that board', () => {
    expect(JSON.parse(store.file()).title).toBe(DEFAULT_CONFIG.title);
    expect(store.changed()).toBeFalse();
    expect(fixture.nativeElement.querySelectorAll('app-board .panel').length).toBeGreaterThan(5);
  });

  it('shows a change on the board at once', () => {
    const title = fixture.nativeElement.querySelector('[aria-label="Settings"] input');
    title.value = 'Our Wallboard';
    title.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-board h1').textContent).toContain(
      'Our Wallboard',
    );
    expect(store.changed()).toBeTrue();
  });

  it('says which version this is, but not on the board', () => {
    expect(element('header .version').textContent).toBe(`v${APP_VERSION}`);
    expect(element('app-board').textContent).not.toContain(APP_VERSION);
  });

  it('says which file to replace, once there is one to put there', () => {
    spyOn(URL, 'createObjectURL').and.returnValue('blob:test');
    spyOn(HTMLAnchorElement.prototype, 'click');
    const advice = 'in place of assets/boards/dotone/config.json';
    expect(text()).not.toContain(advice);
    press('Download settings');
    expect(text()).toContain(advice);
    change({ title: 'Our Wallboard' });
    expect(text()).not.toContain(advice);
  });

  it('shows one group of settings at a time', () => {
    const shown = () =>
      [...fixture.nativeElement.querySelectorAll('.side:first-child > section')]
        .filter((section) => section.checkVisibility())
        .map((section) => section.ariaLabel);
    expect(shown()).toEqual(['Layout']);
    press('Look');
    expect(shown()).toEqual(['Look']);
    press('Settings');
    expect(shown()).toEqual(['Settings']);
    press('Release');
    expect(shown()).toEqual(['Release']);
  });

  it('goes back to where something was changed with undo', () => {
    press('Settings');
    change({ title: 'Our Wallboard' });
    press('Layout');
    press('Undo');
    expect(button('Settings').getAttribute('aria-pressed')).toBe('true');
  });

  describe('for a release', () => {
    const name = () => element<HTMLInputElement>('app-release-form .name input');
    const backend = () => element<HTMLInputElement>('app-release-form .backend input');
    beforeEach(async () => {
      // Until the company is loaded.
      await new Promise((done) => setTimeout(done));
      fixture.detectChanges();
    });

    it('knows the company of this board and its server', () => {
      expect([name().value, backend().value]).toEqual(['dotone', server.backend]);
      expect(button('Undo').disabled).toBeTrue();
    });

    it('can take back what was typed there', () => {
      type('app-release-form .name input', 'acme');
      expect(name().value).toBe('acme');
      press('Undo');
      expect(name().value).toBe('dotone');
    });

    // The release of one company would show the numbers of another.
    it('forgets the company when a file is opened, and starts over with it', async () => {
      await open('{ "title": "Company A" }');
      expect([name().value, backend().value]).toEqual(['', '']);
      press('Start over');
      expect([name().value, backend().value]).toEqual(['dotone', server.backend]);
    });
  });

  it('shows another theme on the board, and keeps its own', () => {
    change({ brand: { ...DEFAULT_CONFIG.brand, theme: 'light' } });
    expect(element('app-board').dataset['theme']).toBe('light');
    expect(fixture.nativeElement.closest('[data-theme]')).toBeNull();
    expect(JSON.parse(store.file()).brand).toEqual({ theme: 'light' });
  });

  it('shows another color on the board, and refuses one that means something', () => {
    const pick = (color: string) => {
      const input = fixture.nativeElement.querySelector('[type="color"]');
      input.value = color;
      input.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    };
    pick('#a78bfa');
    expect(config().brand.color).toBe('#a78bfa');
    expect(button('Download settings').disabled).toBeFalse();

    pick('#d22630');
    expect(text()).toContain('brand.color #d22630 looks like the green, amber, red or gray');
    expect(config().brand.color).toBe('');
    expect(button('Download settings').disabled).toBeTrue();
  });

  it('keeps the keyboard out of the preview', () => {
    expect(fixture.nativeElement.querySelector('app-board').closest('[inert]')).not.toBeNull();
  });

  it('opens the form of the card that is clicked', () => {
    expect(fixture.nativeElement.querySelector('app-card-form')).toBeNull();
    fixture.nativeElement.querySelector('.module').click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#module').textContent).toBe('Calls Summary');
  });

  it('names a mistake, and gives no file until it is corrected', () => {
    change({
      thresholds: { ...DEFAULT_CONFIG.thresholds, slaPercent: { warning: 50, critical: 80 } },
    });
    expect(text()).toContain('slaPercent has warning and critical the wrong way round');
    expect(button('Download settings').disabled).toBeTrue();
    expect(config().thresholds).toEqual(DEFAULT_CONFIG.thresholds);

    change({ thresholds: DEFAULT_CONFIG.thresholds });
    expect(button('Download settings').disabled).toBeFalse();
  });

  // Without the largest, the field takes a number that the board then refuses.
  it('takes seconds between updates, from the least to the most that a board can do', () => {
    const seconds = element<HTMLInputElement>('[aria-label="Settings"] [type="number"]');
    const enter = (value: string) => {
      seconds.value = value;
      seconds.dispatchEvent(new Event('change', { bubbles: true }));
      fixture.detectChanges();
      return store.problems().length;
    };
    expect(enter('4.0004')).toBe(0);
    expect(store.draft().pollIntervalMs).toBe(4000);
    expect([enter(seconds.min), enter(seconds.max)]).toEqual([0, 0]);
    expect([enter('0.4'), enter(`${Number(seconds.max) + 1}`)]).toEqual([1, 1]);
  });

  it('downloads the file', async () => {
    const create = spyOn(URL, 'createObjectURL').and.returnValue('blob:test');
    const clicked = spyOn(HTMLAnchorElement.prototype, 'click');
    change({ title: 'Our Wallboard' });
    button('Download settings').click();

    expect(clicked).toHaveBeenCalled();
    const blob = create.calls.first().args[0] as Blob;
    expect(JSON.parse(await blob.text()).title).toBe('Our Wallboard');
    expect(store.changed()).toBeFalse();
  });

  it('opens a file, and lists the mistakes in it', async () => {
    await open('{ "title": "Company A", "board": { "columns": [{ "rows": ["sla", "nope"] }] } }');
    expect(store.draft().title).toBe('Company A');
    expect(store.draft().board.columns).toEqual([{ width: 1, rows: [['sla']] }]);
    expect(text()).toContain('unknown module "nope"');
    expect(store.problems()).toEqual([]);
    expect(store.changed()).toBeFalse();
  });

  it('asks before the page is left with changes that are in no file', async () => {
    expect(asksBeforeLeaving()).toBeFalse();
    change({ title: 'Our Wallboard' });
    expect(asksBeforeLeaving()).toBeTrue();
    await open('{ "title": "Company A" }');
    expect(asksBeforeLeaving()).toBeFalse();
    press('Undo');
    expect(asksBeforeLeaving()).toBeTrue();
    press('Undo');
    expect(asksBeforeLeaving()).toBeFalse();
  });

  it('starts from a template, and keeps all that is no layout', () => {
    const kpi = { ...settingsOf({}, 'kpi'), title: 'Speed' };
    change({ title: 'Our Wallboard', modules: { kpi } });
    const [, template] = TEMPLATES;
    element('app-template-picker button:nth-of-type(2)').click();
    fixture.detectChanges();
    expect(store.draft().board).toEqual(template.board);
    expect(store.draft().title).toBe('Our Wallboard');
    expect(store.draft().modules).toEqual({ kpi });

    press('Undo');
    expect(store.draft().board).toEqual(DEFAULT_CONFIG.board);
  });

  it('opens the settings of a card that is clicked in the preview', () => {
    const { left, top } = element('app-board app-agent-state').getBoundingClientRect();
    const point = { clientX: left + 5, clientY: top + 5 };
    element('.frame').dispatchEvent(new MouseEvent('click', { bubbles: true, ...point }));
    fixture.detectChanges();
    expect(element('#module').textContent).toBe('Agent State');
  });

  describe('undo', () => {
    const TITLE = '[aria-label="Settings"] input';
    const title = () => element<HTMLInputElement>(TITLE).value;

    it('goes back and forward again, on the board as well', () => {
      const state = () => {
        const board = element('app-board');
        const hasBand = board.querySelector('app-attention') !== null;
        return [board.querySelector('h1')!.textContent!.trim(), hasBand, title()];
      };
      const usual = DEFAULT_CONFIG.title;
      expect([button('Undo').disabled, button('Redo').disabled]).toEqual([true, true]);
      change({ title: 'New' });
      change({ attention: false });
      expect(state()).toEqual(['New', false, 'New']);
      press('Undo');
      expect(state()).toEqual(['New', true, 'New']);
      press('Undo');
      expect(state()).toEqual([usual, true, usual]);
      expect(button('Undo').disabled).toBeTrue();
      press('Redo');
      press('Redo');
      expect(state()).toEqual(['New', false, 'New']);
      expect(button('Redo').disabled).toBeTrue();
    });

    it('takes a word that was typed for one step', () => {
      type(TITLE, 'Our Wallboard');
      expect(title()).toBe('Our Wallboard');
      press('Undo');
      expect(title()).toBe(DEFAULT_CONFIG.title);
    });

    // Its first letter also makes the settings of that card.
    it('does so for the title of a card, too', () => {
      element('.module').click();
      fixture.detectChanges();
      type('app-card-form input[type="text"]', 'Today');
      expect(element('#module').textContent).toBe('Today');
      press('Undo');
      expect(element('#module').textContent).toBe('Calls Summary');
      expect(store.draft()).toBe(DEFAULT_CONFIG);
    });

    it('leaves a number to the browser until it is finished', () => {
      change({ title: 'New' });
      const seconds = element<HTMLInputElement>('[aria-label="Settings"] [type="number"]');
      const undo = { key: 'z', ctrlKey: true };
      seconds.value = '5';
      seconds.dispatchEvent(new Event('input', { bubbles: true }));
      expect([shortcut(undo, seconds), title(), seconds.value]).toEqual([false, 'New', '5']);

      seconds.dispatchEvent(new Event('change', { bubbles: true }));
      fixture.detectChanges();
      expect(store.draft().pollIntervalMs).toBe(5000);
      expect([shortcut(undo, seconds), title(), seconds.value]).toEqual([true, 'New', '3']);

      // Taken back while typing, so there was no change when the field was left.
      seconds.dispatchEvent(new Event('input', { bubbles: true }));
      seconds.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
      expect(shortcut(undo, seconds)).toBeTrue();
      expect(title()).toBe(DEFAULT_CONFIG.title);
    });

    it('brings back what was there before a file was opened, and before a new start', async () => {
      element('.module').click();
      change({ title: 'Our Wallboard' });
      await open('{ "title": "Company A", "nope": 1 }');
      expect([title(), store.selected()]).toEqual(['Company A', undefined]);
      expect(text()).toContain('Mistakes in the file you opened');
      press('Undo');
      expect([title(), store.selected()]).toEqual(['Our Wallboard', 'calls-summary']);
      expect(text()).not.toContain('Mistakes in the file you opened');

      press('Start over');
      expect([title(), button('Start over').disabled]).toEqual([DEFAULT_CONFIG.title, true]);
      press('Undo');
      expect(title()).toBe('Our Wallboard');
    });

    it('returns to the card where the change was made', () => {
      element('.module').click();
      fixture.detectChanges();
      press('Duplicate');
      expect(store.selected()).toBe('calls-summary:2');
      press('Undo');
      expect(store.selected()).toBe('calls-summary');
      press('Redo');
      expect(store.selected()).toBe('calls-summary:2');
    });

    it('has no step for an arrow that has nowhere to go', () => {
      element('.module').click();
      fixture.detectChanges();
      element('[aria-label="Move up"]').click();
      fixture.detectChanges();
      expect(button('Undo').disabled).toBeTrue();
    });
  });

  it('adds a second card like one on the board, and opens its form', () => {
    const queues = [...fixture.nativeElement.querySelectorAll('.module')].find(
      (module) => module.textContent.trim() === 'Queues',
    );
    queues.click();
    fixture.detectChanges();
    const buttons = [...fixture.nativeElement.querySelectorAll('app-card-form button')];
    buttons.find((button) => button.textContent.includes('Duplicate')).click();
    fixture.detectChanges();
    expect(store.selected()).toBe('queues:2');
    expect(store.draft().board.columns[1].rows[1]).toEqual(['queues:2']);
    expect(store.problems()).toEqual([]);
  });

  it('switches the band at the top on and off', () => {
    const board = () => fixture.nativeElement.querySelector('app-board app-attention');
    expect(board()).not.toBeNull();
    fixture.nativeElement.querySelector('.attention input').click();
    fixture.detectChanges();
    expect(board()).toBeNull();
    expect(JSON.parse(store.file()).attention).toBeFalse();
  });
});

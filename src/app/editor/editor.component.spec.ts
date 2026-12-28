import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NEVER, of } from 'rxjs';
import { AppConfig, DEFAULT_CONFIG } from '../core/config/app-config';
import { AppConfigService } from '../core/config/app-config.service';
import { settingsOf } from '../core/config/card-settings';
import { DATA_SOURCE } from '../core/data-access/data-source.token';
import { boardData } from '../testing';
import { EditorComponent } from './editor.component';
import { TEMPLATES } from './templates/templates';

describe('EditorComponent', () => {
  let fixture: ComponentFixture<EditorComponent>;
  let editor: EditorComponent;
  const config = signal<AppConfig>(DEFAULT_CONFIG);

  beforeEach(() => {
    config.set(DEFAULT_CONFIG);
    TestBed.configureTestingModule({
      providers: [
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
    editor.change(changes);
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
    await editor.open({ files, value: 'config.json' } as unknown as HTMLInputElement);
    fixture.detectChanges();
  };
  // Not sent to the window, where Karma would take it for a reload of the tests.
  const asksBeforeLeaving = () => {
    const event = new Event('beforeunload', { cancelable: true });
    editor.warnAboutChanges(event);
    return event.defaultPrevented;
  };

  it('starts from the settings of the board and shows that board', () => {
    expect(JSON.parse(editor.file()).title).toBe(DEFAULT_CONFIG.title);
    expect(editor.changed()).toBeFalse();
    expect(fixture.nativeElement.querySelectorAll('app-board .panel').length).toBeGreaterThan(5);
  });

  it('shows a change on the board at once', () => {
    const title = fixture.nativeElement.querySelector('[aria-labelledby="general"] input');
    title.value = 'Our Wallboard';
    title.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-board h1').textContent).toContain(
      'Our Wallboard',
    );
    expect(editor.changed()).toBeTrue();
  });

  it('says which file to replace', () => {
    expect(text()).toContain('in place of assets/boards/dotone/config.json');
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
    expect(button('Download config.json').disabled).toBeFalse();

    pick('#d22630');
    expect(text()).toContain('brand.color #d22630 looks like the green, amber, red or gray');
    expect(config().brand.color).toBe('#5b8def');
    expect(button('Download config.json').disabled).toBeTrue();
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
    expect(button('Download config.json').disabled).toBeTrue();
    expect(config().thresholds).toEqual(DEFAULT_CONFIG.thresholds);

    change({ thresholds: DEFAULT_CONFIG.thresholds });
    expect(button('Download config.json').disabled).toBeFalse();
  });

  // Without the largest, the field takes a number that the board then refuses.
  it('takes seconds between updates, from the least to the most that a board can do', () => {
    const seconds = element<HTMLInputElement>('[aria-labelledby="general"] [type="number"]');
    const enter = (value: string) => {
      seconds.value = value;
      seconds.dispatchEvent(new Event('change', { bubbles: true }));
      fixture.detectChanges();
      return editor.problems().length;
    };
    expect(enter('4.0004')).toBe(0);
    expect(editor.draft().pollIntervalMs).toBe(4000);
    expect([enter(seconds.min), enter(seconds.max)]).toEqual([0, 0]);
    expect([enter('0.4'), enter(`${Number(seconds.max) + 1}`)]).toEqual([1, 1]);
  });

  it('downloads the file', async () => {
    const create = spyOn(URL, 'createObjectURL').and.returnValue('blob:test');
    const clicked = spyOn(HTMLAnchorElement.prototype, 'click');
    change({ title: 'Our Wallboard' });
    button('Download config.json').click();

    expect(clicked).toHaveBeenCalled();
    const blob = create.calls.first().args[0] as Blob;
    expect(JSON.parse(await blob.text()).title).toBe('Our Wallboard');
    expect(editor.changed()).toBeFalse();
  });

  it('opens a file, and lists the mistakes in it', async () => {
    await open('{ "title": "Company A", "board": { "columns": [{ "rows": ["sla", "nope"] }] } }');
    expect(editor.draft().title).toBe('Company A');
    expect(editor.draft().board.columns).toEqual([{ width: 1, rows: [['sla']] }]);
    expect(text()).toContain('unknown module "nope"');
    expect(editor.problems()).toEqual([]);
    expect(editor.changed()).toBeFalse();
  });

  it('keeps the draft when the file is no JSON', async () => {
    await open('not json');
    expect(text()).toContain('config.json is not a JSON file');
    expect(editor.draft()).toBe(DEFAULT_CONFIG);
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
    expect(editor.draft().board).toEqual(template.board);
    expect(editor.draft().title).toBe('Our Wallboard');
    expect(editor.draft().modules).toEqual({ kpi });

    press('Undo');
    expect(editor.draft().board).toEqual(DEFAULT_CONFIG.board);
  });

  it('opens the settings of a card that is clicked in the preview', () => {
    const { left, top } = element('app-board app-agent-state').getBoundingClientRect();
    const point = { clientX: left + 5, clientY: top + 5 };
    element('.frame').dispatchEvent(new MouseEvent('click', { bubbles: true, ...point }));
    fixture.detectChanges();
    expect(element('#module').textContent).toBe('Agent State');
  });

  describe('undo', () => {
    const TITLE = '[aria-labelledby="general"] input';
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
      expect(editor.draft()).toBe(DEFAULT_CONFIG);
    });

    it('works with the shortcuts of every system, also with a Persian or German keyboard', () => {
      change({ title: 'New' });
      const undo = [
        { key: 'z', code: 'KeyZ', ctrlKey: true },
        { key: 'z', code: 'KeyZ', metaKey: true },
        { key: 'ظ', code: 'KeyZ', ctrlKey: true },
        { key: 'z', code: 'KeyY', ctrlKey: true },
      ];
      const redo = [
        { key: 'y', code: 'KeyY', ctrlKey: true },
        { key: 'Z', code: 'KeyZ', metaKey: true, shiftKey: true },
        { key: 'غ', code: 'KeyY', ctrlKey: true },
        { key: 'Z', code: 'KeyY', ctrlKey: true, shiftKey: true },
      ];
      for (const [index, keys] of undo.entries()) {
        expect([shortcut(keys), title()]).toEqual([true, DEFAULT_CONFIG.title]);
        expect([shortcut(redo[index]), title()]).toEqual([true, 'New']);
      }
      for (const keys of [{ key: 'z' }, { key: 'a', ctrlKey: true }, { key: 'y', metaKey: true }]) {
        expect([shortcut(keys), title()]).toEqual([false, 'New']);
      }
    });

    it('leaves a number to the browser until it is finished', () => {
      change({ title: 'New' });
      const seconds = element<HTMLInputElement>('[aria-labelledby="general"] [type="number"]');
      const undo = { key: 'z', ctrlKey: true };
      seconds.value = '5';
      seconds.dispatchEvent(new Event('input', { bubbles: true }));
      expect([shortcut(undo, seconds), title(), seconds.value]).toEqual([false, 'New', '5']);

      seconds.dispatchEvent(new Event('change', { bubbles: true }));
      fixture.detectChanges();
      expect(editor.draft().pollIntervalMs).toBe(5000);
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
      expect([title(), editor.selected()]).toEqual(['Company A', undefined]);
      expect(text()).toContain('Mistakes in the file you opened');
      press('Undo');
      expect([title(), editor.selected()]).toEqual(['Our Wallboard', 'calls-summary']);
      expect(text()).not.toContain('Mistakes in the file you opened');

      press('Start over');
      expect([title(), button('Start over').disabled]).toEqual([DEFAULT_CONFIG.title, true]);
      press('Undo');
      expect(title()).toBe('Our Wallboard');
    });

    it('returns to the card where the change was made', () => {
      element('.module').click();
      fixture.detectChanges();
      press('Add another like this');
      expect(editor.selected()).toBe('calls-summary:2');
      press('Undo');
      expect(editor.selected()).toBe('calls-summary');
      press('Redo');
      expect(editor.selected()).toBe('calls-summary:2');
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
    buttons.find((button) => button.textContent.includes('Add another')).click();
    fixture.detectChanges();
    expect(editor.selected()).toBe('queues:2');
    expect(editor.draft().board.columns[1].rows[1]).toEqual(['queues:2']);
    expect(editor.problems()).toEqual([]);
  });

  it('switches the band at the top on and off', () => {
    const board = () => fixture.nativeElement.querySelector('app-board app-attention');
    expect(board()).not.toBeNull();
    fixture.nativeElement.querySelector('.switch input').click();
    fixture.detectChanges();
    expect(board()).toBeNull();
    expect(JSON.parse(editor.file()).attention).toBeFalse();
  });
});

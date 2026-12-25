import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NEVER, of } from 'rxjs';
import { AppConfig, DEFAULT_CONFIG } from '../core/config/app-config';
import { AppConfigService } from '../core/config/app-config.service';
import { DATA_SOURCE } from '../core/data-access/data-source.token';
import { boardData } from '../testing';
import { EditorComponent } from './editor.component';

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
  const downloadButton = (): HTMLButtonElement => fixture.nativeElement.querySelector('.primary');
  const change = (changes: Partial<AppConfig>) => {
    editor.draft.update((draft) => ({ ...draft, ...changes }));
    fixture.detectChanges();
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
    expect(downloadButton().disabled).toBeFalse();

    pick('#d22630');
    expect(text()).toContain('brand.color #d22630 looks like the green, amber, red or gray');
    expect(config().brand.color).toBe('#5b8def');
    expect(downloadButton().disabled).toBeTrue();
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
    expect(downloadButton().disabled).toBeTrue();
    expect(config().thresholds).toEqual(DEFAULT_CONFIG.thresholds);

    change({ thresholds: DEFAULT_CONFIG.thresholds });
    expect(downloadButton().disabled).toBeFalse();
  });

  it('downloads the file', async () => {
    const create = spyOn(URL, 'createObjectURL').and.returnValue('blob:test');
    const clicked = spyOn(HTMLAnchorElement.prototype, 'click');
    change({ title: 'Our Wallboard' });
    downloadButton().click();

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

  it('asks before it throws changes away', async () => {
    const ask = spyOn(window, 'confirm').and.returnValue(false);
    change({ title: 'Our Wallboard' });
    expect(asksBeforeLeaving()).toBeTrue();
    editor.startOver();
    await open('{}');
    expect(editor.draft().title).toBe('Our Wallboard');

    ask.and.returnValue(true);
    editor.startOver();
    expect(editor.draft()).toBe(DEFAULT_CONFIG);
    expect(asksBeforeLeaving()).toBeFalse();
    expect(ask).toHaveBeenCalledTimes(3);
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

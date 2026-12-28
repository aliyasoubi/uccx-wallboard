import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { DEFAULT_CONFIG } from '../core/config/app-config';
import { AppConfigService } from '../core/config/app-config.service';
import { BOARD_NAME } from '../core/config/board-name';
import { EditorStore } from './editor-store';
import { ReleaseService } from './release/release.service';
import { NO_SERVER } from './release/server';

describe('EditorStore', () => {
  const server = { ...NO_SERVER, backend: 'http://10.0.0.5/api' };
  const files = signal<string[]>([]);
  const serverOf = jasmine.createSpy();

  const create = (board = 'dotone') => {
    TestBed.configureTestingModule({
      providers: [
        EditorStore,
        { provide: BOARD_NAME, useValue: board },
        { provide: AppConfigService, useValue: { config: signal(DEFAULT_CONFIG) } },
        { provide: ReleaseService, useValue: { files, load: async () => undefined, serverOf } },
      ],
    });
    return TestBed.inject(EditorStore);
  };
  const file = (content: string) => new File([content], 'config.json');

  beforeEach(() => {
    files.set([]);
    serverOf.calls.reset();
    serverOf.and.resolveTo(server);
  });

  it('opens a file, and lists the mistakes in it', async () => {
    const store = create();
    store.select('sla');
    await store.open(
      file('{ "title": "Company A", "board": { "columns": [{ "rows": ["nope"] }] } }'),
    );
    expect(store.draft().title).toBe('Company A');
    expect(store.problemsInFile().join()).toContain('unknown module "nope"');
    // The draft no longer has them, so it can be downloaded.
    expect(store.problems()).toEqual([]);
    expect([store.selected(), store.changed()]).toEqual([undefined, false]);
  });

  it('keeps the draft when the file is no JSON', async () => {
    const store = create();
    await store.open(file('not json'));
    expect(store.problemsInFile().join()).toContain('config.json is not a JSON file');
    expect(store.draft()).toBe(DEFAULT_CONFIG);
    expect(store.history.canUndo()).toBeFalse();
  });

  it('has changes only while no file has them', () => {
    const store = create();
    store.change({ title: 'New' });
    expect(store.changed()).toBeTrue();
    store.markAsSaved();
    expect(store.changed()).toBeFalse();
    store.history.undo();
    expect(store.changed()).toBeFalse();
    expect(store.isOriginal()).toBeTrue();
  });

  it('makes no step of a change that changes nothing, or of a look at another tab', () => {
    const store = create();
    store.change({ title: DEFAULT_CONFIG.title });
    store.show('Settings');
    store.select('kpi');
    expect(store.history.canUndo()).toBeFalse();
    expect([store.tab(), store.selected()]).toEqual(['Settings', 'kpi']);
  });

  it('knows the server of the company, and starts over with it', async () => {
    const store = create();
    await store.loadCompany();
    expect(store.company()).toEqual({ name: 'dotone', server });
    expect(store.history.canUndo()).toBeFalse();

    // The release of one company would show the numbers of another.
    await store.open(file('{}'));
    expect(store.company()).toEqual({ name: '', server: NO_SERVER });
    store.startOver();
    expect(store.company()).toEqual({ name: 'dotone', server });
  });

  it('keeps what was typed before the company was there', async () => {
    const store = create();
    const loaded = store.loadCompany();
    store.changeCompany({ name: 'acme', server: NO_SERVER });
    await loaded;
    expect(store.company().name).toBe('acme');
    store.startOver();
    expect(store.company()).toEqual({ name: 'dotone', server });
  });

  it('does not ask a finished website for the server, nor for a board without a name', async () => {
    files.set(['index.html']);
    await create().loadCompany();
    TestBed.resetTestingModule();
    files.set([]);
    const store = create('');
    await store.loadCompany();
    expect(serverOf).not.toHaveBeenCalled();
    expect(store.company()).toEqual({ name: '', server: NO_SERVER });
  });
});

import { changedText, History, TYPING_PAUSE_MS } from './history';

describe('History', () => {
  let history: History<string>;

  beforeEach(() => {
    jasmine.clock().install().mockDate();
    history = new History('a');
  });

  afterEach(() => jasmine.clock().uninstall());

  /** Goes back as far as possible. */
  const undoAll = () => {
    const seen = [history.now()];
    while (history.canUndo()) {
      history.undo();
      seen.push(history.now());
    }
    return seen;
  };

  it('goes back step by step, and forward again', () => {
    history.add('b');
    history.add('c');
    expect(undoAll()).toEqual(['c', 'b', 'a']);
    history.redo();
    expect(history.now()).toBe('b');
    history.redo();
    expect([history.now(), history.canRedo()]).toEqual(['c', false]);
  });

  it('stops at both ends', () => {
    expect([history.canUndo(), history.canRedo()]).toEqual([false, false]);
    history.undo();
    history.redo();
    expect(history.now()).toBe('a');
  });

  it('forgets what was undone as soon as something else is done', () => {
    history.add('b');
    history.undo();
    history.add('c');
    expect(history.canRedo()).toBeFalse();
    expect(undoAll()).toEqual(['c', 'a']);
  });

  it('can change a state without a step, and still go forward from there', () => {
    history.add('b');
    history.undo();
    history.replace('A');
    expect([history.now(), history.canUndo()]).toEqual(['A', false]);
    history.redo();
    expect(history.now()).toBe('b');
  });

  it('takes letters typed in one place for one step', () => {
    for (const text of ['aO', 'aOu', 'aOur']) history.add(text, 'title');
    expect(undoAll()).toEqual(['aOur', 'a']);
  });

  it('starts another step after a pause, in another place, and after an undo', () => {
    history.add('b', 'title');
    jasmine.clock().tick(TYPING_PAUSE_MS);
    history.add('c', 'title');
    history.add('d', 'apiBaseUrl');
    history.add('e');
    history.add('f');
    expect(undoAll()).toEqual(['f', 'e', 'd', 'c', 'b', 'a']);

    history.redo();
    history.add('g', 'title');
    history.undo();
    history.add('h', 'title');
    expect(undoAll()).toEqual(['h', 'b', 'a']);
  });
});

describe('changedText', () => {
  it('finds the one text that is different', () => {
    expect(changedText({ title: 'A', attention: false }, { title: 'AB', attention: false })).toBe(
      'title',
    );
    const kpi = (title: string) => ({ modules: { kpi: { title, fields: ['awd'] } } });
    expect(changedText(kpi('T'), kpi('To'))).toBe('modules.kpi.title');
  });

  // The first letter of a title makes the block that the next letters change.
  it('finds it as well when all around it is new or gone', () => {
    const file = { title: 'A', modules: undefined };
    const named = { title: 'A', modules: { kpi: { title: 'T' } } };
    expect(changedText(file, named)).toBe('modules.kpi.title');
    expect(changedText(named, file)).toBe('modules.kpi.title');
  });

  it('finds nothing when more is different, or something that is not a text', () => {
    expect(changedText({ a: 'x', b: 'x' }, { a: 'y', b: 'y' })).toBeUndefined();
    expect(changedText({ a: 'x' }, { a: 'x' })).toBeUndefined();
    expect(changedText({ width: 1 }, { width: 2 })).toBeUndefined();
    expect(changedText({ fields: ['a', 'b'] }, { fields: ['a'] })).toBeUndefined();
  });
});

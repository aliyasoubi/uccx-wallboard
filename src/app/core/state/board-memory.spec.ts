import { TestBed } from '@angular/core/testing';
import { BOARD_NAME } from '../config/board-name';
import { DATA_SOURCE } from '../data-access/data-source.token';
import { BOARD_MEMORY, recall, remember } from './board-memory';

describe('BOARD_MEMORY', () => {
  const keyFor = (boardName: string, { isSample = false, source = '' } = {}) => {
    TestBed.resetTestingModule().configureTestingModule({
      providers: [
        { provide: BOARD_NAME, useValue: boardName },
        { provide: DATA_SOURCE, useValue: { isSample, source: () => source } },
      ],
    });
    return TestBed.inject(BOARD_MEMORY)('trends');
  };

  it('has a key of its own for each board, because they all share one storage', () => {
    expect(keyFor('')).toBe('trends:@');
    expect(keyFor('dotone')).toBe('trends:dotone@');
  });

  // The best agent of one team would otherwise still be there after the board got the
  // numbers of another.
  it('has a key of its own for each source of data', () => {
    expect(keyFor('dotone', { source: '/a' })).toBe('trends:dotone@/a');
    expect(keyFor('dotone', { source: '/b' })).toBe('trends:dotone@/b');
  });

  // The best agent of a sample once showed up on a real board.
  it('has no key for sample numbers', () => {
    expect(keyFor('dotone', { isSample: true })).toBeUndefined();
  });
});

describe('remember and recall', () => {
  const key = 'board-memory-spec';
  afterEach(() => localStorage.removeItem(key));

  it('gives back what was saved', () => {
    remember(key, { best: ['Ana', 3] });
    expect(recall(key)).toEqual({ best: ['Ana', 3] });
  });

  it('keeps nothing without a key', () => {
    const save = spyOn(Storage.prototype, 'setItem');
    remember(undefined, 5);
    expect(save).not.toHaveBeenCalled();
    expect(recall(undefined)).toBeUndefined();
  });

  it('has nothing when there is nothing, or nothing that can be read', () => {
    expect(recall(key)).toBeUndefined();
    localStorage.setItem(key, '{ "best": ');
    expect(recall(key)).toBeUndefined();
  });

  it('goes on without storage, such as in a private window', () => {
    spyOn(Storage.prototype, 'setItem').and.throwError('full');
    spyOn(Storage.prototype, 'getItem').and.throwError('blocked');
    expect(() => remember(key, 5)).not.toThrow();
    expect(recall(key)).toBeUndefined();
  });
});

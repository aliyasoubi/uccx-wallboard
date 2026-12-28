import { boardNameIn, isBoardName } from './board-name';

describe('boardNameIn', () => {
  it('reads the name from the address', () => {
    expect(boardNameIn('?board=dotone')).toBe('dotone');
    expect(boardNameIn('?x=1&board=night-shift_2')).toBe('night-shift_2');
  });

  it('is empty without a name', () => {
    for (const query of ['', '?', '?board=', '?other=dotone']) {
      expect(boardNameIn(query)).withContext(query).toBe('');
    }
  });

  // It once left out what doesn't fit, so ?board=dot.one opened the board of dotone.
  it('does not make a name fit', () => {
    expect(boardNameIn('?board=dot.one')).toBe('dot.one');
    expect(boardNameIn('?board=..%2Fdotone')).toBe('../dotone');
  });
});

describe('isBoardName', () => {
  it('takes letters, digits, - and _', () => {
    for (const name of ['dotone', 'night-shift_2', 'A']) {
      expect(isBoardName(name)).withContext(name).toBeTrue();
    }
  });

  it('takes nothing that could leave the folder with the boards', () => {
    const names = ['', ' ', '...', '../../secret', 'dot.one', 'dot one', 'https://example.com/x'];
    for (const name of names) expect(isBoardName(name)).withContext(name).toBeFalse();
  });
});

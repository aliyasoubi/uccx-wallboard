import { boardNameIn } from './board-name';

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

  it('cannot leave the folder with the boards', () => {
    expect(boardNameIn('?board=../../secret')).toBe('secret');
    expect(boardNameIn('?board=..%2F..%2Fsecret')).toBe('secret');
    expect(boardNameIn('?board=https://example.com/x')).toBe('httpsexamplecomx');
  });
});

import { ANIMALS, COATS, lookOf } from './animals';

describe('lookOf', () => {
  const ids = (count: number) => Array.from({ length: count }, (_, i) => `A${1001 + i}`);
  const nameOf = (id: string) => {
    const { animal, coat } = lookOf(id);
    return `${ANIMALS.indexOf(animal)} ${coat}`;
  };

  // "I'm the fox" has to be true on every screen, and tomorrow. If this fails, everybody
  // gets another animal with the next release.
  it('gives a person always the same picture', () => {
    expect(ids(5).map(nameOf)).toEqual(['3 light', '1 middle', '4 middle', '11 light', '5 dark']);
  });

  it('gives a team different pictures, also when their ids are almost the same', () => {
    expect(new Set(ids(9).map(nameOf)).size).toBe(9);
    expect(new Set(ids(30).map(nameOf)).size).toBeGreaterThan(20);
  });

  it('uses every animal and every coat about equally often', () => {
    const looks = ids(3600).map(nameOf);
    const counts = [...new Set(looks)].map((look) => looks.filter((l) => l === look).length);
    expect(counts.length).toBe(ANIMALS.length * COATS.length);
    expect(Math.min(...counts)).toBeGreaterThan(60);
    expect(Math.max(...counts)).toBeLessThan(150);
  });

  it('has a picture for a person without an id', () => {
    expect(lookOf('').animal).toBeDefined();
  });
});

describe('ANIMALS', () => {
  it('has only well-formed drawings that stay inside their frame', () => {
    const paths = ANIMALS.flatMap(({ planes, headset }) => [
      ...planes.map((plane) => plane.d),
      ...Object.values(headset),
    ]);
    for (const path of paths) {
      expect(path).toMatch(/^M[\d\sMLHVChvZ.,-]+$/);
      expect(path).not.toContain('NaN');
      const absolute = path.replace(/[hv][\d.-]+/g, '');
      const numbers = absolute.match(/-?\d+(\.\d+)?/g)!.map(Number);
      expect(Math.min(...numbers))
        .withContext(path)
        .toBeGreaterThanOrEqual(0);
      expect(Math.max(...numbers))
        .withContext(path)
        .toBeLessThanOrEqual(64);
    }
  });
});

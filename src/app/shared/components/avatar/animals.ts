// The pictures of people: animals folded from flat planes, like paper. Nobody is given a
// gender or a skin color by a computer, and nobody grins: they are signs to find someone
// by, not cartoons.
//
// An animal has no color of its own. Its planes only say how light they are, and the
// stylesheet makes the shades from the color of the person's state. So the animal says
// who it is, and the color what they are doing.

/** A plane, or a line, of a drawing that is 64 wide and 64 high. */
export interface Plane {
  d: string;
  /** 1 to 4 from light to dark, or a name: see avatar.component.scss. */
  shade: string;
}

export interface Animal {
  planes: readonly Plane[];
  headset: { band: string; cups: string; microphone: string; tip: string };
}

/** Where a headset sits: how far its cups are from the middle, how high, and its top. */
type Head = readonly [side: number, height: number, top: number];

/** The corners on one side, as "distance from the middle,height", and the shades of the
 * left side, where the light comes from, and of the right side. */
type Fold = readonly [corners: string, left: string, right: string];

const DARK = ['ink', 'ink'] as const;
const PALE = ['pale', 'pale-2'] as const;

interface Drawing {
  head: Head;
  folds: readonly Fold[];
  lines?: string;
}

const DRAWINGS: Record<string, Drawing> = {
  fox: {
    head: [21, 29, 13],
    folds: [
      ['4,22 19,7 23,29', '3', '4'],
      ['11,21 17.5,13.5 19.5,25.5', ...DARK],
      ['0,19 4,22 13,33 0,43', '2', '3'],
      ['4,22 23,29 13,33', '3', '4'],
      ['23,29 13,33 0,43 0,57 8,49', ...PALE],
      ['0,50.5 4,50 0,57', ...DARK],
      ['7.5,33.5 13.5,31.5 11,36', ...DARK],
    ],
  },
  bear: {
    head: [21, 29, 13],
    folds: [
      ['11,17 15,9.5 22,10.5 24,17.5 20,24', '3', '4'],
      ['15.5,17 17,13 20.5,13.5 21,17.5 19,20', ...DARK],
      ['0,14 11,15 20,24 13,32 0,28', '2', '3'],
      ['20,24 23,36 17,47 10,38 13,32', '3', '4'],
      ['17,47 8,55 0,56 0,50 10,38', '4', '4'],
      ['0,28 13,32 10,38 0,36', '3', '4'],
      ['0,36 7,37.5 9.5,45 5,51 0,52', '1', '2'],
      ['0,38 4.5,38.5 2,43 0,44', ...DARK],
      ['9,30 12.5,31 10.5,34', ...DARK],
    ],
  },
  deer: {
    head: [13, 30, 17],
    lines:
      'M26 21C22 17 19 13 19 5M21.5 14C17 13.5 14 11 12.5 7' +
      'M38 21C42 17 45 13 45 5M42.5 14C47 13.5 50 11 51.5 7',
    folds: [
      ['7,24 23,21 18,30 9,31', '3', '4'],
      ['11,26 19.5,23.5 16,28', ...DARK],
      ['0,20 7,21 11,30 0,36', '2', '3'],
      ['11,30 8,45 0,50 0,36', '3', '4'],
      ['8,45 5.5,56 0,58 0,50', '1', '2'],
      ['0,52 3.7,52 1.5,56 0,56.5', ...DARK],
      ['6,34 10,32 9,37', ...DARK],
    ],
  },
  falcon: {
    head: [23, 32, 8],
    folds: [
      ['0,6 11,9 20,19 14,24 0,17', '3', '4'],
      ['20,19 24,33 20,47 13,40 14,24', '2', '3'],
      ['20,47 11,58 0,61 0,50 13,40', '3', '4'],
      ['0,17 14,24 13,40 0,50', '1', '2'],
      ['3,25 17,23 14.5,31 11,43 9,33.5 5,31', ...DARK],
      ['8.5,27 13,26.3 11.5,30.3 9.3,30.6', ...PALE],
      ['0,28 5,32 4.5,41 0,50', '3', '4'],
      ['0,43 3.6,43 0,50', ...DARK],
    ],
  },
  lion: {
    head: [23, 32, 10],
    folds: [
      ['0,3 8,7 16,6 19,13 27,17 25,25 30,33 25,40 26,49 17,51 13,59 0,62', '4', '4'],
      ['0,9 10,11 19,18 22,30 19,42 10,53 0,56', '3', '3'],
      ['15,20 19,15 21,20 18,25', '2', '2'],
      ['0,16 11,19 14,29 5,31 0,26', '1', '2'],
      ['14,29 15,38 9,41 5,31', '2', '3'],
      ['0,26 5,31 6,40 0,42', '1', '2'],
      ['6,40 9,41 15,38 11,48 0,53 0,42', ...PALE],
      ['0,39 6,39 2.5,44 0,45', ...DARK],
      ['6,30.5 12.5,28.5 11,33.5 8,33.5', ...DARK],
    ],
  },
  wolf: {
    head: [22, 32, 14],
    folds: [
      ['5,20 15,5 21,25', '3', '4'],
      ['10,19 14.5,11.5 17.5,22', ...DARK],
      ['0,15 5,20 9,31 0,37', '2', '3'],
      ['5,20 21,25 26,38 15,36 9,31', '3', '4'],
      ['26,38 17,48 10,46 15,36', '1', '2'],
      ['9,31 15,36 10,46 5,55 0,58 0,37', ...PALE],
      ['0,37 5,41 4,50 0,51', '2', '3'],
      ['0,50 4.5,49.5 2,55 0,56', ...DARK],
      ['7,32.5 13,33.5 9.5,36', ...DARK],
    ],
  },
  ram: {
    head: [13, 28, 12],
    folds: [
      ['6,14 18,9 27,17 28,32 21,43 14,40 20,33 20,24 14,20 8,24', '1', '2'],
      ['18,9 27,17 20,24 14,20', '2', '3'],
      ['28,32 21,43 14,40 20,33', '2', '3'],
      ['0,13 7,15 11,27 0,32', '3', '4'],
      ['11,27 8,45 0,46 0,32', '4', '4'],
      ['8,45 6,55 0,59 0,46', '2', '3'],
      ['0,50 3.5,50 1.5,54 0,54.5', ...DARK],
      ['5.5,30 9.5,28.5 8.5,33', ...DARK],
    ],
  },
  lynx: {
    head: [22, 33, 15],
    folds: [
      ['6,20 21,4 22,26', '2', '3'],
      ['12,20 19,11 19.5,24', ...DARK],
      ['0,17 6,20 12,30 0,35', '2', '3'],
      ['6,20 22,26 24,38 12,30', '3', '4'],
      ['24,38 27,50 14,49 12,39 12,30', '1', '2'],
      ['0,35 12,30 12,39 5,42 0,41', '3', '4'],
      ['0,41 5,42 12,39 14,49 6,55 0,56', ...PALE],
      ['0,41 4,41.5 0,46', ...DARK],
      ['5.5,33 12,30.5 11.5,34.5 8,36', ...PALE],
      ['8,33 10,32 9.5,35', ...DARK],
    ],
  },
  tiger: {
    head: [22, 31, 11],
    folds: [
      ['11,16 16,9 22,12 23,20 18,24', '3', '4'],
      ['15,17 17,12.5 20,14 20.5,19 18,21', ...DARK],
      ['0,12 11,14 20,23 13,30 0,27', '2', '3'],
      ['20,23 24,36 19,47 11,39 13,30', '3', '4'],
      ['19,47 9,55 0,57 0,48 11,39', '4', '4'],
      ['0,27 13,30 11,39 0,38', '1', '2'],
      ['0,38 11,39 13,45 7,51 0,53', ...PALE],
      ['0,14 2.2,14 0,22', ...DARK],
      ['4.5,14 8,14.6 4.5,21', ...DARK],
      ['23,31 23.8,35 15.5,34.5', ...DARK],
      ['22.6,39 21,42.5 14.5,39.5', ...DARK],
      ['0,38.5 5,38.5 1.8,43 0,43.5', ...DARK],
      ['6,31 12.5,30 10.5,34.5', ...DARK],
    ],
  },
  horse: {
    head: [18, 31, 12],
    folds: [
      ['6.5,18 14.5,4 18.5,19', '3', '4'],
      ['10.5,16.5 14.5,9.5 16,17', ...DARK],
      ['0,13 8,16 18.5,19 17,31 0,34', '2', '3'],
      ['18.5,19 21,30 14.5,46 12,40 17,31', '4', '4'],
      ['0,34 17,31 12,40 12,46 0,48', '3', '4'],
      ['0,48 12,46 14.5,46 13,55 6.5,60 0,61', '2', '3'],
      ['0,6 5.5,11 6.5,19 3.5,31 0,37', '4', '4'],
      ['0,38 4,37 4,49 0,52', '1', '2'],
      ['6,53 10,51 9,55', ...DARK],
      ['11,28.5 17,26.5 16,31', ...DARK],
    ],
  },
  elephant: {
    head: [16, 30, 10],
    folds: [
      ['10,16 22,11 30,20 29,36 20,45 13,36', '3', '4'],
      ['14,20 22,16 26,22 25,33 19,39 14,33', '4', '4'],
      ['0,11 10,14 14,25 0,27', '1', '2'],
      ['14,25 13,38 7,45 6,34 0,27', '2', '3'],
      ['0,27 6,34 6.5,46 0,46', '2', '3'],
      ['0,46 6.5,46 5,54 0,54', '3', '4'],
      ['0,54 5,54 4.5,61 0,61.5', '4', '4'],
      ['7,43 11.5,39.5 13.5,50 11.5,51.5', ...PALE],
      ['7,29 11,28 10,32', ...DARK],
    ],
  },
  hare: {
    head: [17, 36, 20],
    folds: [
      ['2,24 6,3 12,2 14,12 11,27', '2', '3'],
      ['6,22 8,8 10.5,7.5 11,14 9,24', ...DARK],
      ['0,21 8,23 14,33 0,36', '1', '2'],
      ['8,23 14,26 19,38 14,33', '2', '3'],
      ['19,38 16,50 9,46 14,33', '3', '4'],
      ['14,33 9,46 0,44 0,36', '2', '3'],
      ['0,44 9,46 16,50 8,57 0,59', ...PALE],
      ['0,43.5 3.6,43.5 0,47.5', ...DARK],
      ['8,33.5 12.8,34 10.5,38', ...DARK],
    ],
  },
};

const MIDDLE = 32;

function planesOf([corners, left, right]: Fold): Plane[] {
  const points = corners.split(' ').map((corner) => corner.split(',').map(Number));
  const side = (sign: 1 | -1, shade: string): Plane => ({
    d: `M${points.map(([x, y]) => `${MIDDLE + sign * x} ${y}`).join('L')}Z`,
    shade,
  });
  return [side(-1, left), side(1, right)];
}

function headsetFor([side, height, top]: Head): Animal['headset'] {
  const left = MIDDLE - side;
  const right = MIDDLE + side;
  const above = top - (height - top) * 0.12;
  const mouth = MIDDLE - 7;
  return {
    band: `M${left} ${height - 3}C${left} ${above} ${right} ${above} ${right} ${height - 3}`,
    cups: `M${left} ${height - 1.5}v6M${right} ${height - 1.5}v6`,
    microphone:
      `M${left} ${height + 7}` +
      `C${left} ${height + 19} ${MIDDLE - side * 0.7} ${height + 22} ${mouth} ${height + 21}`,
    tip: `M${mouth} ${height + 21}h0.01`,
  };
}

export const ANIMALS: readonly Animal[] = Object.values(DRAWINGS).map(({ head, folds, lines }) => ({
  planes: [...(lines ? [{ d: lines, shade: 'line' }] : []), ...folds.flatMap(planesOf)],
  headset: headsetFor(head),
}));

/** How light an animal is, like an arctic fox and a red one. With only the animals, two
 * out of nine people would often have the same picture. */
export const COATS = ['light', 'middle', 'dark'] as const;

/** Always the same for the same person, on every screen and every day. */
export function lookOf(personId: string): { animal: Animal; coat: (typeof COATS)[number] } {
  const number = hash(personId);
  return {
    animal: ANIMALS[number % ANIMALS.length],
    coat: COATS[Math.floor(number / ANIMALS.length) % COATS.length],
  };
}

// FNV-1a, and mixed once more, so that ids which differ only at the end ("A1001" and
// "A1002") get different pictures.
function hash(text: string): number {
  let value = 2166136261;
  for (const character of text) value = Math.imul(value ^ character.codePointAt(0)!, 16777619);
  value = Math.imul(value ^ (value >>> 15), 2246822507);
  value = Math.imul(value ^ (value >>> 13), 3266489909);
  return (value ^ (value >>> 16)) >>> 0;
}

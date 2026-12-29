import { AllCardSettings } from '../../app/core/config/card-settings';
import { Subject, subjectOf } from './subject';

/** Something that has to be corrected before the settings can be saved. */
export interface Mistake extends Subject {
  /** Where it is in the files, such as thresholds.slaPercent. */
  path: string;
  /** Without its place, for beside the field: "Has to be text". */
  text: string;
}

// The parsers write for whoever reads a file. Beside a field, the path and what a board would
// do instead are only in the way.
export function mistakeFrom(problem: string, modules: AllCardSettings): Mistake {
  const path = problem.split(' ', 1)[0];
  const subject = subjectOf(path, modules);
  const isWithPath = /^[a-z][\w.:-]*$/.test(path);
  const said = isWithPath ? problem.slice(path.length + 1) : problem;
  const text = said.replace(/, so (?:[^.]|\.(?! ))*/, '');
  return { ...subject, path, text: inWords(text, path) };
}

/** The first mistake at this place in the files or below it, or nothing. */
export function mistakeAt(mistakes: readonly Mistake[], path: string): string {
  const isThere = (mistake: Mistake) =>
    mistake.path === path || mistake.path.startsWith(`${path}.`);
  return mistakes.find(isThere)?.text ?? '';
}

function inWords(text: string, path: string): string {
  // The pages show seconds.
  const scale = path.endsWith('Ms') ? 1000 : 1;
  const said = text
    .replace(
      'has warning and critical the wrong way round',
      'has amber and red the wrong way round',
    )
    .replace('no modules to show', 'no cards')
    // An empty field.
    .replace(/ of null (?=is not possible)/, ' ')
    .replace(
      /a whole number from (\d+) to (\d+)/,
      (_, min, max) => `from ${min / scale} to ${Math.floor(max / scale)}`,
    );
  return said.charAt(0).toUpperCase() + said.slice(1);
}

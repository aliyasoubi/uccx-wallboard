import { Directive, input } from '@angular/core';

/** What can be done with the keyboard on every page. */
export interface Shortcuts {
  undo(): void;
  redo(): void;
  save(): void;
}

// Undo, redo and save with the keyboard, as everywhere else. Put it around all fields, because
// it has to know whether someone is typing in one of them.
@Directive({
  selector: '[appShortcuts]',
  host: {
    '(window:keydown)': 'use($event)',
    '(input)': 'unfinished = $event.target',
    '(change)': 'unfinished = null',
    '(focusout)': 'unfinished = null',
  },
})
export class ShortcutsDirective {
  readonly appShortcuts = input.required<Shortcuts>();

  /** The field that someone is typing in. */
  protected unfinished: EventTarget | null = null;

  protected use(event: KeyboardEvent): void {
    if (event.altKey || !(event.ctrlKey || event.metaKey)) return;
    const action = actionOf(event);
    if (!action) return;

    // A number only counts when it is finished. Until then the browser undoes the typing, and
    // to save it means to finish it.
    const field = event.target as HTMLInputElement;
    if (field === this.unfinished && field.type === 'number') {
      if (action !== 'save') return;
      field.blur();
    }
    event.preventDefault();
    this.appShortcuts()[action]();
  }
}

function actionOf(event: KeyboardEvent): keyof Shortcuts | undefined {
  const letter = letterOf(event);
  if (letter === 's' && !event.shiftKey) return 'save';
  if (letter === 'z') return event.shiftKey ? 'redo' : 'undo';
  return letter === 'y' && event.ctrlKey ? 'redo' : undefined;
}

// With a keyboard set to Persian, for example, `key` is no Latin letter. Then the place of
// the key says which one it is. Not always: on a German one, Y and Z have changed places.
function letterOf({ key, code }: KeyboardEvent): string {
  return (/^[a-z]$/i.test(key) ? key : code.replace('Key', '')).toLowerCase();
}

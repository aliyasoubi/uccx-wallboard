import { Directive, input } from '@angular/core';

// Undo and redo with the keyboard, as everywhere else. Put it around all fields, because it
// has to know whether someone is typing in one of them.
@Directive({
  selector: '[appUndoShortcuts]',
  host: {
    '(window:keydown)': 'use($event)',
    '(input)': 'unfinished = $event.target',
    '(change)': 'unfinished = null',
    '(focusout)': 'unfinished = null',
  },
})
export class UndoShortcutsDirective {
  readonly history = input.required<{ undo(): void; redo(): void }>({ alias: 'appUndoShortcuts' });

  /** The field that someone is typing in. */
  protected unfinished: EventTarget | null = null;

  protected use(event: KeyboardEvent): void {
    if (event.altKey || !(event.ctrlKey || event.metaKey)) return;
    const letter = letterOf(event);
    const undoes = letter === 'z' && !event.shiftKey;
    const redoes = (letter === 'z' && event.shiftKey) || (letter === 'y' && event.ctrlKey);
    if (!undoes && !redoes) return;
    // A number only counts when it is finished. Until then the browser undoes the typing.
    const field = event.target as HTMLInputElement;
    if (field === this.unfinished && field.type === 'number') return;

    event.preventDefault();
    if (undoes) this.history().undo();
    else this.history().redo();
  }
}

// With a keyboard set to Persian, for example, `key` is no Latin letter. Then the place of
// the key says which one it is. Not always: on a German one, Y and Z have changed places.
function letterOf({ key, code }: KeyboardEvent): string {
  return (/^[a-z]$/i.test(key) ? key : code.replace('Key', '')).toLowerCase();
}

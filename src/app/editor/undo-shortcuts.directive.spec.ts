import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { UndoShortcutsDirective } from './undo-shortcuts.directive';

@Component({
  imports: [UndoShortcutsDirective],
  template: `<main [appUndoShortcuts]="history"><input type="number" /><input /></main>`,
})
class HostComponent {
  readonly done: string[] = [];
  readonly history = {
    undo: () => void this.done.push('undo'),
    redo: () => void this.done.push('redo'),
  };
}

describe('UndoShortcutsDirective', () => {
  let host: HTMLElement;
  let done: string[];

  beforeEach(() => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    host = fixture.nativeElement;
    done = fixture.componentInstance.done;
  });

  /** What the shortcut did, or that it was left to the browser. */
  const press = (keys: KeyboardEventInit, target: HTMLElement = host) => {
    const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...keys });
    target.dispatchEvent(event);
    return event.defaultPrevented ? done.pop() : 'browser';
  };

  it('knows the shortcuts of every system, also with a Persian or German keyboard', () => {
    const undo = [
      { key: 'z', code: 'KeyZ', ctrlKey: true },
      { key: 'z', code: 'KeyZ', metaKey: true },
      { key: 'ظ', code: 'KeyZ', ctrlKey: true },
      { key: 'z', code: 'KeyY', ctrlKey: true },
    ];
    const redo = [
      { key: 'y', code: 'KeyY', ctrlKey: true },
      { key: 'Z', code: 'KeyZ', metaKey: true, shiftKey: true },
      { key: 'غ', code: 'KeyY', ctrlKey: true },
      { key: 'Z', code: 'KeyY', ctrlKey: true, shiftKey: true },
    ];
    expect(undo.map((keys) => press(keys))).toEqual(undo.map(() => 'undo'));
    expect(redo.map((keys) => press(keys))).toEqual(redo.map(() => 'redo'));
  });

  it('leaves everything else alone', () => {
    const others = [
      { key: 'z' },
      { key: 'a', ctrlKey: true },
      { key: 'y', metaKey: true },
      { key: 'z', ctrlKey: true, altKey: true },
    ];
    for (const keys of others) expect(press(keys)).toBe('browser');
  });

  it('leaves a number to the browser until it is finished', () => {
    const [number, text] = host.querySelectorAll('input');
    const undo = { key: 'z', ctrlKey: true };
    const send = (target: HTMLElement, type: string) =>
      target.dispatchEvent(new Event(type, { bubbles: true }));

    for (const finished of ['change', 'focusout']) {
      send(number, 'input');
      expect(press(undo, number)).toBe('browser');
      expect(press(undo, text)).toBe('undo');
      send(number, finished);
      expect(press(undo, number)).toBe('undo');
    }
    // Every letter of a text is a change already.
    send(text, 'input');
    expect(press(undo, text)).toBe('undo');
  });
});

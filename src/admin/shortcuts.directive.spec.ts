import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ShortcutsDirective } from './shortcuts.directive';

@Component({
  imports: [ShortcutsDirective],
  template: `<main [appShortcuts]="actions">
    <input type="number" (blur)="done.push('left')" /><input />
  </main>`,
})
class HostComponent {
  readonly done: string[] = [];
  readonly actions = {
    undo: () => void this.done.push('undo'),
    redo: () => void this.done.push('redo'),
    save: () => void this.done.push('save'),
  };
}

describe('ShortcutsDirective', () => {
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
  const send = (target: HTMLElement, type: string) =>
    target.dispatchEvent(new Event(type, { bubbles: true }));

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
    const save = [
      { key: 's', code: 'KeyS', ctrlKey: true },
      { key: 'س', code: 'KeyS', metaKey: true },
    ];
    expect(undo.map((keys) => press(keys))).toEqual(undo.map(() => 'undo'));
    expect(redo.map((keys) => press(keys))).toEqual(redo.map(() => 'redo'));
    expect(save.map((keys) => press(keys))).toEqual(save.map(() => 'save'));
  });

  it('leaves everything else alone', () => {
    const others = [
      { key: 'z' },
      { key: 'a', ctrlKey: true },
      { key: 'y', metaKey: true },
      { key: 'S', ctrlKey: true, shiftKey: true },
      { key: 'z', ctrlKey: true, altKey: true },
    ];
    for (const keys of others) expect(press(keys)).toBe('browser');
  });

  it('leaves a number to the browser until it is finished', () => {
    const [number, text] = host.querySelectorAll('input');
    const undo = { key: 'z', ctrlKey: true };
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

  // It would be saved without the number that is on the screen.
  it('leaves the field of an unfinished number before it saves', () => {
    const [number] = host.querySelectorAll('input');
    document.body.append(host);
    number.focus();
    send(number, 'input');
    expect(press({ key: 's', ctrlKey: true }, number)).toBe('save');
    expect(done).toEqual(['left']);
    host.remove();
  });
});

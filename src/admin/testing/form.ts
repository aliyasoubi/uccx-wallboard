import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';

/** Shows a page or a form of the admin, and does what a person does with it. */
export function showForm<Form>(component: Type<Form>, inputs: Record<string, unknown> = {}) {
  const fixture = TestBed.createComponent(component);
  const host: HTMLElement = fixture.nativeElement;
  const all = <T extends HTMLElement>(selector: string): T[] => [
    ...host.querySelectorAll<T>(selector),
  ];
  const set = (changed: Record<string, unknown>) => {
    for (const [name, value] of Object.entries(changed)) fixture.componentRef.setInput(name, value);
    fixture.detectChanges();
  };
  /** The box or the field that has this text beside it. */
  const labelled = (text: string): HTMLInputElement =>
    all('label')
      .find((label) => label.textContent!.trim() === text)!
      .querySelector('input')!;
  /** The button with this text or name. */
  const button = (label: string): HTMLButtonElement | undefined =>
    all<HTMLButtonElement>('button').find((found) =>
      [found.ariaLabel, found.textContent!.trim()].includes(label),
    );
  const click = (element: HTMLElement) => {
    element.click();
    fixture.detectChanges();
  };
  const fill = (field: HTMLInputElement | HTMLSelectElement, value: string) => {
    field.value = value;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    field.dispatchEvent(new Event('change', { bubbles: true }));
    fixture.detectChanges();
  };
  set(inputs);
  return {
    form: fixture.componentInstance,
    ...{ all, button, click, fill, host, labelled, set },
    find: <T extends HTMLElement>(selector: string) => host.querySelector<T>(selector),
    /** All that can be read, with one space between the words. */
    text: () => host.textContent!.replace(/\s+/g, ' ').trim(),
    press: (label: string) => click(button(label)!),
    tick: (text: string) => click(labelled(text)),
    enter: (selector: string, value: string) => fill(host.querySelector(selector)!, value),
    /** Until everything is done that was started. */
    settle: async () => {
      await new Promise((done) => setTimeout(done));
      fixture.detectChanges();
    },
  };
}

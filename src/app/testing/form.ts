import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';

/** Shows a form of the editor, and does what a person does with it. */
export function showForm<Form>(component: Type<Form>, inputs: Record<string, unknown>) {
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
  const click = (element: HTMLElement) => {
    element.click();
    fixture.detectChanges();
  };
  set(inputs);
  return {
    form: fixture.componentInstance,
    host,
    set,
    labelled,
    find: <T extends HTMLElement>(selector: string) => host.querySelector<T>(selector),
    text: () => host.textContent!,
    /** The button with this text or name. */
    press: (label: string) =>
      click(all('button').find((b) => [b.ariaLabel, b.textContent!.trim()].includes(label))!),
    tick: (text: string) => click(labelled(text)),
    enter: (selector: string, value: string) => {
      const input = host.querySelector<HTMLInputElement>(selector)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
      input.dispatchEvent(new Event('change'));
      fixture.detectChanges();
    },
  };
}

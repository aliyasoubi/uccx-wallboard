import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ProblemListComponent } from './problem-list.component';
import { TextFieldComponent } from './text-field.component';
import { ToggleGroupComponent } from './toggle-group.component';

@Component({
  imports: [ProblemListComponent, TextFieldComponent, ToggleGroupComponent],
  template: `
    <app-text-field label="Title" placeholder="Any" [(value)]="text" />
    <app-toggle-group label="Size" [options]="sizes" [(value)]="size" />
    <app-problem-list heading="Wrong" [problems]="problems()" />
  `,
})
class HostComponent {
  readonly sizes = ['Small', 'Large'] as const;
  readonly text = signal('Ours');
  readonly size = signal<'Small' | 'Large'>('Small');
  readonly problems = signal<string[]>([]);
}

describe('the controls of the editor', () => {
  let fixture: ComponentFixture<HostComponent>;
  let element: HTMLElement;

  beforeEach(() => {
    fixture = TestBed.createComponent(HostComponent);
    element = fixture.nativeElement;
    fixture.detectChanges();
  });

  it('a text field has a name, and gives every letter that is typed', () => {
    const input = element.querySelector('input')!;
    expect(input.labels![0].textContent!.trim()).toBe('Title');
    expect([input.value, input.placeholder]).toEqual(['Ours', 'Any']);
    input.value = 'Theirs';
    input.dispatchEvent(new Event('input'));
    expect(fixture.componentInstance.text()).toBe('Theirs');

    fixture.componentInstance.text.set('');
    fixture.detectChanges();
    expect(input.value).toBe('');
  });

  it('a toggle group has one button that is pressed', () => {
    const group = element.querySelector('[role="group"]')!;
    const buttons = [...group.querySelectorAll('button')];
    const pressed = () => buttons.filter((button) => button.ariaPressed === 'true');
    expect(group.getAttribute('aria-label')).toBe('Size');
    expect(pressed()).toEqual([buttons[0]]);
    buttons[1].click();
    fixture.detectChanges();
    expect(pressed()).toEqual([buttons[1]]);
    expect(fixture.componentInstance.size()).toBe('Large');
  });

  it('a list of problems says nothing while there are none', () => {
    const list = element.querySelector('app-problem-list')!;
    expect(list.textContent!.trim()).toBe('');
    fixture.componentInstance.problems.set(['One', 'Two']);
    fixture.detectChanges();
    expect(list.querySelector('h3')!.textContent).toBe('Wrong');
    expect([...list.querySelectorAll('li')].map((item) => item.textContent)).toEqual([
      'One',
      'Two',
    ]);
  });
});

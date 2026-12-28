import { ChangeDetectionStrategy, Component, input } from '@angular/core';

// What is wrong, a sentence each. Nothing at all while there is nothing wrong.
@Component({
  selector: 'app-problem-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (problems().length > 0) {
      <h3>{{ heading() }}</h3>
      <ul>
        @for (problem of problems(); track $index) {
          <li>{{ problem }}</li>
        }
      </ul>
    }
  `,
  styleUrl: './problem-list.component.scss',
})
export class ProblemListComponent {
  readonly heading = input.required<string>();
  readonly problems = input.required<readonly string[]>();
}

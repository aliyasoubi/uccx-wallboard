import { ChangeDetectionStrategy, Component, model } from '@angular/core';
import { Board, columnWidths, fills } from '../../../app/core/config/board';
import { TEMPLATES } from '../../../app/core/config/templates';

// Ready-made boards to start from, each drawn as a small plan. Only the layout comes from
// a template: everything else that a company chose stays.
@Component({
  selector: 'app-template-picker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './template-picker.component.html',
  styleUrl: './template-picker.component.scss',
})
export class TemplatePickerComponent {
  readonly board = model.required<Board>();

  protected readonly templates = TEMPLATES;
  protected readonly columnWidths = columnWidths;
  protected readonly fills = fills;

  protected isInUse(board: Board): boolean {
    return JSON.stringify(board) === JSON.stringify(this.board());
  }
}

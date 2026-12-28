import { ChangeDetectionStrategy, Component, model } from '@angular/core';
import { Board, columnWidths, fills } from '../../core/config/board';
import { CardName, moduleInfo } from '../../core/config/modules';
import { IconComponent } from '../../shared/components';
import { TEMPLATES } from './templates';

// Ready-made boards to start from, each drawn as a small plan. Only the layout comes from
// a template: everything else that a company chose stays.
@Component({
  selector: 'app-template-picker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  templateUrl: './template-picker.component.html',
  styleUrls: ['../controls/controls.scss', './template-picker.component.scss'],
})
export class TemplatePickerComponent {
  readonly board = model.required<Board>();

  protected readonly templates = TEMPLATES;
  protected readonly columnWidths = columnWidths;
  protected readonly fills = fills;

  protected iconOf(name: CardName): string {
    return moduleInfo(name).icon;
  }

  protected isInUse(board: Board): boolean {
    return JSON.stringify(board) === JSON.stringify(this.board());
  }
}

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DEFAULT_BOARD } from '../../core/config/board';
import { TemplatePickerComponent } from './template-picker.component';
import { TEMPLATES } from './templates';

describe('TemplatePickerComponent', () => {
  let fixture: ComponentFixture<TemplatePickerComponent>;
  const buttons = (): HTMLButtonElement[] => [...fixture.nativeElement.querySelectorAll('button')];
  const inUse = () =>
    TEMPLATES.filter((_, i) => buttons()[i].getAttribute('aria-pressed') === 'true').map(
      ({ name }) => name,
    );

  beforeEach(() => {
    fixture = TestBed.createComponent(TemplatePickerComponent);
    fixture.componentRef.setInput('board', DEFAULT_BOARD);
    fixture.detectChanges();
  });

  it('names every template, and draws its columns, rows and cards', () => {
    expect(buttons().length).toBe(TEMPLATES.length);
    for (const [index, { name, hint, board }] of TEMPLATES.entries()) {
      const button = buttons()[index];
      expect(button.textContent).toContain(name);
      expect(button.textContent).toContain(hint);
      const drawn = [...button.querySelectorAll('.column')].map((column) =>
        [...column.querySelectorAll('.row')].map((row) => row.querySelectorAll('i').length),
      );
      expect(drawn).toEqual(board.columns.map(({ rows }) => rows.map((row) => row.length)));
    }
  });

  it('gives the board that was clicked, and shows which one is in use', () => {
    expect(inUse()).toEqual(['Standard']);
    buttons()[2].click();
    fixture.detectChanges();
    expect(fixture.componentInstance.board()).toEqual(TEMPLATES[2].board);
    expect(inUse()).toEqual([TEMPLATES[2].name]);
  });

  it('shows none as in use once the board is no longer the same', () => {
    const [first, ...others] = DEFAULT_BOARD.columns;
    const columns = [{ ...first, width: first.width * 2 }, ...others];
    fixture.componentRef.setInput('board', { columns });
    fixture.detectChanges();
    expect(inUse()).toEqual([]);
  });
});

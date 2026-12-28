import { CdkDropList } from '@angular/cdk/drag-drop';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { DEFAULT_BOARD } from '../../core/config/board';
import { defaultSettings } from '../../core/config/card-settings';
import { CardName } from '../../core/config/modules';
import { LayoutEditorComponent } from './layout-editor.component';

describe('LayoutEditorComponent', () => {
  let fixture: ComponentFixture<LayoutEditorComponent>;

  beforeEach(() => {
    fixture = TestBed.createComponent(LayoutEditorComponent);
    fixture.componentRef.setInput('board', DEFAULT_BOARD);
    fixture.componentRef.setInput('settings', {});
    fixture.detectChanges();
  });

  const all = (selector: string): HTMLElement[] => [
    ...fixture.nativeElement.querySelectorAll(selector),
  ];
  const texts = (selector: string) => all(selector).map((e) => e.textContent!.trim());
  const rows = (column: number) => fixture.componentInstance.board().columns[column].rows;
  const drop = (selector: string, nth: number, name: CardName, currentIndex = 0) => {
    const list = fixture.debugElement.queryAll(By.css(selector))[nth].injector.get(CdkDropList);
    list.dropped.emit({ item: { data: name }, currentIndex } as never);
    fixture.detectChanges();
  };

  it('shows every module once, on the board or next to it', () => {
    expect(texts('.column .module').length).toBe(9);
    expect(texts('.spare .module')).toEqual(['Our Numbers', 'Total Calls']);
  });

  it('calls a card what the company calls it', () => {
    const settings = { 'queues:vip': { ...defaultSettings('queues'), title: 'VIP' } };
    fixture.componentRef.setInput('settings', settings);
    drop('.row', 0, 'queues:vip');
    expect(texts('.module')[0]).toBe('VIP');
  });

  it('shares a row with a module that is dropped on it, and selects that module', () => {
    drop('.row', 0, 'call-totals', 1);
    expect(rows(0)[0]).toEqual(['calls-summary', 'call-totals']);
    expect(fixture.componentInstance.selected()).toBe('call-totals');
    expect(texts('[aria-pressed="true"]')).toEqual(['Total Calls']);
  });

  it('makes a new row for a module that is dropped between two rows or below the last', () => {
    drop('.gap', 1, 'call-totals');
    expect(rows(0)[1]).toEqual(['call-totals']);
    drop('.gap--last', 2, 'call-totals');
    expect(rows(2)).toEqual([['agent-summary'], ['call-totals']]);
  });

  it('takes a module off the board', () => {
    drop('.spare', 0, 'kpi');
    expect(texts('.spare .module')).toEqual(['KPI Metrics', 'Our Numbers', 'Total Calls']);
  });

  it('adds, resizes and removes a column', () => {
    all('button')
      .find((button) => button.textContent!.includes('Add column'))!
      .click();
    fixture.detectChanges();
    expect(all('.column').length).toBe(4);

    const width = all('.column input')[3] as HTMLInputElement;
    width.value = '1.5';
    width.dispatchEvent(new Event('change'));
    expect(fixture.componentInstance.board().columns[3].width).toBe(1.5);

    all('[aria-label="Remove column 1"]')[0].click();
    fixture.detectChanges();
    expect(all('.column').length).toBe(3);
    expect(texts('.spare .module')).toContain('SLA');
  });

  it('says so when nothing in a column fills the height of the screen', () => {
    expect(texts('.column p').length).toBe(0);
    drop('.spare', 0, 'agent-summary');
    expect(texts('.column p')[0]).toContain('Empty at the bottom');
  });
});

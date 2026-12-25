import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DEFAULT_CONFIG } from '../../core/config/app-config';
import { MODULE_NAMES, ModuleName } from '../../core/config/modules';
import { ModuleFormComponent } from './module-form.component';

describe('ModuleFormComponent', () => {
  let fixture: ComponentFixture<ModuleFormComponent>;

  const show = (name: ModuleName) => {
    fixture = TestBed.createComponent(ModuleFormComponent);
    fixture.componentRef.setInput('name', name);
    fixture.componentRef.setInput('draft', DEFAULT_CONFIG);
    fixture.detectChanges();
  };
  const draft = () => fixture.componentInstance.draft();
  const element = <T extends HTMLElement>(selector: string): T =>
    fixture.nativeElement.querySelector(selector);
  const press = (label: string) => {
    const buttons: HTMLElement[] = [...fixture.nativeElement.querySelectorAll('button')];
    buttons.find((b) => [b.ariaLabel, b.textContent!.trim()].includes(label))!.click();
    fixture.detectChanges();
  };
  const enter = (input: HTMLInputElement, value: string) => {
    input.value = value;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  };

  for (const name of MODULE_NAMES) {
    it(`has a form for ${name}`, () => {
      show(name);
      const onBoard = name !== 'call-totals';
      expect(element('button').ariaLabel).toBe(onBoard ? 'Move up' : null);
    });
  }

  it('moves the module without dragging, and says where it is', () => {
    show('kpi');
    expect(element('[role="status"]').textContent).toContain('Column 1, row 4');
    press('Move right');
    expect(draft().board.columns[1].rows[2]).toEqual(['kpi']);
    expect(element('[role="status"]').textContent).toContain('Column 2, row 3');
  });

  it('takes the module off the board and puts it back', () => {
    show('kpi');
    press('Take off the board');
    expect(draft().board.columns[0].rows.length).toBe(3);
    press('Add to the board');
    expect(draft().board.columns[2].rows).toEqual([['agent-summary'], ['kpi']]);
  });

  it('puts a module on a board without columns', () => {
    show('kpi');
    fixture.componentRef.setInput('draft', { ...DEFAULT_CONFIG, board: { columns: [] } });
    fixture.detectChanges();
    press('Add to the board');
    expect(draft().board.columns).toEqual([{ width: 1, rows: [['kpi']] }]);
  });

  it('changes the title of this module only', () => {
    show('kpi');
    enter(element('input[type="text"]'), 'Today');
    expect(draft().modules).toEqual({
      ...DEFAULT_CONFIG.modules,
      kpi: { ...DEFAULT_CONFIG.modules.kpi, title: 'Today' },
    });
  });

  it('hides a field, and shows it again at the end', () => {
    show('kpi');
    const tick = () => {
      element('[aria-label="Show FCR"]').click();
      fixture.detectChanges();
    };
    tick();
    expect(draft().modules.kpi.fields).toEqual(['awd', 'aht']);
    expect(element('[aria-label="Move FCR up"]')).toBeNull();
    tick();
    expect(draft().modules.kpi.fields).toEqual(['awd', 'aht', 'fcr']);
  });

  it('moves a field with the arrows, keeps the focus there, and stops at both ends', () => {
    show('kpi');
    document.body.append(fixture.nativeElement);
    const up = element('[aria-label="Move AHT up"]');
    const order = () => draft().modules.kpi.fields;
    up.focus();
    press('Move AHT up');
    TestBed.tick();
    expect(order()).toEqual(['fcr', 'aht', 'awd']);
    expect(document.activeElement).toBe(up);

    press('Move AHT up');
    press('Move AHT up');
    expect(order()).toEqual(['aht', 'fcr', 'awd']);
    press('Move AWD down');
    expect(order()).toEqual(['aht', 'fcr', 'awd']);
    press('Move FCR down');
    expect(order()).toEqual(['aht', 'awd', 'fcr']);
  });

  it('gives a field another name', () => {
    show('queues');
    enter(element('[aria-label="Name of AVG Talk Time"]'), 'Handle time');
    expect(draft().modules.queues.labels['talk-time']).toBe('Handle time');
    expect(draft().modules.queues.labels['sla']).toBe('SLA');
  });

  it('shows a share as a percentage and saves it as a share', () => {
    show('calls-summary');
    const amber = element<HTMLInputElement>('input[type="number"]');
    expect(amber.value).toBe('5');
    enter(amber, '7');
    expect(draft().thresholds.abandonedRatio).toEqual({ warning: 0.07, critical: 0.1 });
    expect(amber.value).toBe('7');
  });

  it('says which other modules use the same limit', () => {
    show('sla');
    expect(fixture.nativeElement.textContent).toContain('Amber at or below');
    expect(fixture.nativeElement.textContent).toContain('Also changes Queues');
  });
});

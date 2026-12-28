import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DEFAULT_CONFIG } from '../../core/config/app-config';
import { AppConfig } from '../../core/config/app-config';
import { CardSettings, defaultSettings, settingsOf } from '../../core/config/card-settings';
import { CardName, MODULE_NAMES } from '../../core/config/modules';
import { buildQueue } from '../../testing';
import { CardFormComponent } from './card-form.component';

describe('CardFormComponent', () => {
  let fixture: ComponentFixture<CardFormComponent>;

  const show = (name: CardName, draft: Partial<AppConfig> = {}) => {
    fixture = TestBed.createComponent(CardFormComponent);
    fixture.componentRef.setInput('name', name);
    fixture.componentRef.setInput('draft', { ...DEFAULT_CONFIG, ...draft });
    fixture.detectChanges();
  };
  const draft = () => fixture.componentInstance.draft();
  const settings = (name: CardName): CardSettings => settingsOf(draft().modules, name);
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
      const onBoard = !['call-totals', 'numbers'].includes(name);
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
    expect(draft().modules).toEqual({ kpi: { ...defaultSettings('kpi'), title: 'Today' } });
  });

  it('hides a field, and shows it again at the end', () => {
    show('kpi');
    const tick = () => {
      element('[aria-label="Show FCR"]').click();
      fixture.detectChanges();
    };
    tick();
    expect(settings('kpi').fields).toEqual(['awd', 'aht']);
    expect(element('[aria-label="Move FCR up"]')).toBeNull();
    tick();
    expect(settings('kpi').fields).toEqual(['awd', 'aht', 'fcr']);
  });

  it('moves a field with the arrows, keeps the focus there, and stops at both ends', () => {
    show('kpi');
    document.body.append(fixture.nativeElement);
    const up = element('[aria-label="Move AHT up"]');
    const order = () => settings('kpi').fields;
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
    expect(settings('queues').labels['talk-time']).toBe('Handle time');
    expect(settings('queues').labels['sla']).toBe('SLA');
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

  const label = (text: string): HTMLInputElement => {
    const labels: HTMLElement[] = [...fixture.nativeElement.querySelectorAll('label')];
    return labels.find((found) => found.textContent!.trim() === text)!.querySelector('input')!;
  };
  const tick = (text: string) => {
    label(text).click();
    fixture.detectChanges();
  };

  it('offers the choices of a module', () => {
    show('queues');
    expect(label('What fits best').checked).toBeTrue();
    tick('Table, worst first');
    expect(settings('queues').choices).toEqual({ view: 'table' });
    show('sla');
    expect(element('[type="radio"]')).toBeNull();
  });

  it('gives a card limits of its own, and takes them away again', () => {
    show('sla');
    tick('Only on this card');
    enter(element('input[type="number"]'), '95');
    expect(settings('sla').limits).toEqual({ slaPercent: { warning: 95, critical: 50 } });
    expect(draft().thresholds).toEqual(DEFAULT_CONFIG.thresholds);
    expect(fixture.nativeElement.textContent).not.toContain('Also changes');

    tick('Only on this card');
    expect(settings('sla').limits).toEqual({});
    expect(element<HTMLInputElement>('input[type="number"]').value).toBe('80');
  });

  describe('for a card with queues', () => {
    beforeEach(() => {
      show('queues');
      const queues = ['Sales', 'VIP', 'Billing'].map((name) => buildQueue({ name }));
      fixture.componentRef.setInput('data', { queues });
      fixture.detectChanges();
    });

    it('lets a company choose which ones it shows', () => {
      tick('VIP');
      expect(settings('queues').only).toEqual(['Sales', 'Billing']);
      tick('Sales');
      expect(settings('queues').only).toEqual(['Billing']);
      // Without any, all of them would show.
      expect(label('Billing').disabled).toBeTrue();
    });

    // Taking the only one off gave an empty list, and with that every queue there will be.
    it('keeps the only queue there is', () => {
      fixture.componentRef.setInput('data', { queues: [buildQueue({ name: 'Sales' })] });
      fixture.detectChanges();
      expect(label('Sales').checked).toBeTrue();
      expect(label('Sales').disabled).toBeTrue();
      tick('Sales');
      expect(settings('queues').only).toEqual([]);
    });

    // A list with all of today's would hide one that is new tomorrow.
    it('has no list when all of them show', () => {
      tick('VIP');
      tick('VIP');
      expect(settings('queues').only).toEqual([]);
      expect(fixture.nativeElement.textContent).toContain('also ones that are new later');
    });

    it('still lists a chosen one that is not there today', () => {
      const modules = { queues: { ...defaultSettings('queues'), only: ['Night line'] } };
      fixture.componentRef.setInput('draft', { ...DEFAULT_CONFIG, modules });
      fixture.detectChanges();
      expect(label('Night line').checked).toBeTrue();
      expect(label('Sales').checked).toBeFalse();
    });
  });

  it('adds another card with the same settings, under this one', () => {
    const modules = { queues: { ...defaultSettings('queues'), title: 'Lines' } };
    show('queues', { modules });
    const added = jasmine.createSpy();
    fixture.componentInstance.added.subscribe(added);
    press('Add another like this');
    expect(added).toHaveBeenCalledOnceWith('queues:2');
    expect(draft().board.columns[1].rows.slice(0, 2)).toEqual([['queues'], ['queues:2']]);
    expect(settings('queues:2').title).toBe('Lines');
    press('Add another like this');
    expect(added).toHaveBeenCalledWith('queues:3');
  });
});

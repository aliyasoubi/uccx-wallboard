import { TestBed } from '@angular/core/testing';
import { RESOURCES } from '../../../app/core/resources/resources';
import { AdminApi, Answer } from '../../admin-api';
import { buildDraft } from '../../testing/companies';
import { showForm } from '../../testing/form';
import { DataSourceComponent } from './data-source.component';

describe('DataSourceComponent', () => {
  const address = 'http://10.0.0.5:8080/api';
  const ADDRESS = 'input[placeholder^="http"]';
  const WAYS = {
    server: 'Through the web server of the wallboard',
    direct: 'Directly from the screens. The API has to allow it (CORS)',
  };
  let ask: jasmine.Spy<AdminApi['ask']>;

  const show = () => {
    ask = jasmine.createSpy().and.resolveTo([]);
    TestBed.configureTestingModule({ providers: [{ provide: AdminApi, useValue: { ask } }] });
    const company = buildDraft();
    const shown = showForm(DataSourceComponent, { company });
    const row = (label: string) =>
      shown.all('tbody tr').find((found) => found.textContent!.includes(label))!;
    return { ...shown, company, resultOf: (label: string) => row(label).lastElementChild! };
  };

  it('keeps the address when the way to it is another one', () => {
    const { company, enter, find, labelled, tick } = show();
    enter(ADDRESS, address);
    expect(company.server().backend).toBe(address);
    tick(WAYS.direct);
    expect([company.config().apiBaseUrl, company.server().backend]).toEqual([address, '']);
    expect(find<HTMLInputElement>(ADDRESS)!.value).toBe(address);
    expect([find('details'), labelled(WAYS.direct).checked]).toEqual([null, true]);
    tick(WAYS.server);
    expect(company.server().backend).toBe(address);
  });

  it('says beside the address what is wrong with it', () => {
    const { enter, text } = show();
    enter(ADDRESS, 'ftp://nope');
    expect(text()).toContain('Has to be');
    enter(ADDRESS, address);
    expect(text()).not.toContain('Has to be');
  });

  it('changes a path, and goes back to the usual one without any', () => {
    const { company, enter } = show();
    enter('[aria-label="Path of Queues"]', '/queues');
    expect(company.config().paths.queues).toBe('/queues');
    enter('[aria-label="Path of Queues"]', '');
    expect(company.config().paths.queues).toBe(RESOURCES.queues.path);
  });

  it('changes the path on the web server, which always starts with a slash', () => {
    const { company, enter } = show();
    enter('[aria-label="Path on the web server"]', 'wallboard/api');
    expect(company.config().apiBaseUrl).toBe('/wallboard/api');
  });

  // Without the largest, the field takes a number that the board then refuses.
  it('takes seconds from the least to the most that a board can do', () => {
    const { all, company, fill } = show();
    for (const field of all<HTMLInputElement>('[type="number"]')) {
      for (const [value, mistakes] of [
        [field.min, 0],
        [field.max, 0],
        [`${Number(field.max) + 1}`, 1],
        ['', 1],
      ] as const) {
        fill(field, value);
        expect(company.mistakes().length).withContext(`${value} of ${field.max}`).toBe(mistakes);
      }
      fill(field, field.min);
    }
  });

  it('asks for what the board shows, and says what came back', async () => {
    const { button, company, enter, press, resultOf, settle } = show();
    expect(button('Test connection')!.disabled).toBeTrue();
    enter(ADDRESS, address);
    const answers: Answer[] = [
      { key: 'serviceMetrics', url: address, status: 200, body: { sla: 90, csat: 4, fcr: 80 } },
      { key: 'callTotals', url: address, status: 404 },
    ];
    ask.and.resolveTo(answers);
    press('Test connection');
    expect(button('Test connection')!.disabled).toBeTrue();
    await settle();

    const [{ wanted, server }] = ask.calls.first().args;
    expect(server).toEqual(jasmine.objectContaining({ backend: address }));
    expect(wanted).toContain('queues');
    expect(wanted).not.toContain('callTotals');
    expect(resultOf('SLA, CSAT and FCR').textContent!.trim()).toBe('OK');
    expect(resultOf('Total calls').textContent!.trim()).toBe('Answers with 404');
    expect(company.tested().serviceMetrics?.slaPercent).toBe(90);
  });

  it('forgets what it found out about another address', async () => {
    const { enter, press, resultOf, settle } = show();
    enter(ADDRESS, address);
    ask.and.resolveTo([{ key: 'queues', url: address, status: 404 }]);
    press('Test connection');
    await settle();
    expect(resultOf('Queues').textContent).toContain('404');
    enter(ADDRESS, 'http://10.0.0.6/api');
    expect(resultOf('Queues').textContent).not.toContain('404');

    // Also when the answer comes after the address has changed.
    press('Test connection');
    enter(ADDRESS, address);
    await settle();
    expect(resultOf('Queues').textContent).not.toContain('404');
  });

  it('says so when there was no test at all', async () => {
    const { enter, find, press, settle } = show();
    enter(ADDRESS, address);
    ask.and.rejectWith(new Error('The admin has stopped'));
    press('Test connection');
    await settle();
    expect(find('[role="alert"]')!.textContent).toBe('The admin has stopped');
  });
});

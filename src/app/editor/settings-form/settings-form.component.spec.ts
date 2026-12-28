import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AppConfig, DEFAULT_CONFIG, DEFAULT_PATHS } from '../../core/config/app-config';
import { LIMIT_NAMES } from '../../core/policies/status-thresholds.policy';
import { RESOURCES } from '../../core/resources/resources';
import { SettingsFormComponent } from './settings-form.component';

describe('SettingsFormComponent', () => {
  let fixture: ComponentFixture<SettingsFormComponent>;

  beforeEach(() => {
    fixture = TestBed.createComponent(SettingsFormComponent);
    fixture.componentRef.setInput('draft', DEFAULT_CONFIG);
    fixture.detectChanges();
  });

  const draft = (): AppConfig => fixture.componentInstance.draft();
  const text = () => fixture.nativeElement.textContent as string;
  const inputs = (selector: string): HTMLInputElement[] => [
    ...fixture.nativeElement.querySelectorAll(selector),
  ];
  const enter = (input: HTMLInputElement, value: string, ...events: string[]) => {
    input.value = value;
    for (const event of events) input.dispatchEvent(new Event(event));
    fixture.detectChanges();
  };

  it('changes the title and the address of the API', () => {
    enter(inputs('[type="text"]')[0], 'Our Wallboard', 'input');
    enter(inputs('.api input')[0], '/api/ours', 'input');
    expect(draft()).toEqual({
      ...DEFAULT_CONFIG,
      title: 'Our Wallboard',
      apiBaseUrl: '/api/ours',
    });
  });

  it('says that another server needs a release', () => {
    expect(text()).not.toContain('A release lets');
    enter(inputs('.api input')[0], 'https://api.example.com/v1', 'input');
    expect(text()).toContain('lets the board ask https://api.example.com.');
  });

  it('shows seconds, and saves milliseconds', () => {
    const [updates, answer, failures] = inputs('.numbers input');
    expect([updates.value, answer.value, failures.value]).toEqual(['3', '8', '3']);
    enter(updates, '2.5', 'change');
    enter(answer, '20', 'change');
    enter(failures, '5', 'change');
    const { pollIntervalMs, requestTimeoutMs, missedPollsBeforeStale } = draft();
    expect([pollIntervalMs, requestTimeoutMs, missedPollsBeforeStale]).toEqual([2500, 20000, 5]);
  });

  it('has a path for every kind of data, and gives an empty one its usual path', () => {
    const paths = inputs('.paths input');
    expect(paths.map(({ value }) => value)).toEqual(
      Object.values(RESOURCES).map(({ path }) => path),
    );
    enter(paths[0], '/people', 'input', 'change');
    expect(draft().paths).toEqual({ ...DEFAULT_PATHS, agents: '/people' });
    // Not while someone is typing: the usual one would come back under their fingers.
    enter(paths[0], '', 'input');
    expect(paths[0].value).toBe('');
    enter(paths[0], '', 'change');
    expect(paths[0].value).toBe('/agents');
    expect(draft().paths).toEqual(DEFAULT_PATHS);
  });

  it('has every limit, for all cards', () => {
    expect(inputs('.limits input').length).toBe(2 * LIMIT_NAMES.length);
    enter(inputs('.limits input')[0], '7', 'change');
    expect(draft().thresholds.abandonedRatio).toEqual({ warning: 0.07, critical: 0.1 });
  });

  it('switches the band at the top off', () => {
    inputs('.attention input')[0].click();
    expect(draft().attention).toBeFalse();
  });
});

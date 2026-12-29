import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { requestsOf } from '../../../app/core/cards/card';
import { DEFAULT_PATHS, RANGES } from '../../../app/core/config/app-config';
import { ResourceKey, RESOURCES } from '../../../app/core/resources/resources';
import { AdminApi } from '../../admin-api';
import { CompanyDraft } from '../../companies/company-draft';
import { mistakeAt } from '../../companies/mistakes';
import { textOf } from '../../controls/event-values';
import { NumberFieldComponent } from '../../controls/number-field.component';
import { TextFieldComponent } from '../../controls/text-field.component';
import { addressIn, Way, wayOf, withAddress, withWay } from './api-address';
import { Finding, findingOf } from './findings';

type NumberName = keyof typeof RANGES;

// Where the numbers come from, and a test whether they really do. What the API can be asked is
// drawn from RESOURCES.
@Component({
  selector: 'app-data-source-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NumberFieldComponent, TextFieldComponent],
  templateUrl: './data-source.component.html',
  styleUrl: './data-source.component.scss',
})
export class DataSourceComponent {
  private readonly api = inject(AdminApi);
  readonly company = input.required<CompanyDraft>();

  protected readonly mistakeAt = mistakeAt;
  protected readonly textOf = textOf;

  private readonly settings = computed(() => ({
    config: this.company().config(),
    server: this.company().server(),
  }));
  protected readonly way = computed(() => wayOf(this.settings()));
  protected readonly address = computed(() => addressIn(this.settings()));
  protected readonly ways: { value: Way; label: string }[] = [
    { value: 'server', label: 'Through the web server of the wallboard' },
    { value: 'direct', label: 'Directly from the screens. The API has to allow it (CORS)' },
  ];

  /** A second is 1000 in the file. */
  protected readonly numbers = [
    { key: 'pollIntervalMs', label: 'Seconds between updates', scale: 1000, step: 0.5 },
    { key: 'requestTimeoutMs', label: 'Seconds to wait for an answer', scale: 1000, step: 1 },
    { key: 'missedPollsBeforeStale', label: 'Failed updates until old', scale: 1, step: 1 },
  ].map((number) => {
    const key = number.key as NumberName;
    const { min, max } = RANGES[key];
    return { ...number, key, min: min / number.scale, max: Math.floor(max / number.scale) };
  });

  protected readonly resources = computed(() => {
    const { config } = this.settings();
    const wanted = requestsOf(config);
    const findings = this.findings();
    return Object.entries(RESOURCES).map(([name, { label, path, fixture }]) => {
      const key = name as ResourceKey;
      return {
        ...{ key, label, usualPath: path, path: config.paths[key] },
        example: `preview/assets/fixtures/${fixture}`,
        isWanted: wanted.has(key),
        finding: findings?.get(key),
      };
    });
  });

  protected readonly isTesting = signal(false);
  protected readonly failure = signal('');
  /** What was asked. A finding about another address would only mislead. */
  private readonly question = computed(() => {
    const { config, server } = this.settings();
    return JSON.stringify([config.apiBaseUrl, config.paths, server.backend]);
  });
  private readonly findings = linkedSignal<string, Map<ResourceKey, Finding> | undefined>({
    source: this.question,
    computation: () => undefined,
  });

  protected setWay(way: Way): void {
    this.company().changeAll(withWay(this.settings(), way));
  }

  protected setAddress(address: string): void {
    this.company().changeAll(withAddress(this.settings(), address.trim()));
  }

  /** On the server of the board, so it always starts with a slash. */
  protected setPlace(path: string): void {
    this.company().change({ apiBaseUrl: `/${path.trim().replace(/^\/+/, '')}` });
  }

  protected setPath(key: ResourceKey, path: string): void {
    const { paths } = this.settings().config;
    // An empty one goes back to the usual one.
    this.company().change({ paths: { ...paths, [key]: path.trim() || DEFAULT_PATHS[key] } });
  }

  protected setNumber(key: NumberName, value: number): void {
    this.company().change({ [key]: Math.round(value) });
  }

  protected async test(): Promise<void> {
    const question = this.question();
    this.isTesting.set(true);
    this.failure.set('');
    try {
      const wanted = [...requestsOf(this.settings().config)];
      const answers = await this.api.ask({ ...this.company().files(), wanted });
      if (question !== this.question()) return;
      const findings = new Map(answers.map((answer) => [answer.key, findingOf(answer)]));
      this.findings.set(findings);
      this.company().tested.set(Object.assign({}, ...[...findings.values()].map((f) => f.data)));
    } catch (error) {
      this.failure.set((error as Error).message);
    } finally {
      this.isTesting.set(false);
    }
  }
}

import { AllCardSettings, settingsOf } from '../../app/core/config/card-settings';
import { isCardName } from '../../app/core/config/modules';
import { LIMITS } from '../../app/core/policies/status-thresholds.policy';
import { RESOURCES } from '../../app/core/resources/resources';
import { Place } from '../navigation';

/** What a value in the files is called in the admin, and where it can be changed. */
export interface Subject extends Omit<Place, 'company'> {
  label: string;
}

const SINGLE: Record<string, Subject> = {
  title: { page: 'general', label: 'Title' },
  attention: { page: 'general', label: 'What needs attention' },
  'brand.theme': { page: 'appearance', label: 'Theme' },
  'brand.color': { page: 'appearance', label: 'Color' },
  'brand.logo': { page: 'appearance', label: 'Logo' },
  'brand.faces': { page: 'appearance', label: 'People without a photo' },
  apiBaseUrl: { page: 'data', label: 'Address of the API' },
  backend: { page: 'data', label: 'Address of the API' },
  pollIntervalMs: { page: 'data', label: 'Seconds between updates' },
  requestTimeoutMs: { page: 'data', label: 'Seconds to wait for an answer' },
  missedPollsBeforeStale: { page: 'data', label: 'Failed updates until old' },
  board: { page: 'layout', label: 'Layout' },
  domain: { page: 'release', label: 'Domain' },
};

/** What `path` is about, such as modules.kpi.title. What is not known belongs to the layout,
 * the only part whose mistakes don't start with their path. */
export function subjectOf(path: string, modules: AllCardSettings): Subject {
  const [block, name, ...rest] = path.split('.');
  if (block === 'thresholds') return { page: 'limits', label: labelIn(LIMITS, name) };
  if (block === 'paths') {
    return { page: 'data', label: `Path of ${labelIn(RESOURCES, name)}` };
  }
  if (block === 'modules' && isCardName(name)) {
    const { title } = settingsOf(modules, name);
    return { page: 'cards', card: name, label: [title, partOf(rest)].filter(Boolean).join(': ') };
  }
  return SINGLE[path] ?? SINGLE['board'];
}

function partOf([part, name]: readonly string[]): string {
  if (part === 'limits') return labelIn(LIMITS, name);
  return { title: 'title', fields: 'numbers', labels: 'names', only: 'queues' }[part] ?? '';
}

function labelIn(all: Record<string, { label: string }>, name: string): string {
  return all[name]?.label ?? name;
}

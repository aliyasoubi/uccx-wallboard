import { BoardData, ResourceKey } from '../resources/resources';
import { Measure, measure, Metric } from '../metrics/metric';
import { ResourceStatus } from '../policies/freshness.policy';
import { StatusThresholds } from '../policies/status-thresholds.policy';
import { AppConfig } from '../config/app-config';
import { cardsOn } from '../config/board';
import { Faces } from '../config/brand';
import { CardSettings, settingsOf } from '../config/card-settings';
import { CardName, isMetric, ModuleInfo, moduleInfo } from '../config/modules';

/** All that a card on the board has to know, except for its numbers. */
export interface Card {
  name: CardName;
  info: ModuleInfo;
  settings: CardSettings;
  limits: StatusThresholds;
  status: ResourceStatus;
  /** How it shows people. */
  faces: Faces;
}

export function cardFor(
  name: CardName,
  { brand, modules, thresholds }: Pick<AppConfig, 'brand' | 'modules' | 'thresholds'>,
  statusOf: (data: readonly ResourceKey[]) => ResourceStatus,
): Card {
  const info = moduleInfo(name);
  const settings = settingsOf(modules, name);
  return {
    name,
    info,
    settings,
    limits: { ...thresholds, ...settings.limits },
    status: statusOf(resourcesOf({ info, settings })),
    faces: brand.faces,
  };
}

/** The numbers that a card shows about something: the whole call center, or one queue. */
export function measuresOf<Source>(
  { info, settings, limits }: Pick<Card, 'info' | 'settings' | 'limits'>,
  source: Source,
): Measure[] {
  return settings.fields.flatMap((field) => {
    const metric = info.fields[field];
    if (!isMetric(metric)) return [];
    // The fields of a module all read the same kind of source, see MODULES.
    const readable = metric as unknown as Metric<Source>;
    return [measure(field, readable, source, settings.labels[field], limits)];
  });
}

/** What a card has one part for each of, such as the queues that a company chose. */
export function itemsOf<Item extends { name: string }>(
  { info, settings: { only } }: Pick<Card, 'info' | 'settings'>,
  data: Partial<BoardData>,
): Item[] {
  const all = (info.each?.of(data) ?? []) as Item[];
  if (only.length === 0) return all;
  return only.flatMap((name) => all.find((item) => item.name === name) ?? []);
}

/** The data behind one card. */
export function resourcesOf({ info, settings }: Pick<Card, 'info' | 'settings'>): ResourceKey[] {
  const ofFields = settings.fields.flatMap((name) => {
    const field = info.fields[name];
    return (isMetric(field) && field.uses) || [];
  });
  return [...new Set([...(info.uses ?? []), ...ofFields])];
}

/** What a board has to ask the backend for. */
export function requestsOf(config: Pick<AppConfig, 'board' | 'modules'>): Set<ResourceKey> {
  const wanted = resourcesOn(config);
  // An older response has only the winners' IDs. The agent list has their names.
  if (wanted.has('agentsOfMonth')) wanted.add('agents');
  return wanted;
}

/** The data behind all cards on the board. */
export function resourcesOn({ board, modules }: Pick<AppConfig, 'board' | 'modules'>) {
  return new Set(
    cardsOn(board).flatMap((name) =>
      resourcesOf({ info: moduleInfo(name), settings: settingsOf(modules, name) }),
    ),
  );
}

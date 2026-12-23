export const KPI_FIELDS = ['fcr', 'awd', 'aht', 'calls-in-queue'] as const;
export type KpiField = (typeof KPI_FIELDS)[number];

// What a company can change inside a module: the "modules" block in
// assets/config.json.
export interface ModuleSettings {
  kpi: { fields: readonly KpiField[] };
}

export const DEFAULT_MODULE_SETTINGS: ModuleSettings = {
  kpi: { fields: ['fcr', 'awd', 'aht'] },
};

// Like parseBoard(): a mistake costs only the value it is in.
export function parseModuleSettings(raw: unknown): ModuleSettings {
  const kpi = (raw as { kpi?: { fields?: unknown } | null } | null | undefined)?.kpi;
  return {
    kpi: {
      fields: parseFields(
        'modules.kpi.fields',
        kpi?.fields,
        KPI_FIELDS,
        DEFAULT_MODULE_SETTINGS.kpi.fields,
      ),
    },
  };
}

function parseFields<T extends string>(
  path: string,
  raw: unknown,
  known: readonly T[],
  fallback: readonly T[],
): readonly T[] {
  if (raw === undefined) return fallback;

  const wanted = new Set<unknown>(Array.isArray(raw) ? raw : []);
  const fields = [...wanted].filter((field): field is T => known.includes(field as T));
  if (fields.length > 0 && fields.length === wanted.size) return fields;

  console.warn(
    `[AppConfigService] Ignoring what is unknown in ${path} (${JSON.stringify(raw)}). ` +
      `Available: ${known.join(', ')}`,
  );
  return fields.length > 0 ? fields : fallback;
}

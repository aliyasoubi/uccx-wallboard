/** Null while there is nothing to measure. */
export interface ServiceMetrics {
  slaPercent: number | null;
  /** 0 to 5, not a percentage. */
  csatScore: number | null;
  /** PROVISIONAL, see resources/service-metrics.ts. */
  fcrPercent: number | null;
}

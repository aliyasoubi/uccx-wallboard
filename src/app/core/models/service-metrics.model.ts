export interface ServiceMetrics {
  slaPercent: number;
  /** 0 to 5, not a percentage. */
  csatScore: number;
  /** PROVISIONAL, see resources/service-metrics.ts. */
  fcrPercent: number;
}

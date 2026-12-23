import { ServiceMetrics } from '../../models';

export interface CustomerServiceMetricsDto {
  sla: number; // percent
  csat: number; // 0 to 5
  // First Call Resolution, percent. PROVISIONAL: the real field and its exact
  // meaning are not confirmed (docs/ARCHITECTURE.md §10).
  fcr: number;
}

export function mapServiceMetrics(dto: CustomerServiceMetricsDto): ServiceMetrics {
  return {
    slaPercent: dto.sla,
    csatScore: dto.csat,
    fcrPercent: dto.fcr,
  };
}

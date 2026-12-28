import { ServiceMetrics } from '../../models';
import { provisional, reading } from './checks';

export interface CustomerServiceMetricsDto {
  sla: number; // percent
  csat: number; // 0 to 5
  // First Call Resolution, percent. PROVISIONAL: the real field and its exact
  // meaning are not confirmed (docs/ARCHITECTURE.md §10).
  fcr: number;
}

export function mapServiceMetrics(dto: CustomerServiceMetricsDto): ServiceMetrics {
  return {
    slaPercent: reading(dto.sla, 'sla'),
    csatScore: reading(dto.csat, 'csat'),
    fcrPercent: provisional(dto.fcr, 'fcr'),
  };
}

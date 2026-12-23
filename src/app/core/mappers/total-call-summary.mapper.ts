import { TotalCallSummaryDto } from '../models/dto';
import { TotalCallSummary } from '../models/domain';

export function mapTotalCallSummary(dto: TotalCallSummaryDto): TotalCallSummary {
  return {
    inboundCalls: dto.inboundTotalCalls,
    inboundTalkSeconds: dto.inboundTotalTalkTime,
    outboundCalls: dto.outboundTotalCalls,
    outboundTalkSeconds: dto.outboundTotalTalkTime,
  };
}

import { Agent, AgentStatus } from '../../models';

export interface AgentDto {
  id: string;
  name: string;
  state: AgentStateDto;
  stateStats: AgentStateStatsDto;
  inboundCallStats: AgentInboundCallStatsDto;
  outboundCallStats: AgentOutboundCallStatsDto;
}

export interface AgentStateDto {
  state: 'Ready' | 'Talking' | 'Not Ready';
  duration: number; // seconds
  reason: string;
}

export interface AgentStateStatsDto {
  logonDuration: number;

  totalReadyDuration: number;
  maxReadyDuration: number;
  avgReadyDuration: number;

  totalNotReadyDuration: number;
  maxNotReadyDuration: number;
  avgNotReadyDuration: number;
}

export interface AgentInboundCallStatsDto {
  totalTalkDuration: number;
  avgTalkDuration: number;
  maxTalkDuration: number;

  totalHoldDuration: number;
  avgHoldDuration: number;
  maxHoldDuration: number;

  totalWorkDuration: number;
  avgWorkDuration: number;
  maxWorkDuration: number;

  totalCalls: number;
  handledCalls: number;
  abandonedCalls: number;
}

export interface AgentOutboundCallStatsDto {
  totalTalkDuration: number;
  avgTalkDuration: number;
  maxTalkDuration: number;

  totalCalls: number;
}

const STATUSES = new Map<string, AgentStatus>([
  ['Ready', AgentStatus.Ready],
  ['Talking', AgentStatus.Talking],
  ['Not Ready', AgentStatus.NotReady],
]);

// UCCX has more states than the board (Reserved, Work, Logout). Such an agent
// still gets a row: not ready, with the state's own name as the reason.
function mapStatus(dto: AgentStateDto): Pick<Agent, 'status' | 'reason'> {
  const status = STATUSES.get(dto.state);
  if (status) return { status, reason: dto.reason || null };

  console.warn(`[agents] Unknown agent state "${dto.state}", showing it as not ready`);
  return { status: AgentStatus.NotReady, reason: dto.reason || dto.state };
}

export function mapAgent(dto: AgentDto): Agent {
  return {
    id: dto.id,
    name: dto.name,
    ...mapStatus(dto.state),
    statusDurationSeconds: dto.state.duration,
    inboundCalls: dto.inboundCallStats.totalCalls,
    outboundCalls: dto.outboundCallStats.totalCalls,
  };
}

export function mapAgents(dtos: AgentDto[]): Agent[] {
  return dtos.map(mapAgent);
}

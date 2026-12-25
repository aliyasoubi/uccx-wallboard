import { BoardData, ResourceKey } from '../data-access/resources';
import { Metric } from './metric';

type CallMetric = Metric<Partial<BoardData>> & { uses: ResourceKey };

// Every number about the call center as a whole, by its name in config.json. A new one
// needs nothing more than a description here: the "numbers" module can show it at once,
// and the colors, the band at the top, the requests and the board editor know it too.
export const CALLS = {
  incoming: {
    label: 'Incoming',
    kind: 'count',
    icon: 'ti-phone-incoming',
    uses: 'callSummary',
    read: ({ callSummary }) => callSummary?.totalCalls,
  },
  // The backend's own total. The agents in the list made only a part of them.
  outbound: {
    label: 'Outbound',
    kind: 'count',
    icon: 'ti-phone-outgoing',
    uses: 'outboundCalls',
    read: ({ outboundCalls }) => outboundCalls,
  },
  answered: {
    label: 'Answered',
    kind: 'count',
    icon: 'ti-phone-check',
    uses: 'callSummary',
    read: ({ callSummary }) => callSummary?.handledCalls,
    of: ({ callSummary }) => callSummary?.totalCalls,
  },
  abandoned: {
    label: 'Abandoned',
    kind: 'count',
    icon: 'ti-phone-x',
    uses: 'callSummary',
    read: ({ callSummary }) => callSummary?.abandonedCalls,
    of: ({ callSummary }) => callSummary?.totalCalls,
    limit: 'abandonedRatio',
  },
  'calls-in-queue': {
    label: 'Calls in queue',
    kind: 'count',
    icon: 'ti-phone-pause',
    uses: 'callSummary',
    read: ({ callSummary }) => callSummary?.callsWaiting,
    limit: 'callsWaiting',
    now: true,
  },
  awd: {
    label: 'AWD',
    kind: 'duration',
    icon: 'ti-hourglass',
    uses: 'callSummary',
    read: ({ callSummary }) => callSummary?.avgWaitSeconds,
    limit: 'avgWaitSeconds',
  },
  aht: {
    label: 'AHT',
    kind: 'duration',
    icon: 'ti-stopwatch',
    uses: 'callSummary',
    read: ({ callSummary }) => callSummary?.avgTalkSeconds,
    limit: 'avgTalkSeconds',
  },
  sla: {
    label: 'SLA',
    kind: 'percent',
    icon: 'ti-shield-check',
    uses: 'serviceMetrics',
    read: ({ serviceMetrics }) => serviceMetrics?.slaPercent,
    limit: 'slaPercent',
    trend: true,
  },
  csat: {
    label: 'CSAT',
    kind: 'score',
    icon: 'ti-mood-smile',
    uses: 'serviceMetrics',
    read: ({ serviceMetrics }) => serviceMetrics?.csatScore,
    limit: 'csatScore',
    trend: true,
  },
  fcr: {
    label: 'FCR',
    kind: 'percent',
    icon: 'ti-circle-check',
    uses: 'serviceMetrics',
    read: ({ serviceMetrics }) => serviceMetrics?.fcrPercent,
    limit: 'fcrPercent',
    trend: true,
  },
  'total-inbound': {
    label: 'Total inbound',
    kind: 'count',
    icon: 'ti-phone-incoming',
    uses: 'callTotals',
    read: ({ callTotals }) => callTotals?.inboundCalls,
  },
  'total-outbound': {
    label: 'Total outbound',
    kind: 'count',
    icon: 'ti-phone-outgoing',
    uses: 'callTotals',
    read: ({ callTotals }) => callTotals?.outboundCalls,
  },
  'total-talk-in': {
    label: 'Total talk in',
    kind: 'hours',
    icon: 'ti-arrow-down-left',
    uses: 'callTotals',
    read: ({ callTotals }) => callTotals?.inboundTalkSeconds,
  },
  'total-talk-out': {
    label: 'Total talk out',
    kind: 'hours',
    icon: 'ti-arrow-up-right',
    uses: 'callTotals',
    read: ({ callTotals }) => callTotals?.outboundTalkSeconds,
  },
} satisfies Record<string, CallMetric>;

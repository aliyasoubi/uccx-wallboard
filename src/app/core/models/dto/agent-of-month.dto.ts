// Matches one entry of AgentOfMonth.json. The BFF sends a list, best first.
export interface AgentOfMonthDto {
  agentID: string;
  /** Missing from the older response, which was a single winner with only an ID. */
  name?: string;
  photoUrl: string; // observed empty in sample data — mapper must supply a fallback
}

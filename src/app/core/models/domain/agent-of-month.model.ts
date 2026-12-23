export interface AgentOfMonth {
  agentId: string;
  name: string | null; // null when neither the response nor the roster has it
  photoUrl: string | null; // null (not '') when absent, so the UI can show a defined fallback
}

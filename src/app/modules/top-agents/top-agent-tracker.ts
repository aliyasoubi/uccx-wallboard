export const TOP_AGENT_RESET_INTERVAL_MS = 24 * 60 * 60 * 1000;

export interface TopAgent {
  agentId: string;
  agentName: string;
  value: number;
}

export interface AgentCalls {
  id: string;
  name: string;
  value: number;
}

interface SavedState {
  top: TopAgent | null;
  resetAt: number;
}

// Remembers the best agent for 24 hours. The number only goes up, also when that
// agent logs out and leaves the live data. Kept in the browser, so a refresh in
// the middle of a shift doesn't lose the day's record.
//
// A plain class and not a shared service: inbound and outbound each have their own,
// and neither can change the other's.
export class TopAgentTracker {
  private state: SavedState;

  constructor(
    private readonly storageKey: string,
    private readonly now: () => number = () => Date.now(),
  ) {
    this.state = this.restore() ?? this.newDay();
  }

  top(): TopAgent | null {
    return this.state.top;
  }

  /** Takes the latest number of every agent, and returns the best so far. */
  evaluate(agents: readonly AgentCalls[]): TopAgent | null {
    if (this.now() >= this.state.resetAt) this.save(this.newDay());

    const best = agents.reduce((a, b) => (b.value > a.value ? b : a), agents[0]);
    if (best && best.value > (this.state.top?.value ?? -Infinity)) {
      const top = { agentId: best.id, agentName: best.name, value: best.value };
      this.save({ ...this.state, top });
    }
    return this.top();
  }

  private newDay(): SavedState {
    return { top: null, resetAt: this.now() + TOP_AGENT_RESET_INTERVAL_MS };
  }

  // Without storage (private browsing, no space) it works until the next refresh.
  private save(state: SavedState): void {
    this.state = state;
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(state));
    } catch {
      // Nothing to do.
    }
  }

  private restore(): SavedState | null {
    try {
      const saved = JSON.parse(localStorage.getItem(this.storageKey) ?? 'null');
      return typeof saved?.resetAt === 'number'
        ? { top: saved.top ?? null, resetAt: saved.resetAt }
        : null;
    } catch {
      return null;
    }
  }
}

import type { McpToolEntry } from '@mavis/agent-tools';
import type { LocalMavisMcpAdapter } from '@mavis/agent-tools/desktop';

/** @deprecated Read-only wiring for old turn/Skill consumers; remove after their v2 cutover. */
export interface LocalMcpRuntimeCapability {
  readConfiguredServerNames(): Promise<Set<string>>;
  createMavisAdapter(
    emit: (type: string, payload: Record<string, unknown>) => void,
  ): LocalMavisMcpAdapter;
  listToolEntriesForTurn(input: {
    sessionId: string;
    workspaceRoot: string;
    turnId?: string;
    emitBusEvent(type: string, payload: Record<string, unknown>): void;
  }): Promise<McpToolEntry[]>;
}

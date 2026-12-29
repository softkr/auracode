import type { MemoryAgentToolDefinition } from '../../memory-system/adapters/consolidation-workdir-tools.js';

export const MEMORY_TYPES = ['프로필', '성향', '방식', '위치'] as const;
export type MemoryType = (typeof MEMORY_TYPES)[number];
type MemoryBasis = '사용자 원문' | '사용자 확인' | 'AI 추론';
export interface MemoryEntry {
  id: string;
  type: MemoryType;
  content: string;
  example?: string;
  basis: MemoryBasis;
  sources: string[];
  status: '유효' | '정리 대기' | '확인 대기';
  first: string;
  updated: string;
}
/**
 * A memory the user deleted, kept in `forgotten.md` so it is not remembered again. Its ID
 * stays used; `deletedOn` is the local date (`YYYY-MM-DD`), empty when the line has none.
 */
export interface ForgottenMemory {
  id: string;
  content: string;
  sources: string[];
  deletedOn: string;
}
export interface RememberInput {
  action: 'add' | 'update' | 'forget';
  entry_id?: string;
  type?: MemoryType;
  content?: string;
  example?: string;
  basis?: Exclude<MemoryBasis, 'AI 추론'>;
  quote?: string;
}
export type MemoryFiles = Record<string, string>;
export interface MemoryMessage {
  rowId: number;
  sessionId: string;
  messageId: string;
  role: string;
  atMs: number;
  text: string;
  processed: boolean;
}
export interface CaptureBatch {
  sessionId: string;
  throughRowId: number;
  messages: MemoryMessage[];
}
export interface BunnyMemoryModel {
  /**
   * A skip with `model-unavailable` makes the next runs wait (backing off); `retryAtMs` is the
   * earliest time the model said it can be asked again.
   */
  run(input: {
    kind: 'capture' | 'lint';
    prompt: string;
    briefing: string;
    tools: readonly MemoryAgentToolDefinition[];
    signal: AbortSignal;
  }): Promise<{ status: 'ok' | 'skipped'; reason?: string; retryAtMs?: number }>;
}
/**
 * Search and read over Bunny's current main conversation for the consolidator: the same
 * index Bunny's own `conversation_search` uses, outside any Turn.
 */
export interface MemoryConversationSearch {
  /** The current main conversation, or undefined before the user has entered Bunny. */
  mainSessionId(): string | undefined;
  search(
    sessionId: string,
    args: {
      readonly query: string;
      readonly since?: string;
      readonly until?: string;
      readonly role?: 'user' | 'assistant' | 'report';
      readonly cursor?: string;
    },
  ): unknown;
  read(
    sessionId: string,
    args: { readonly messageId: string; readonly around?: number; readonly offset?: number },
  ): unknown;
}

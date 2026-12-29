/**
 * Agent message protocol types.
 *
 * **Pure types only** — no implementations. Migrated from
 * `packages/daemon/src/common/agent-protocol.ts` so the same shapes can be
 * referenced by daemon (local) and cloud-runtime (remote) hosts without
 * either side importing the other.
 *
 * `AgentMessage` represents a complete assistant turn (a closed message), and
 * `AgentMessageChunk` represents a streaming delta. They were originally
 * defined as part of the SSE wire format used by daemon → UI; runtime layers
 * (cloud-runtime ExchangeSink) translate between this shape and the
 * higher-level {@link RuntimeEvent} family.
 *
 * Phase 2 plan: this file becomes a pure structural representation while the
 * canonical wire format unifies on `RuntimeEvent`. Until then,
 * `AgentMessageChunk` is what daemon SSE pushes and what archon_server
 * accepts (cloud-runtime adapts its `RuntimeEvent` stream into this shape
 * before reporting upstream).
 */

/**
 * Logical type tag for `RespData` envelope frames. Daemon SSE wraps each
 * frame in `{ type, agent_message?, agent_message_chunk? }` and the type
 * field tells the consumer which alternate is set.
 */
export const RespDataType = {
  /** Complete `AgentMessage` (closed turn). */
  AgentMessage: 2,
  /** Streaming `AgentMessageChunk` (delta). */
  AgentMessageChunk: 6,
  /** Liveness ping — no payload. */
  Heartbeat: 10,
} as const;
export type RespDataType = (typeof RespDataType)[keyof typeof RespDataType];

/**
 * Tool-call lifecycle stages emitted alongside an assistant message.
 * `Preparing` / `Prepared` are the model-side argument-streaming phases
 * (arguments still being generated / generated but not yet dispatched);
 * `Start` is the host dispatching the tool for execution.
 */
export const ToolCallStatus = {
  Start: 1,
  Finished: 2,
  Failed: 3,
  Preparing: 4,
  Prepared: 5,
} as const;
export type ToolCallStatus = (typeof ToolCallStatus)[keyof typeof ToolCallStatus];

/**
 * Tool invocation record carried by either {@link AgentMessage} or
 * {@link AgentMessageChunk}. `tool_call_args` and `tool_call_result_data`
 * are JSON-encoded strings so the wire format remains opaque to type
 * narrowing consumers.
 */
export interface ToolCall {
  tool_name: string;
  tool_call_id: string;
  /** Optional parent run_code id for a host-executed PTC child call. */
  parent_tool_call_id?: string;
  tool_call_status: ToolCallStatus;
  /** JSON string of the argument object the model produced. */
  tool_call_args?: string;
  /**
   * Raw argument-JSON fragment streamed while the call is `Preparing`.
   * Consumers accumulate fragments in chunk order; the concatenation
   * converges on `tool_call_args` once the call leaves `Preparing`.
   */
  tool_call_args_delta?: string;
  /** JSON string of the structured result returned by the tool runtime. */
  tool_call_result_data?: string;
  /** Tool execution wall-clock in ms; non-prod / debug only. */
  tool_call_duration_ms?: number;
  /** Plugin owners resolved by the turn-local runtime attribution snapshot. */
  plugin_provenances?: import('@mavis/protocol').IPluginCapabilityProvenance[];
}

/**
 * 사용자가 주도하지 않은 흐름에서 온 display message를 표시한다. UI는 이를 근거로 모델 컨텍스트에 들어가지 않는
 * 생명주기 상태를 렌더링한다. 예: 컨텍스트 압축, 부모 세션의 Review activity.
 *
 * 압축 생명주기의 세 상태는 local-runtime-v2의 agent projection이 영속화한다:
 * - `compaction_start`: 압축 시작됨(요약 LLM 호출 진행 중). 실행 상태 프레임이며 UI는 "압축 중"을 렌더링한다.
 * - `compaction`: 압축이 성공적으로 완료된 종료 프레임.
 * - `compaction_failed`: 압축 실패의 종료 프레임. 실시간 실패 외에, 프로세스 비정상 종료로 남은
 *   고아 `compaction_start`도 다시 로드할 때 이 상태로 격하된다.
 *
 * 압축 프레임의 실행/종료 상태는 전적으로 kind로 표현하며 `finish_reason`을 담으면 안 된다 ——
 * finish_reason은 어시스턴트 답변 메시지의 완료 의미라서 압축 프레임이 재사용하면 답변 메시지의
 * 종료 상태 판정과 섞인다.
 *
 * 세 프레임은 같은 `msg_id`(즉 compactionId)를 공유하고 msg_id 기준 upsert로 영속화되어
 * 뒤 프레임이 앞 프레임을 제자리에서 덮어쓴다 —— 세션에는 압축 메시지 하나만 남고 그 kind가 최신 상태다.
 *
 * `advisor_review`: 능동 어드바이저 모드에서 Runtime이 시작한 어드바이저 검토 한 번. 도구 호출처럼 먼저
 * chunk로 진행 중인 `advisor_review` 호출을 보내고, 끝나면 같은 `msg_id`의 완성된 메시지로 DB에 저장한다. 이
 * 호출은 표시용일 뿐 메인 모델이 시작한 것이 아니며, 어떤 canonical 메시지에도 대응하지 않는다.
 */
export type MessageKind =
  | 'compaction_start'
  | 'compaction'
  | 'compaction_failed'
  | 'review_start'
  | 'review_result'
  | 'review_failed'
  | 'review_aborted'
  | 'review_interrupted'
  | 'advisor_review';

/** Speaker role on a message. */
export const Role = {
  User: 'user',
  Assistant: 'assistant',
} as const;
export type Role = (typeof Role)[keyof typeof Role];

/** Logical type of a single complete message — see UI message rendering. */
export const MsgType = {
  AgentContent: 1,
  AgentToolCall: 2,
  SystemEvent: 3,
} as const;
export type MsgType = (typeof MsgType)[keyof typeof MsgType];

/** Token usage rolled into a turn-level message. */
export interface TokenUsage {
  total_tokens: number;
  context_window: number;
  /** Single-turn context footprint when `total_tokens` sums multiple continuation hops. */
  context_tokens?: number;
  /** Provider-reported prompt tokens for this physical request. */
  input_tokens?: number;
  /** Provider-reported generated tokens for this physical request. */
  output_tokens?: number;
  /** Full physical provider request duration, including first-token wait. */
  request_duration_ms?: number;
  /** First nonempty text/thinking/tool token to message_end, excluding tool execution. */
  decode_duration_ms?: number;
  /**
   * Cached prompt tokens reused across turns (provider-specific). Optional so
   * legacy producers/consumers stay compatible; Pi providers surface this via
   * `AssistantMessage.usage.cacheRead`.
   */
  cache_read?: number;
  /**
   * New cache writes recorded for this turn (provider-specific). Optional so
   * legacy producers/consumers stay compatible; Pi providers surface this via
   * `AssistantMessage.usage.cacheWrite`.
   */
  cache_write?: number;
}

export type ContextUsageSnapshotTrigger = 'terminal' | 'auto_compaction' | 'manual_compaction';

export type ContextUsageToolCalibrationStatus = 'PENDING' | 'REMOTE' | 'EMPTY' | 'UNAVAILABLE';

/**
 * Ephemeral observability sidecar for a newly published Context Usage
 * snapshot. UI consumes it only on the live stream and does not project it
 * into Context Usage product state.
 */
export interface ContextUsageSnapshotTelemetry {
  trigger: ContextUsageSnapshotTrigger;
  turnId: string;
  model: string;
  localTokens: number;
  providerTokens?: number;
  divergenceRate?: number;
  toolCalibrationStatus?: ContextUsageToolCalibrationStatus;
}

/** A streaming delta carrying partial text / thinking / tool-call updates. */
export interface AgentMessageChunk {
  msg_id: string;
  parent_msg_id?: string;
  msg_content?: string;
  tool_calls?: ToolCall[];
  thinking_content?: string;
  thinking_duration_ms?: number;
  chunk_index?: number;
  finish?: boolean;
  finish_reason?: string;
  /** Unix-ms timestamp produced by the source runtime. */
  timestamp?: number;
  role?: Role;
  /** Existing runtime turn identity. Historical frames may omit it. */
  turn_id?: string;
  /** Optional message classification — see {@link MessageKind}. */
  kind?: MessageKind;
}

/** A complete (settled) assistant or user message. */
export interface AgentMessage {
  msg_id: string;
  parent_msg_id?: string;
  /** Unix-ms timestamp produced by the source runtime. */
  timestamp?: number;
  msg_content?: string;
  /** Identifies runtime error fallbacks and text explicitly delivered by send_to_user. */
  msg_content_source?: 'system_error' | 'send_to_user';
  msg_type?: MsgType;
  role?: Role;
  thinking_content?: string;
  thinking_duration_ms?: number;
  finish_reason?: string;
  tool_calls?: ToolCall[];
  attachments?: Array<{
    type: 'file' | 'image';
    file_path: string;
    file_name: string;
    mime_type: string;
    desktop_path?: string;
    data_url?: string;
    asset_id?: string;
  }>;
  usage?: TokenUsage;
  /** Electron-local current-context snapshot. Never sent to cloud runtime. */
  context_usage?: {
    contextWindowTokens: number;
    usedTokens: number;
    totalCountSource: 'LOCAL_ESTIMATE' | 'PROVIDER_USAGE_ANCHORED';
    components: Array<{
      kind:
        | 'SYSTEM_PROMPT'
        | 'MEMORY'
        | 'TOOLS'
        | 'SKILLS'
        /** @deprecated Read-only compatibility for snapshots written before the six-category rollback. */
        | 'PROJECT_INSTRUCTIONS'
        | 'MESSAGES'
        | 'OTHER';
      tokens: number;
    }>;
  };
  /** Live-only Guance reporting sidecar for `context_usage`. */
  context_usage_telemetry?: ContextUsageSnapshotTelemetry;
  source?: string;
  source_message_id?: string;
  /** Existing runtime turn identity. Historical rows may omit it. */
  turn_id?: string;
  origin?: unknown;
  /** Optional message classification — see {@link MessageKind}. */
  kind?: MessageKind;
}

/**
 * Legacy aliases for {@link AgentMessageChunk} / {@link AgentMessage}.
 *
 * The harness-agent-era code imported these as `AgentMessageChunkProtocol`
 * / `AgentMessageProtocol` (distinguishing the protocol-level shape from
 * the channel-side `AgentMessage` envelope in `host/types.ts`). After
 * absorbing harness-agent into agent-core, callers can use either name —
 * the shapes are identical.
 */
export type AgentMessageChunkProtocol = AgentMessageChunk;
export type AgentMessageProtocol = AgentMessage;

/**
 * SSE envelope frame used by daemon between
 * `daemon → UI` and (Phase 1 only) `cloud-runtime → archon_server`.
 *
 * `agent_message` and `agent_message_chunk` are mutually exclusive — the
 * `type` field disambiguates.
 */
export interface RespData {
  type: RespDataType;
  agent_message?: AgentMessage;
  agent_message_chunk?: AgentMessageChunk;
}

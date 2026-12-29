/**
 * Tool 체계의 핵심 계약.
 *
 * `ToolDefinition` —— 도구의 공개 contract. schema는 typebox 형태
 * (`TSchema`)로, PiTurnRunner가 pi에 `AgentTool.parameters`로 그대로 전달하고
 * `Static<S>`로 `ToolImpl.execute(input)` 입력의 강한 타입을 추론하는 데도 쓴다.
 * `prepareArguments` / `executionMode`는 Pi 0.79.1 `AgentTool`의
 * 해당 필드에 바로 매핑된다.
 *
 * `ToolExecutionContext` —— turn마다 host가 구성해 pi `AgentTool`
 * wrapper에 클로저로 넣는 최소 ctx. host는 자체 ctx 하위 타입을 확장할 수 있고(cloud-runtime의
 * `CloudRuntimeContext`는 reporter / bizId / workspaceRoot 등을 추가),
 * `ToolImpl<S, TCtx>`에 해당 TCtx를 선언하면 된다. **엄금**: `AsyncLocalStorage`로
 * per-turn 상태를 tool에 주입하는 것 —— wrapper closure가 유일한 주입 지점이다.
 *
 * `ToolImpl<S, TCtx>` —— 도구의 구현. `execute(ctx, input, signal?, onUpdate?)`의 첫 번째
 * 인자는 per-turn ctx이며, host가 `assembleAgentTools`에서 ctx를 클로저로 baked-in한다.
 * 같은 ToolDefinition에 여러 ToolImpl 구현(cloud / local / mock)이 있을 수 있고
 * 모두 같은 execute 시그니처를 따른다.
 *
 * `RuntimeTool<S, TCtx>` —— the `(def, impl)` pair consumed by
 * PiTurnRunner. New platform-owned tools should prefer declaring this
 * object directly with `defineRuntimeTool(...)`, keeping the LLM-facing
 * definition and runtime implementation co-located.
 *
 * `bindTool(def)` / `toRuntimeTool(instance)` remain available for decorated
 * class implementations, but new code should prefer `defineRuntimeTool(...)`.
 */

import type { AgentToolUpdateCallback, ToolExecutionMode } from '@earendil-works/pi-agent-core';
import type { ImageContent, TextContent } from '@earendil-works/pi-ai';
import type { Static, TSchema } from '@sinclair/typebox';
import type { IPluginCapabilityProvenance } from '@mavis/protocol';
import type {
  PtcChildDeadline,
  PtcChildDisplayResultShaper,
  PtcToolExecutor,
  PtcToolFactCollector,
  PtcToolResultProjection,
} from './ptc.js';

export type RuntimeToolSource = 'builtin' | 'configured';

export interface ToolCallProvenanceResolutionInput {
  readonly phase: 'start' | 'end';
  readonly toolName: string;
  readonly args?: Readonly<Record<string, unknown>>;
  readonly result?: unknown;
  readonly isError?: boolean;
}

export type ToolCallProvenanceResolver = (
  input: ToolCallProvenanceResolutionInput,
) => readonly IPluginCapabilityProvenance[] | undefined;

export interface VideoContent {
  type: 'video';
  data: string;
  mimeType: string;
}

export type ToolResultContent = TextContent | ImageContent | VideoContent;

/**
 * Source-owned, bounded operation classification for observability.
 *
 * The tool owns its operation vocabulary; PiTurnRunner accepts a classifier
 * result only when it belongs to this fixed allowlist. Unknown, malformed, or
 * throwing classifications collapse to the shared `unknown` metric value.
 */
export interface ToolOperationClassifier {
  readonly allowedValues: readonly string[];
  classify(args: unknown): string | undefined;
}

export interface ToolDefinition<S extends TSchema = TSchema> {
  readonly name: string;
  readonly label?: string;
  readonly description: string;
  readonly schema: S;
  /** Controls definition disclosure after availability and permission filtering. */
  readonly loading?: 'default' | 'on_demand';
  /**
   * Group this builtin tool belongs to; see `BUILTIN_TOOL_NAMESPACES` in
   * `@mavis/agent-tools/shared/builtin-tool-namespaces`. Each namespace binds one
   * Skill, so the host can gate the tool on that Skill's receipt and append the
   * whole group's definitions when the model loads it. Builtin tools only.
   */
  readonly namespace?: string;
  readonly promptGuidelines?: readonly string[];
  readonly prepareArguments?: (args: unknown) => Static<S>;
  readonly executionMode?: ToolExecutionMode;
  readonly operationClassifier?: ToolOperationClassifier;
  /**
   * Opt-in: a new user message (Steer) interrupts this tool while it runs. The signal passed
   * to `execute` then aborts with a reason `isToolSteerInterruption` recognises, already
   * aborted when the message arrived before the call started. The tool still returns its own
   * result and the Turn continues; the message is injected at the next boundary as usual.
   * Needs `ToolExecutionContext.userSteering`; without it the tool runs as if unflagged.
   */
  readonly interruptOnSteer?: true;
}

/**
 * Host-owned view of user steering in the running Turn, used for `interruptOnSteer` tools.
 * Only messages a user steered in count; machine delivery (plugins, system) does not.
 */
export interface ToolUserSteering {
  /** Whether user steering is waiting for the next boundary. */
  pending(): boolean;
  /**
   * A not-yet-aborted signal that aborts when the next steering message of any producer is
   * admitted, or undefined when the host can no longer report any.
   */
  changed(): AbortSignal | undefined;
}

/**
 * A tool's own statement about whether its text output is complete on this
 * return path. Programmatic (PTC) hosts trust it only from verified native
 * tools; a missing statement means "unknown", never "complete".
 */
export interface ProgrammaticToolCompleteness {
  /** True when this output dropped content (page, byte cap, match limit, cut lines, ...). */
  readonly truncated: boolean;
  /**
   * The source has more beyond this page although nothing was cut, for
   * example a `read` that stopped at the caller's `limit`.
   */
  readonly hasMore?: boolean;
  readonly nextOffset?: number;
  readonly offsetUnit?: 'line' | 'match' | 'file';
}

/**
 * Machine-readable side channel for programmatic (PTC) callers only. The Pi
 * tool adapter never copies it into `content` or `details`, so it reaches no
 * model history, display record or persisted detail; the PTC executor reads it
 * from the tool's own return value and drops it when a hook rewrote the result.
 */
export interface ProgrammaticToolResult {
  /** Structured value; always a JSON object and never more than the text output shows. */
  readonly data?: Readonly<Record<string, unknown>>;
  readonly completeness?: ProgrammaticToolCompleteness;
  /**
   * Bounded error code owned by a trusted builtin tool on an `isError` result;
   * surfaced as guest `r.error.code` only when no hook rewrote the result.
   */
  readonly errorCode?: string;
  /** Raw protocol or connection error of a third-party call; hosts never branch on it. */
  readonly errorRaw?: unknown;
  /**
   * PTC child calls only: a model-visible output cap that a direct call of the
   * same tool applies would have cut this output, and the tool returned it in
   * full instead. Hosts only count it for logs; it never changes the result.
   */
  readonly uncappedOutput?: boolean;
}

/**
 * 도구 반환값. `content`는 pi `AgentToolResult`와 호환을 유지한다(text 한 단락이면 충분).
 * `details`는 구조화된 부산물이다(LLM은 읽지 않고 UI / 호출자가 읽음). `terminate`는
 * Pi `AgentToolResult.terminate`에 매핑된다. `output`은 과거 필드로 마이그레이션 기간 호환용으로만 남겨 두며,
 * 새 코드는 `details`를 쓴다.
 */
export interface ToolResult {
  tool_name: string;
  text: string;
  content: ToolResultContent[];
  isError?: boolean;
  details?: Record<string, unknown>;
  output?: Record<string, unknown>;
  terminate?: boolean;
  /** PTC-only payload; see `ProgrammaticToolResult`. Model calls ignore it. */
  programmatic?: ProgrammaticToolResult;
}

/**
 * Per-turn execution context — host가 `assembleAgentTools`에서 이것을 각
 * `AgentTool.execute` wrapper에 클로저로 넣는다. 최소 필드는 sessionId / turnId뿐이며, 각 host는
 * 자체 하위 타입을 확장하고(cloud-runtime의 `CloudRuntimeContext`는
 * `bizId` / `reporter` / `workspaceRoot` 등을 추가) 자신의 `ToolImpl<S, TCtx>`에
 * 해당 TCtx를 선언하면 된다.
 */
export interface ToolExecutionContext {
  readonly sessionId: string;
  readonly turnId: string;
  /** Per-call id supplied by the provider loop; absent in older/direct test paths. */
  readonly toolCallId?: string;
  /** Assistant message carrying this tool call; supplied by the runtime bridge when available. */
  readonly assistantMessageId?: string;
  /** Parent run_code tool call for a PTC child invocation. */
  readonly parentToolCallId?: string;
  /** User-visible run_code description for a PTC child approval. */
  readonly ptcParentDescription?: string;
  /**
   * Set only on PTC child contexts. Foreground Bash bounds its timeout by the
   * time left until this deadline so a command cannot outlive its program;
   * ordinary top-level calls never carry it and keep their own timeouts.
   */
  readonly ptcDeadline?: PtcChildDeadline;
  /** Runner-owned PTC capability, available only while the turn is executing. */
  ptcExecutor?: PtcToolExecutor;
  /** Trusted host projection for PTC child facts; guest code cannot supply this. */
  readonly ptcResultProjection?: PtcToolResultProjection;
  /**
   * Host hook over the display copy of a PTC child result. Only the host sets
   * it; without it the executor emits the display copy unchanged.
   */
  readonly shapePtcChildDisplayResult?: PtcChildDisplayResultShaper;
  /** Turn-local host fact collector for PTC plugin and approval outcomes. */
  readonly ptcFactCollector?: PtcToolFactCollector;
  /** Present only when the host can observe user steering for this Turn. */
  readonly userSteering?: ToolUserSteering;
}

/**
 * 도구 구현.
 *
 * `ctx`는 host가 구성한 per-turn 컨텍스트로, `assembleAgentTools` 클로저로 주입되며
 * `AsyncLocalStorage`를 거치지 않는다. `input`은 ToolDefinition.schema에서
 * `Static<typeof schema>`로 강한 타입 필드를 추론한다.
 *
 * `signal`은 선택적 turn 수준 abort 채널이다: pi `AgentTool.execute`가 전달하고
 * SessionController가 abort할 때 트리거한다. 블로킹될 수 있는 모든 tool 구현(
 * HTTP, 긴 sandbox shell, 외부 자원 IO)은 내부에서 signal을 fetch까지 전달하거나
 * 주요 지점에서 `signal.aborted`를 확인해야 한다. 그래야 SessionController의 abort 경로가
 * 자연 타임아웃을 기다리지 않고 inflight 작업을 실제로 끊을 수 있다.
 *
 * `onUpdate`는 Pi의 partial tool result callback으로, 긴 작업의 진행 상황을 스트리밍으로
 * 보고하는 데 쓴다. 구현은 무시해도 된다. 보고할 때는 최종 `ToolResult.content/details`와
 * 의미가 같은 partial result를 반환해야 한다.
 */
export interface ToolImpl<
  S extends TSchema = TSchema,
  TCtx extends ToolExecutionContext = ToolExecutionContext,
> {
  execute(
    ctx: TCtx,
    input: Static<S>,
    signal?: AbortSignal,
    onUpdate?: AgentToolUpdateCallback<Record<string, unknown>>,
  ): Promise<ToolResult>;
}

/**
 * `(def, impl)` pair. PiTurnRunner only depends on this protocol shape; it
 * does not care whether a tool comes from cloud, desktop, mobile, or a test
 * host.
 */
export interface RuntimeTool<
  S extends TSchema = TSchema,
  TCtx extends ToolExecutionContext = ToolExecutionContext,
> {
  readonly def: ToolDefinition<S>;
  readonly impl: ToolImpl<S, TCtx>;
  readonly source?: RuntimeToolSource;
  /** Turn-local display attribution; never affects execution or permission semantics. */
  readonly toolCallProvenanceResolver?: ToolCallProvenanceResolver;
}

export type { ToolExecutionMode };

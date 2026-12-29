/**
 * `@mavis/agent-runtime` — pluggable extension SPI + per-turn assembler
 * on top of `@mavis/agent-core`.
 *
 * 설계는 `packages/agent-runtime` Lark 설계 문서 v1.0(review 반영본)에 맞춘다.
 * 핵심 제약:
 *   - Extension끼리는 서로 import할 수 없다. 순서는 host의 조립·로드 순서로만 정해진다.
 *   - `assembleTurn(ctx)`는 조립만 하고 선을 넘어 `RunTurnInput`을 만들지 않는다 —— host가 결과를 받아 직접 구성한다.
 *   - Registry는 in-memory 상태만 다룬다. 영속화(예: `extensionOverrides`)는 host가 맡는다.
 *
 * 이벤트 이름은 문서 §4.2의 새 명명을 따른다(pi의 현재 step completion 의미에 맞춘 `on_step_end` 포함).
 * `AssemblyResult.hooks`는 `agent-core`의 `PiTurnHooks.onStepEndHook`에 매핑된다(§11.6
 * Step A에서 도입한 권장 이름). agent-core 측은 deprecated된 per-step slot
 * `onTurnEndHook`도 호환을 위해 읽지만, agent-runtime은 의미가 분명한 새 필드에만 쓴다 —— `registry.ts`
 * 의 `HOOK_MAPPINGS` 참고.
 */

import type {
  PiAfterLlmCallHook,
  PiAfterLlmCallHookDecision,
  PiAfterLlmCallHookInput,
  PiAfterToolCallHook,
  PiBeforeLlmCallHook,
  PiBeforeLlmCallHookDecision,
  PiBeforeLlmCallHookInput,
  PiBeforeToolCallHook,
  PiHistoryChangedHookInput,
  PiLlmCallPreparedHookInput,
  PiOnHistoryChangedHook,
  PiOnStepEndHook,
  PiStepEndHookInput,
  PiTurnHooks,
} from '@mavis/agent-core/pi-turn-runner';
import type { RuntimeTool, ToolExecutionContext } from '@mavis/agent-core/tools';
import type { AgentMessage as PiAgentMessage } from '@earendil-works/pi-agent-core';
import type { TSchema } from '@sinclair/typebox';
import type { PromptReadScope } from './prompt-read.js';

/**
 * Pi runtime history projection used by both `TurnAssemblyCtx` and
 * `TurnStartEvent`. Matches what `PiTurnRunner.runTurn` consumes as `history`
 * and what pi's `on_history_changed` payload carries — pi's `AgentMessage`
 * union (User / Assistant / ToolResult with `role`-discriminated content),
 * NOT the flat `@mavis/agent-core/protocol` wire shape.
 */
export type TurnHistoryProjection = readonly PiAgentMessage[];

export type MaybePromise<T> = T | Promise<T>;

// ─────────────────────────── Turn assembly ctx ────────────────────────

/**
 * Extension이 받는 per-turn 읽기 전용 컨텍스트. **의도적으로 제외한 것: **`eventWriter`,
 * `llm`, `signal`, `toolContext` —— 모두 host 소유물이다. 최소 필드 집합은 문서 §6.2 참고.
 *
 * `agentConfig` / `model`을 `Readonly<unknown>`으로만 선언한 것은 agent-runtime이
 * 구체적인 host schema(local-runtime의 `AgentConfigRecord`, cloud-runtime의
 * `ResolvedModel`)에 중립을 유지하게 하기 위해서다 —— extension이 특정 필드가 필요하면 직접 단언한다.
 */
export interface UserMessageContribution {
  readonly text: string;
}

/**
 * Secret-free, host-validated product intent for the current Turn. Extensions
 * may use it to activate an explicit workflow without receiving raw ingress
 * provenance or transport-owned metadata.
 */
export interface TurnIntent {
  readonly kind: string;
  readonly attributes?: Readonly<Record<string, string>>;
}

export interface ModelContextAssemblyCtx {
  /**
   * Host-validated Session that carries wrap_up and its guidance on every Turn, so the
   * request prefix stays the same across Turn sources; absent means wrap_up is unavailable.
   */
  readonly nextStepSessionEligible?: boolean;
  /** Foreground user action (including a card reply or resend), excluding peer and channel input. */
  readonly directUserInput?: boolean;
  /** Host-validated Turn that may show a card; other Turns get no card. */
  readonly nextStepEligible?: boolean;
  /**
   * Nobody is waiting on this Turn (a cron run or a background-task notice). Its card never
   * holds the queue, and a notice that starts it counts as its first message.
   */
  readonly nextStepUnattended?: boolean;
  /** Interactive channel ingress may only offer textual replies, even on a Desktop-bound Session. */
  readonly nextStepReplyOnly?: boolean;
  readonly sessionId: string;
  readonly turnId: string;
  readonly agentName: string;
  readonly workspaceDir: string;
  readonly agentConfig: Readonly<Record<string, unknown>>;
  readonly model: Readonly<Record<string, unknown>>;
  /**
   * pi runtime history for this turn — see `TurnHistoryProjection` for shape.
   */
  readonly history: TurnHistoryProjection;
  readonly userInput?: UserMessageContribution;
  readonly turnIntent?: TurnIntent;
  readonly plan?: {
    readonly active: true;
    readonly canonicalPath: string;
  };
  /**
   * Who created this session when it was not the user. Extensions use it to withhold
   * capabilities that must not recurse (a Mini App session must not control Mini Apps).
   */
  readonly sessionOrigin?: {
    readonly miniApp?: { readonly pluginId: string };
  };
  /**
   * Optional host-captured template snapshot for this model call. Extensions
   * use it only for their managed prompt keys; its absence preserves bundled
   * prompt behavior for hosts that have not opted into dynamic templates.
   */
  readonly promptRead?: PromptReadScope;
  // Per-profile config lives on `ExtensionAPI.params`(문서 §4.4 line 281 + §5 line 749),
  // TurnAssemblyCtx에는 넣지 않는다 —— §6.2 읽기 전용 투영의 최소 집합을 유지한다.
}

export interface TurnAssemblyCtx extends ModelContextAssemblyCtx {
  readonly userInput: UserMessageContribution;
  /**
   * Whether the host delivers this Turn's user message, and with it any
   * `userPromptPrefix` the assembly produced. A continuation resumes the
   * interrupted loop without appending a message, so a prefix it renders would
   * never reach the model; a contributor that must land in context reads this
   * instead of assuming every Turn sends one.
   */
  readonly sendsUserMessage: boolean;
  /** Host-captured output requirements; no credentials or mutable Runtime configuration. */
  readonly outputContract?: {
    readonly schema?: Readonly<Record<string, unknown>>;
    readonly revisionInstruction?: string;
  };
}

// ─────────────────────────── Tool contribution ────────────────────────

/**
 * Per-turn 동적 tool 팩토리 —— `registerTool(fn)`의 구현 형태.
 * `null`을 반환하면 이번 turn에 tool을 기여하지 않는다는 뜻이고, 배열을 반환하면 같은
 * domain catalog를 한 번에 기여한다(예: 로컬 native + MCP progressive disclosure).
 */
export type RuntimeToolFactory<
  S extends TSchema = TSchema,
  TCtx extends ToolExecutionContext = ToolExecutionContext,
> = (
  ctx: ModelContextAssemblyCtx,
) => MaybePromise<RuntimeTool<S, TCtx> | readonly RuntimeTool<S, TCtx>[] | null>;

export type RuntimeToolContribution<
  S extends TSchema = TSchema,
  TCtx extends ToolExecutionContext = ToolExecutionContext,
> = RuntimeTool<S, TCtx> | RuntimeToolFactory<S, TCtx>;

// ─────────────────────────── Prompt / reminder ────────────────────────

export type PromptContributor<TContext extends ModelContextAssemblyCtx = TurnAssemblyCtx> = (
  ctx: TContext,
) => MaybePromise<string | null | undefined>;

export type SystemPromptContributor = PromptContributor<ModelContextAssemblyCtx>;
export type UserPromptContributor = PromptContributor<TurnAssemblyCtx>;

export interface Reminder {
  /**
   * Exactly one non-empty rendered `<system-reminder>...</system-reminder>`
   * block. Raw, nested (including self-closing/attributed same-name tags),
   * prefixed, suffixed, or multiple blocks are malformed.
   * The host preserves provider order and must not add another wrapper.
   */
  readonly content: string;
  /** Attach to the provider request only; never append to canonical history. */
  readonly requestOnly?: boolean;
  readonly priority?: number;
  readonly cooldownKey?: string;
}

export interface ReminderProvider {
  readonly name: string;
  compute(ctx: TurnAssemblyCtx): MaybePromise<Reminder | null | undefined>;
}

export const HOOK_NAMES = [
  'turn_start',
  'turn_end',
  'on_history_changed',
  'before_llm_call',
  'on_llm_call_prepared',
  'after_llm_call',
  'before_tool_call',
  'after_tool_call',
  'on_step_end',
] as const;

export type HookName = (typeof HOOK_NAMES)[number];

export interface TurnStartEvent {
  /** Host가 일반 사용자 입력으로 판정한 것. 자동 이어 실행, 복구, 재시도는 false. */
  readonly isOrdinaryInputTurn?: boolean;
  /**
   * 이번 턴의 입력을 사용자 본인이 작성했는지 여부: `api`, `code_review`, `channel*`, 그리고 자신의 메시지를 편집해 다시 보내는
   * `conversation-mutation`. 다른 Agent의 session send(`communication`), `cron`,
   * `background-task`, `questionnaire`는 false다 —— 이들도 평소처럼 `isOrdinaryInputTurn`을 발동하지만
   * 사용자의 기억 쓰기 승인으로 간주하면 안 된다. `api`로 다시 배치된 설문 답변은 `api`로 처리한다.
   */
  readonly isUserAuthoredInput?: boolean;
  readonly sessionId: string;
  readonly turnId: string;
  readonly agentName: string;
  readonly workspaceDir: string;
  /**
   * pi runtime history for this turn — see `TurnHistoryProjection` for shape.
   */
  readonly history: TurnHistoryProjection;
  readonly userInput: UserMessageContribution;
}

export interface TurnEndEvent {
  readonly sessionId: string;
  readonly turnId: string;
  readonly agentName: string;
  readonly workspaceDir: string;
  /** Terminal reason exposed by host; see `TurnResult` in pi-turn-runner. */
  readonly reason?: string;
}

export type ExtensionHandler<E, R = void> = (event: E, ctx: TurnAssemblyCtx) => MaybePromise<R>;

export type TurnStartHandler = ExtensionHandler<TurnStartEvent, void>;
export type TurnEndHandler = ExtensionHandler<TurnEndEvent, void>;
export type HistoryChangedHandler = ExtensionHandler<PiHistoryChangedHookInput, void>;

/**
 * Step-level handlers는 `agent-core`의 기존 hook input 타입을 reuse한다 —— 계약을 하나로 유지해
 * SPI에서 "pi가 매 step 전에 무엇을 전달하는지"를 중복 정의하지 않는다.
 */
export type BeforeLlmCallHandler = ExtensionHandler<
  PiBeforeLlmCallHookInput,
  PiBeforeLlmCallHookDecision | void | undefined
>;
/** Observation only. Core isolates failures and invokes this once per logical agent call. */
export type LlmCallPreparedHandler = ExtensionHandler<PiLlmCallPreparedHookInput, void>;
export type AfterLlmCallHandler = ExtensionHandler<
  PiAfterLlmCallHookInput,
  PiAfterLlmCallHookDecision | void | undefined
>;
/**
 * Tool hook handlers receive the immutable per-turn assembly context as a
 * third argument. The registry closes it over when adapting back to Pi's
 * two-argument hook contract, so existing two-argument handlers remain
 * source-compatible while extensions that persist artifacts can identify the
 * owning session/turn without reaching into Pi internals.
 */
export type BeforeToolCallHandler = (
  input: Parameters<PiBeforeToolCallHook>[0],
  signal: Parameters<PiBeforeToolCallHook>[1],
  ctx: TurnAssemblyCtx,
) => ReturnType<PiBeforeToolCallHook>;
export type AfterToolCallHandler = (
  input: Parameters<PiAfterToolCallHook>[0],
  signal: Parameters<PiAfterToolCallHook>[1],
  ctx: TurnAssemblyCtx,
) => ReturnType<PiAfterToolCallHook>;
export type StepEndHandler = ExtensionHandler<PiStepEndHookInput, void>;

/**
 * Event name → handler type map. Consumed by `Registry` to type its internal
 * `Record<HookName, Array<HandlerFor<K>>>` storage so read-side casts to
 * per-event handler arrays remain type-safe end-to-end. Extending
 * `HOOK_NAMES` requires adding the matching entry here — TS enforces
 * exhaustiveness via `HookHandlerMap[HookName]`.
 */
export interface HookHandlerMap {
  turn_start: TurnStartHandler;
  turn_end: TurnEndHandler;
  on_history_changed: HistoryChangedHandler;
  before_llm_call: BeforeLlmCallHandler;
  on_llm_call_prepared: LlmCallPreparedHandler;
  after_llm_call: AfterLlmCallHandler;
  before_tool_call: BeforeToolCallHandler;
  after_tool_call: AfterToolCallHandler;
  on_step_end: StepEndHandler;
}

export type HandlerFor<K extends HookName> = HookHandlerMap[K];

export interface ExtensionAPI {
  /**
   * Per-profile params merged from `ProfileOverlay.param`(문서 §4.4 line 281 / §5 line 749
   * "per-profile config, extension init에 전달할 때 읽음"). Extension은 `init`에서 읽어, 예를 들면
   * 내부 동작을 정하거나 host가 전달한 flag를 읽는다. 빈 객체면 현재 profile에 overlay가 없거나 param이 정의되지 않은 것이다.
   */
  readonly params: Readonly<Record<string, unknown>>;

  registerTool<
    S extends TSchema = TSchema,
    TCtx extends ToolExecutionContext = ToolExecutionContext,
  >(
    contribution: RuntimeToolContribution<S, TCtx>,
  ): void;

  contributeSystemPrompt(fn: SystemPromptContributor): void;
  contributeUserPromptPrefix(fn: UserPromptContributor): void;
  registerReminderProvider(provider: ReminderProvider): void;

  // Turn 수준
  on(event: 'turn_start', handler: TurnStartHandler): void;
  on(event: 'turn_end', handler: TurnEndHandler): void;
  on(event: 'on_history_changed', handler: HistoryChangedHandler): void;

  // Step 수준
  on(event: 'before_llm_call', handler: BeforeLlmCallHandler): void;
  on(event: 'on_llm_call_prepared', handler: LlmCallPreparedHandler): void;
  on(event: 'after_llm_call', handler: AfterLlmCallHandler): void;
  on(event: 'before_tool_call', handler: BeforeToolCallHandler): void;
  on(event: 'after_tool_call', handler: AfterToolCallHandler): void;
  on(event: 'on_step_end', handler: StepEndHandler): void;

  /**
   * Generic fallback overload—consumed by `wireHandlers` and any table-driven
   * caller that iterates `HOOK_NAMES`. Individual per-event overloads above
   * still apply for call sites that pass a literal event name (better error
   * messages). Type-safety is preserved by `HandlerFor<K>` throughout the
   * pipeline.
   */
  on<K extends HookName>(event: K, handler: HandlerFor<K>): void;
}

export interface AgentExtension {
  /** Open string identifier: extension sets are host/plugin-defined, not a closed enum. */
  readonly id: string;
  /** Control-plane label returned by `listExtensions`; never affects execution semantics. */
  readonly description?: string;
  init(pi: ExtensionAPI): MaybePromise<void>;
}

// ─────────────────────────── Assembly result ──────────────────────────

export interface ReminderEmission {
  readonly providerName: string;
  readonly reminder: Reminder;
}

export interface AssemblyDiagnostic {
  readonly loadedExtensions: readonly string[];
  readonly enabledExtensions: readonly string[];
  readonly disabledExtensions: readonly string[];
  readonly toolCount: number;
  readonly reminderCount: number;
}

/**
 * `PiTurnHooks`는 `agent-core`에 이미 있는 step 수준 계약을 다룬다. turn lifecycle handlers는
 * raw arrays로 두고 host가 명시적으로 가져다 쓴다. 그래서 agent-runtime은
 * `@mavis/agent-core`를 바꾸지 않고도 적용할 수 있다(문서 §11.6 마이그레이션 전략 참고).
 */
export interface AssemblyResult<TCtx extends ToolExecutionContext = ToolExecutionContext> {
  readonly systemPromptPrefix: string;
  readonly userPromptPrefix: string;
  readonly tools: readonly RuntimeTool<TSchema, TCtx>[];
  readonly hooks: PiTurnHooks;
  readonly reminders: readonly ReminderEmission[];
  readonly turnStartHandlers: readonly TurnStartHandler[];
  readonly turnEndHandlers: readonly TurnEndHandler[];
  readonly diagnostic: AssemblyDiagnostic;
}

export interface ModelContextAssemblyResult<
  TCtx extends ToolExecutionContext = ToolExecutionContext,
> {
  readonly systemPromptPrefix: string;
  readonly tools: readonly RuntimeTool<TSchema, TCtx>[];
}

export interface ModelContextAssemblySeed {
  readonly tools: readonly RuntimeTool[];
}

export interface TurnAssemblySeed extends ModelContextAssemblySeed {
  readonly userPromptPrefix: string;
}

// ─────────────────────────── Registry state view ──────────────────────

export interface ExtensionContributionStats {
  readonly tools: number;
  readonly promptContributors: number;
  readonly reminderProviders: number;
  readonly hooks: Readonly<Record<HookName, number>>;
}

export interface ExtensionState {
  readonly id: string;
  /** Human-readable control-plane metadata copied from `AgentExtension.description`. */
  readonly description?: string;
  readonly enabled: boolean;
  readonly contributions: ExtensionContributionStats;
}

export interface EnabledScope {
  readonly sessionId?: string;
}

export interface AgentRuntime {
  assembleModelContext(
    ctx: ModelContextAssemblyCtx,
    seed?: ModelContextAssemblySeed,
  ): Promise<ModelContextAssemblyResult>;
  assembleTurn(ctx: TurnAssemblyCtx, seed?: TurnAssemblySeed): Promise<AssemblyResult>;
  setEnabled(extensionId: string, enabled: boolean, scope?: EnabledScope): void;
  listExtensions(scope?: EnabledScope): ExtensionState[];
  disposeSession(sessionId: string): void;
}

// ─────────────────────────── Runtime options ──────────────────────────

export interface ProfileOverlay {
  readonly enable?: readonly string[];
  readonly disable?: readonly string[];
  readonly replace?: Readonly<Record<string, string>>;
  readonly param?: Readonly<Record<string, unknown>>;
}

export interface RuntimeOptions {
  readonly base: readonly AgentExtension[];
  readonly additions?: readonly AgentExtension[];
  readonly overlays?: Readonly<Record<string, ProfileOverlay>>;
  readonly profile?: string;
}

export type {
  PiAfterLlmCallHook,
  PiAfterLlmCallHookDecision,
  PiAfterLlmCallHookInput,
  PiAfterToolCallHook,
  PiBeforeLlmCallHook,
  PiBeforeLlmCallHookDecision,
  PiBeforeLlmCallHookInput,
  PiBeforeToolCallHook,
  PiHistoryChangedHookInput,
  PiOnHistoryChangedHook,
  PiOnStepEndHook,
  PiStepEndHookInput,
  PiTurnHooks,
};

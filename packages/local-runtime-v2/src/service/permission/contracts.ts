import type { AgentMessageProtocol } from '@mavis/agent-core/protocol/agent-message';
import type { LocalRuntimeConfig } from '../../infra/config/types.js';
import type { MetricsClient } from '../../infra/logging/metrics.js';
import type { LocalPermissionRuleStore } from './rules/rules.js';
import type {
  ExecutionPlan,
  LocalPluginHookEffectivePermissions,
  LocalPluginHookPermissionCapability,
  LocalPluginHookPermissionMutationInput,
  McpToolRuleSubject,
  PermissionBehavior,
  PermissionDecision,
  PermissionMode,
  ShellFamily,
  ToolDenialSource,
} from '@mavis/permission';
import type { LocalSessionRecord } from '../../infra/conversation/session-record.js';

export interface LocalPermissionCheckResult {
  behavior: PermissionBehavior;
  reason: string;
  /** 일반 폴백 승인에서만 Hook이 사용자를 대신해 답할 수 있다. 명시적 ask와 보안 승인에는 이 표시를 설정하지 않는다. */
  hookAutoApprovalEligible?: boolean;
  requestId?: string;
  ruleContents?: string[];
  ruleMatchers?: PermissionDecision['ruleMatchers'];
  toolInput?: string;
  toolDescription?: string;
  rewrittenInput?: Record<string, unknown>;
  /** 프로덕션 실행 게이트가 소비하는 완전한 불변 입력 계약. */
  executionPlan?: Readonly<ExecutionPlan>;
  /** 사용자 거부의 귀속은 reply 계층이 정하며, 결정 계층은 나머지 출처만 반환한다. */
  denySource?: Exclude<ToolDenialSource, 'user'>;
  /** 계측 전용: ask 판정 시점에 적용된 모드. 카드 표시 지표와 permission_check_total이 이 기준을 공유한다. */
  permissionMode?: PermissionMode;
  /** 계측 전용: ask를 만든 판정 계층. permission_check_total의 source와 같은 값이다. */
  askSource?: string;
}

export interface LocalPermissionCheckParams {
  /** Host가 해석한 실행 Shell 사실. HTTP 입력에서 복사하지 않는다. */
  trustedShellFamily?: 'posix' | 'cmd' | 'powershell';
  toolName: string;
  input: Record<string, unknown>;
  agentName?: string;
  sessionId?: string;
  permissionModeOverride?: PermissionMode;
  latestUserMessages?: AgentMessageProtocol[];
  recentMessages?: AgentMessageProtocol[];
  /** 신뢰된 owner만 제공할 수 있으며 공개 HTTP 입력에서는 읽지 않는다. */
  trustedExactWritePaths?: readonly string[];
  /**
   * Host가 내려준, 현재 Session이 소유하고 읽기만 허용되는 디렉터리. 예: 스스로 복구할 수 있는 tool-output
   * 산출물. 신뢰된 owner만 제공할 수 있으며 공개 HTTP 입력에서는 읽지 않는다.
   */
  sessionOwnedReadablePaths?: readonly string[];
  /**
   * 이번 턴에 동결된 프로젝트 추가 폴더. 프롬프트, 샌드박스와 같은 스냅샷이며 파일 도구와 Bash는 작업 디렉터리처럼 다룬다.
   * 신뢰된 owner만 제공할 수 있으며 공개 HTTP 입력에서는 읽지 않는다.
   */
  trustedAdditionalWorkingPaths?: readonly string[];
  /** Hook 재검사가 이어 쓰는 같은 호출 plan 스냅샷. 공개 도구나 HTTP 입력에서 온 것이 아니다. */
  nativeDeleteSnapshot?: boolean;
  /**
   * Host가 확인한 MCP 도구 출처. 규칙은 별도로 `(플러그인, server, tool)`로 매칭한다. 신뢰된 owner만 제공할 수 있으며
   * 공개 HTTP 입력에서는 읽지 않는다.
   */
  trustedMcpRuleSubject?: McpToolRuleSubject;
}

export interface LocalPermissionServiceDeps {
  /** Explicit host startup policy; never read from permission request input. */
  skipWindowsHardSafetyChecks?: boolean;
  pluginHookPermissionStore?: LocalPluginHookPermissionCapability;
  configGetter: () => LocalRuntimeConfig;
  ruleStore: LocalPermissionRuleStore;
  getSessionById: (sessionId: string) => Promise<LocalSessionRecord | undefined>;
  getLocalAgent: (agentName: string) => Promise<{ defaultWorkspaceDir?: string } | undefined>;
  configUpdater: (body: Record<string, unknown>) => Promise<unknown>;
  /** Explicit shell family from the host executor; never inferred from command text. */
  shellFamily?: ShellFamily;
  metricsClient?: MetricsClient;
}

/** 호출자는 권한 결정 계약에 의존하며, 구체적인 facade 클래스나 그 비공개 상태에는 의존하지 않는다. */
export interface LocalPermissionService {
  checkPermission(params: LocalPermissionCheckParams): Promise<LocalPermissionCheckResult>;
  checkPermissionRaw(
    params: LocalPermissionCheckParams,
    effectiveMode?: PermissionMode,
    effectivePolicyOwner?: 'engine' | 'core',
    resolvedPluginContext?: LocalPluginHookEffectivePermissions,
  ): Promise<LocalPermissionCheckResult>;
  /** Host가 Session 실행 Shell에 바인딩한 리졸버. Bash 권한 결정에서만 읽는다. */
  bindShellResolver(
    resolve: (sessionId: string) => Promise<'posix' | 'powershell' | undefined>,
  ): void;
  syncAcceptEditsSeed(): Promise<void>;
  runStartupAliasSeed(): Promise<void>;
  applyPluginHookPermissionUpdates(
    input: Omit<LocalPluginHookPermissionMutationInput, 'bypassAvailable'>,
  ): Promise<void>;
  clearPluginHookSessionPermissions(sessionId: string): Promise<void>;
}

export interface LocalPermissionHostHandle {
  /** TUI-only opt-out, frozen at host startup rather than read from tool/session input. */
  skipWindowsHardSafetyChecks?: boolean;
  pluginHookPermissionStore?: LocalPluginHookPermissionCapability;
  configGetter: () => LocalRuntimeConfig;
  permissionRules: LocalPermissionRuleStore;
  getSessionById: (sessionId: string) => Promise<LocalSessionRecord | undefined>;
  agentRoutes: {
    getLocalAgent: (agentName: string) => Promise<{ defaultWorkspaceDir?: string } | undefined>;
  };
  configUpdater: (body: Record<string, unknown>) => Promise<unknown>;
  shellFamily?: ShellFamily;
  metricsClient?: MetricsClient;
}

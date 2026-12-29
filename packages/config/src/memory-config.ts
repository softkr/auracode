import {
  explicitMemoryVersion,
  isMemoryV2Enabled,
  type MemoryVersionConfig,
} from '@mavis/shared/memory-version';

export { isMemoryV2Enabled } from '@mavis/shared/memory-version';

export interface DailyDigestConfig {
  /**
   * Generate daily digest files under `<dataDir>/agents/<name>/daily/`.
   *
   * This only gates digest generation and daily TTL archival. It does NOT
   * disable the scheduler itself: session-level fallback re-prompts and
   * memory-tracking cleanup continue to run.
   *
   * Default: false.
   */
  enabled: boolean;
}

export interface MemoryConfig {
  /** V1 모드에서 Agent별로 이전 버전 회상을 끈다. V2가 넘겨받은 뒤에는 모두 비활성화된다. */
  legacyRecallDisabledAgents?: Record<string, boolean>;
  /**
   * Master switch for desktop memory behavior.
   *
   * When false, the desktop daemon/plugin stop injecting memory, showing
   * memory reminders, auto-generating/cleaning memory, and accepting memory
   * writes through Aura APIs. Existing files are preserved and read/search
   * remains available for inspection.
   *
   * 새로 설치한 관리형 Desktop / TUI는 false를 명시적으로 쓰고, 기존 설정에 필드가 없으면 true로 되돌린다.
   */
  enabled: boolean;
  /** 버전 선택. 해석 진입점은 항상 채우며 이전 호출자는 생략할 수 있다. 전체 스위치를 꺼도 선택은 유지한다. */
  v2_enabled?: boolean;
  /**
   * Opt-in hot-path reminder that asks the main agent to evaluate durable memory.
   *
   * Default: false.
   */
  proactive: boolean;
  dailyDigest: DailyDigestConfig;
  v2: MemoryV2Config;
}

/** 추출과 정리에 허용되는 추론 강도 단계(설계 §2.3). */
export type MemoryReasoningEffort = 'low' | 'medium' | 'high';

export interface MemoryV2Config {
  /** @deprecated 이전 버전 선택 필드. 새로 쓸 때는 memory.v2_enabled를 사용한다. */
  enabled?: boolean;
  /** 전체 로컬 실행 로그. <dataDir>/memories/logs/에 기록하며 기본은 꺼짐. */
  detailedLoggingEnabled: boolean;
  /** capture와 consolidation을 제어한다. V2가 넘겨받은 뒤 독립적으로 일시 중지할 수 있다. */
  writeEnabled: boolean;
  /** 회상 읽기를 제어한다. 쓰기와 별개로 끌 수 있다. */
  recallEnabled: boolean;
  /** 실행 중인 기존 세션이 얼마나 유휴 상태여야 추출을 허용하는지. 세션 내용이 마지막으로 바뀐 시각으로 판정한다. */
  eligibleSessionIdleMs: number;
  /** 추출 한 번에 모델로 보내는 History token 예산. 완전한 Turn group 단위로 최신부터 과거 순으로 자른다. */
  maxCaptureInputTokens: number;
  /** 세션 기억 문서 하나의 바이트 상한. 모델 반환이 넘으면 잘못된 출력으로 판정하며 잘라내지 않는다. */
  maxSessionDocBytes: number;
  /** 단일 scope에서 정리에 참여하는 Session 수 상한. */
  maxSelectedSessions: number;
  /** 정리 한 번에 모델로 보내는 token 상한. */
  maxConsolidationInputTokens: number;
  /** MEMORY.md 출력 상한이자 search 한 번의 선형 스캔 비용 상한. */
  maxMemoryMarkdownBytes: number;
  /** 생성된 요약을 쓰기 전의 o200k_base token 상한. 읽기 측은 전체를 주입한다. */
  maxSummaryInjectionTokens: number;
  /** 추출을 깨울 때마다 최대로 실행하는 모델 추출 수. unchanged 단락은 세지 않는다(설계 §2.3). */
  maxCaptureSessionsPerWake: number;
  /** 한 배치에서 동시에 실행하는 추출 작업의 최대 수. 실제 동시성은 점유 상한의 제약도 받는다. */
  maxCaptureConcurrency: number;
  /** 후보 연령 범위(일). updatedAtMs가 범위를 벗어난 이전 세션은 후보에서 빠진다. */
  eligibleSessionMaxAgeDays: number;
  /** 같은 source revision의 모델 시도 상한. 소진하면 retry-exhausted 최종 상태가 되고, 새 revision에서 초기화된다. */
  maxCaptureAttemptsPerRevision: number;
  /** 추출 실패 후 가장 빠른 재시도 간격. 실패 집계는 영속화되며 재시작해도 0이 되지 않는다. */
  captureFailureBackoffMs: number;
  /** 정리 성공 후 쿨다운: 마지막 성공 이후 이 값보다 짧으면 정기 재구성을 건너뛴다. 거버넌스 수렴과 첫 발행은 예외다. */
  publicationCooldownMs: number;
  /** Optional five-field cron window for starting consolidation, in local time; unset disables it. */
  consolidationCron: string | undefined;
  /**
   * Stage Two 정리 agent가 한 번 실행될 때의 물리 모델 요청 수 상한: 컨텍스트 압축 요청과 업스트림 재시도도 포함한다.
   * 소진하면 전체가 실패하고 작업 디렉터리를 버린다(설계 §5.4). 설정 이름은 예전 이름을 유지해 이미 지정한 값을 잃지 않는다.
   */
  maxConsolidationAgentTurns: number;
  /** 호환 필드: 이전 설정의 추출 모델. consolidationModel이 없을 때만 기억 모델로 쓴다. 계약에 포함되지 않는다. */
  captureModel: string | undefined;
  /** 추출의 추론 강도. 계약에 포함되지 않는다. */
  captureReasoningEffort: MemoryReasoningEffort;
  /** 기억 모델: 추출, 정리, 마이그레이션이 공유한다. undefined이면 captureModel로, 그다음 런타임 기본 모델로 되돌린다. 계약에 포함되지 않는다. */
  consolidationModel: string | undefined;
  /** 정리의 추론 강도. 계약에 포함되지 않는다. */
  consolidationReasoningEffort: MemoryReasoningEffort;
  /** 보존 기간(일). last_used_at_ms ?? captured_at_ms로 판단한다. */
  retentionDays: number;
}

/**
 * Memory V2 기능 파라미터의 기본 생략값. 설계 §2.3과 동기화한다. 생성과 사용은 여기서 꺼져 있다: 도메인 서비스가 직접 조립할 때
 * (`resolveMemoryV2Config`)는 명시적으로 켜는 의미를 따른다. 앱이 설정을 해석할 때의 생략값은 config.ts의 `DEFAULTS.memory` 참고:
 * 모든 채널에서 기본은 V2이며 생성과 사용이 켜져 있다.
 */
export const MEMORY_V2_DEFAULTS: Readonly<MemoryV2Config> = {
  enabled: false,
  detailedLoggingEnabled: false,
  writeEnabled: false,
  recallEnabled: false,
  eligibleSessionIdleMs: 6 * 60 * 60 * 1000,
  maxCaptureInputTokens: 64_000,
  maxSessionDocBytes: 64 * 1024,
  maxSelectedSessions: 256,
  maxConsolidationInputTokens: 256_000,
  maxMemoryMarkdownBytes: 2 * 1024 * 1024,
  maxSummaryInjectionTokens: 2_500,
  maxCaptureSessionsPerWake: 6,
  maxCaptureConcurrency: 2,
  eligibleSessionMaxAgeDays: 30,
  maxCaptureAttemptsPerRevision: 3,
  captureFailureBackoffMs: 60 * 60 * 1000,
  publicationCooldownMs: 6 * 60 * 60 * 1000,
  consolidationCron: undefined,
  maxConsolidationAgentTurns: 128,
  captureModel: undefined,
  captureReasoningEffort: 'low',
  consolidationModel: undefined,
  consolidationReasoningEffort: 'medium',
  retentionDays: 90,
};

// ── Memory config parsing ──────────────────────────────────────

/**
 * V2를 명시적으로 선택하고 생성과 사용을 모두 끈 필드. 새 설치, 업그레이드 전에 이전 버전 기억을 꺼 둔 경우의 마이그레이션, 최저 등급 계정의 비활성화가 모두 이 묶음을 쓴다.
 * 버전을 쓰지 않아도 기본은 V2지만, 생략값에 의존하지 않도록 여기서는 버전을 명시한다.
 */
const MEMORY_V2_OFF = {
  v2_enabled: true,
  v2: { writeEnabled: false, recallEnabled: false },
} as const;

/** 같은 필드 묶음을 `updateConfig`의 점 경로 패치로 쓴 것. Runtime이 설정을 쓸 때 사용한다. */
export function memoryV2OffConfigUpdates(): Record<string, boolean> {
  const updates: Record<string, boolean> = { 'memory.v2_enabled': MEMORY_V2_OFF.v2_enabled };
  for (const [key, value] of Object.entries(MEMORY_V2_OFF.v2)) updates[`memory.v2.${key}`] = value;
  return updates;
}

/** 새 설치가 쓰는 기억 설정: 이전 버전의 전체 스위치를 끄고 `MEMORY_V2_OFF`를 쓴다. */
export function freshInstallMemoryConfig(): Record<string, unknown> {
  return { enabled: false, v2_enabled: MEMORY_V2_OFF.v2_enabled, v2: { ...MEMORY_V2_OFF.v2 } };
}

/**
 * 업그레이드 전에 이전 버전 기억을 껐고(`memory.enabled: false`) 버전을 선택한 적도 없는 경우(`explicitMemoryVersion`이
 * undefined). V2로 전환한 뒤에도 이런 설정은 꺼진 상태를 유지한다. 해석과 디스크 쓰기 마이그레이션이 이 판단을 공유한다.
 */
function isLegacyOffWithoutVersion(memoryObj: Record<string, unknown>): boolean {
  return memoryObj.enabled === false && explicitMemoryVersion(memoryObj) === undefined;
}

/**
 * 업그레이드 전에 이전 버전 기억을 껐고 버전을 선택한 적도 없는 설정은 V2로 전환한 뒤에도 꺼진 상태를 유지한다: V2를 명시적으로 선택하고 생성과 사용을 끔으로 쓴다.
 * `v2`가 객체가 아니면 잘못된 값이므로 똑같이 빈 객체로 보고 덮어쓴다. 쓰고 나면 설정에 명시적 버전이 생겨 조건이 더 이상 성립하지 않으므로 한 번만 적용된다.
 * 반환값은 `raw`가 수정되었는지를 나타낸다.
 */
export function migrateLegacyMemoryOffToV2(raw: Record<string, unknown>): boolean {
  const memoryObj = plainObject(raw.memory);
  if (!memoryObj || !isLegacyOffWithoutVersion(memoryObj)) return false;
  memoryObj.v2_enabled = MEMORY_V2_OFF.v2_enabled;
  memoryObj.v2 = { ...(plainObject(memoryObj.v2) ?? {}), ...MEMORY_V2_OFF.v2 };
  return true;
}

export function parseMemoryConfig(
  raw: Record<string, unknown>,
  memoryDefaults: MemoryConfig,
): MemoryConfig {
  const memoryObj = plainObject(raw.memory) ?? {};
  const dailyDigestObj = plainObject(memoryObj.dailyDigest) ?? {};
  const v2Obj = plainObject(memoryObj.v2) ?? {};
  // 이전 버전 기억이 꺼져 있고 버전을 선택한 적이 없는 경우: 해석 시 생성과 사용도 기본으로 꺼서, 디스크 쓰기 마이그레이션이 실패하거나 외부 설정 파일이어도 생략값 때문에 켜지지 않게 한다.
  const defaults = isLegacyOffWithoutVersion(memoryObj)
    ? { ...memoryDefaults.v2, ...MEMORY_V2_OFF.v2 }
    : memoryDefaults.v2;

  const disabledAgents = memoryObj.legacyRecallDisabledAgents;
  return {
    legacyRecallDisabledAgents:
      disabledAgents && typeof disabledAgents === 'object' && !Array.isArray(disabledAgents)
        ? Object.fromEntries(
            Object.entries(disabledAgents).filter(([, value]) => typeof value === 'boolean'),
          )
        : {},
    enabled: typeof memoryObj.enabled === 'boolean' ? memoryObj.enabled : memoryDefaults.enabled,
    proactive:
      typeof memoryObj.proactive === 'boolean' ? memoryObj.proactive : memoryDefaults.proactive,
    dailyDigest: {
      enabled:
        typeof dailyDigestObj.enabled === 'boolean'
          ? dailyDigestObj.enabled
          : memoryDefaults.dailyDigest.enabled,
    },
    // 버전은 설정 자체의 선택만 인정한다. 없으면 기본 버전을 쓰며, 모든 채널이 V2다.
    v2_enabled: explicitMemoryVersion(memoryObj) ?? isMemoryV2Enabled(memoryDefaults),
    v2: {
      ...(typeof v2Obj.enabled === 'boolean' ? { enabled: v2Obj.enabled } : {}),
      detailedLoggingEnabled: booleanOr(
        v2Obj.detailedLoggingEnabled,
        defaults.detailedLoggingEnabled,
      ),
      writeEnabled: booleanOr(v2Obj.writeEnabled, defaults.writeEnabled),
      recallEnabled: booleanOr(v2Obj.recallEnabled, defaults.recallEnabled),
      eligibleSessionIdleMs: positiveIntegerOr(
        v2Obj.eligibleSessionIdleMs,
        defaults.eligibleSessionIdleMs,
      ),
      maxCaptureInputTokens: positiveIntegerOr(
        v2Obj.maxCaptureInputTokens,
        defaults.maxCaptureInputTokens,
      ),
      maxSessionDocBytes: positiveIntegerOr(v2Obj.maxSessionDocBytes, defaults.maxSessionDocBytes),
      maxSelectedSessions: positiveIntegerOr(
        v2Obj.maxSelectedSessions,
        defaults.maxSelectedSessions,
      ),
      maxConsolidationInputTokens: positiveIntegerOr(
        v2Obj.maxConsolidationInputTokens,
        defaults.maxConsolidationInputTokens,
      ),
      maxMemoryMarkdownBytes: positiveIntegerOr(
        v2Obj.maxMemoryMarkdownBytes,
        defaults.maxMemoryMarkdownBytes,
      ),
      maxSummaryInjectionTokens: positiveIntegerOr(
        v2Obj.maxSummaryInjectionTokens,
        defaults.maxSummaryInjectionTokens,
      ),
      maxCaptureSessionsPerWake: positiveIntegerOr(
        v2Obj.maxCaptureSessionsPerWake,
        defaults.maxCaptureSessionsPerWake,
      ),
      maxCaptureConcurrency: positiveIntegerOr(
        v2Obj.maxCaptureConcurrency,
        defaults.maxCaptureConcurrency,
      ),
      eligibleSessionMaxAgeDays: positiveIntegerOr(
        v2Obj.eligibleSessionMaxAgeDays,
        defaults.eligibleSessionMaxAgeDays,
      ),
      maxCaptureAttemptsPerRevision: positiveIntegerOr(
        v2Obj.maxCaptureAttemptsPerRevision,
        defaults.maxCaptureAttemptsPerRevision,
      ),
      captureFailureBackoffMs: positiveIntegerOr(
        v2Obj.captureFailureBackoffMs,
        defaults.captureFailureBackoffMs,
      ),
      publicationCooldownMs: positiveIntegerOr(
        v2Obj.publicationCooldownMs,
        defaults.publicationCooldownMs,
      ),
      consolidationCron:
        typeof v2Obj.consolidationCron === 'string'
          ? v2Obj.consolidationCron.trim() || undefined
          : defaults.consolidationCron,
      maxConsolidationAgentTurns: positiveIntegerOr(
        v2Obj.maxConsolidationAgentTurns,
        defaults.maxConsolidationAgentTurns,
      ),
      captureModel: modelNameOr(v2Obj.captureModel, defaults.captureModel),
      captureReasoningEffort: reasoningEffortOr(
        v2Obj.captureReasoningEffort,
        defaults.captureReasoningEffort,
      ),
      consolidationModel: modelNameOr(v2Obj.consolidationModel, defaults.consolidationModel),
      consolidationReasoningEffort: reasoningEffortOr(
        v2Obj.consolidationReasoningEffort,
        defaults.consolidationReasoningEffort,
      ),
      retentionDays: positiveIntegerOr(v2Obj.retentionDays, defaults.retentionDays),
    },
  };
}

function plainObject(value: unknown): Record<string, unknown> | undefined {
  return value != null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function booleanOr(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function positiveIntegerOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : fallback;
}

function modelNameOr(value: unknown, fallback: string | undefined): string | undefined {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : fallback;
}

function reasoningEffortOr(value: unknown, fallback: MemoryReasoningEffort): MemoryReasoningEffort {
  return value === 'low' || value === 'medium' || value === 'high' ? value : fallback;
}

/** V2가 넘겨받은 뒤에는 이전 Agent 기억이 회상에서 빠진다. */
export function isLegacyMemoryRecallEnabled(
  memory:
    | (MemoryVersionConfig & {
        enabled?: boolean;
        legacyRecallDisabledAgents?: Readonly<Record<string, boolean>>;
      })
    | undefined,
  agentName: string,
): boolean {
  return (
    !isMemoryV2Enabled(memory) &&
    memory?.enabled !== false &&
    memory?.legacyRecallDisabledAgents?.[agentName] !== true
  );
}

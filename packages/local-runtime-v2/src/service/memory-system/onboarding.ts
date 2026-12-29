/**
 * Memory V2 활성화 안내의 완료 기록과 표시 판정(memory-v2-design.md §8 머리글).
 *
 * 기록은 dataDir 안 SQLite의 공유 KV 테이블에 저장해 profile별로 격리한다. 이 모듈이 해당 key의 유일한
 * 읽기/쓰기 주체다. 안내가 필요한지는 여기에서 판정한다: 완료 기록이 있거나 전역 범위에 이미 V2 기억이 있으면 건너뛰어,
 * 안내를 반복할 때 「모두 더는 추출하지 않음」의 Reset이 쌓인 기억을 지우는 일을 막는다. Desktop은
 * `writeEnabled` 스위치만 덧씌운다.
 */
import type { AppDb } from '../../infra/db/client.js';
import { readPreferenceValue, upsertPreferenceValue } from '../../infra/db/preference-values.js';
import {
  GLOBAL_SCOPE_KEY,
  type MemoryOnboarding,
  type MemoryOnboardingBackfillChoice,
  type MemoryOnboardingCompleteResult,
  type MemoryOnboardingLegacyChoice,
  type MemoryOnboardingRecord,
  type MemoryOnboardingState,
  type MemoryStateRepository,
} from './contracts.js';

const ONBOARDING_RECORD_KEY = 'memoryV2.onboarding';

const LEGACY_CHOICES: readonly MemoryOnboardingLegacyChoice[] = [
  'migrate',
  'abandon',
  'none-detected',
];
const BACKFILL_CHOICES: readonly MemoryOnboardingBackfillChoice[] = ['extract', 'reset'];

type MemoryPresenceReader = Pick<MemoryStateRepository, 'getScope' | 'hasSessionStates'>;

export class MemoryOnboardingStore implements MemoryOnboarding {
  constructor(
    private readonly db: AppDb,
    private readonly repository: MemoryPresenceReader,
    private readonly nowMs: () => number,
  ) {}

  async inspect(): Promise<MemoryOnboardingState> {
    const record = parseRecord(readPreferenceValue(this.db, ONBOARDING_RECORD_KEY));
    if (record) return { record, needsOnboarding: false };
    return { record: undefined, needsOnboarding: !(await this.hasExistingMemory()) };
  }

  async complete(input: {
    readonly legacyChoice: string;
    readonly backfillChoice: string;
    readonly legacyMigrationResetEpoch?: number;
  }): Promise<MemoryOnboardingCompleteResult> {
    const legacyChoice = pick(LEGACY_CHOICES, input.legacyChoice);
    const backfillChoice = pick(BACKFILL_CHOICES, input.backfillChoice);
    if (!legacyChoice || !backfillChoice) return { status: 'invalid-query' };
    // 클라이언트 시간 초과 후 재시도하면 서버가 이미 기록을 썼을 수 있다. 그대로 반환하며 기존 마이그레이션 진행 상황을 지우지 않는다.
    const existing = parseRecord(readPreferenceValue(this.db, ONBOARDING_RECORD_KEY));
    if (existing) return { status: 'completed', record: existing };
    const record: MemoryOnboardingRecord = {
      completedAtMs: this.nowMs(),
      legacyChoice,
      backfillChoice,
      // 빈 진행 배열은 조용한 마이그레이션 요청을 표시하며, 이전 버전의 "수락한 뒤에야 migrate를 쓰는" 완료 기록과 구분된다.
      ...(legacyChoice === 'migrate'
        ? {
            migratedLegacySessionIds: [],
            ...(input.legacyMigrationResetEpoch === undefined
              ? {}
              : { legacyMigrationResetEpoch: input.legacyMigrationResetEpoch }),
          }
        : {}),
    };
    upsertPreferenceValue(this.db, ONBOARDING_RECORD_KEY, record);
    return { status: 'completed', record };
  }

  /** 동기 읽기-수정-쓰기: better-sqlite3 호출은 이벤트 루프를 양보하지 않으므로 병렬 마이그레이션의 등록이 서로 덮어쓰지 않는다. */
  markLegacySessionMigrated(sessionId: string): void {
    const record = parseRecord(readPreferenceValue(this.db, ONBOARDING_RECORD_KEY));
    const migrated = record?.migratedLegacySessionIds;
    if (!record || !migrated || migrated.includes(sessionId)) return;
    upsertPreferenceValue(this.db, ONBOARDING_RECORD_KEY, {
      ...record,
      migratedLegacySessionIds: [...migrated, sessionId],
    });
  }

  markLegacySessionAbandoned(sessionId: string): void {
    const record = parseRecord(readPreferenceValue(this.db, ONBOARDING_RECORD_KEY));
    if (!record?.migratedLegacySessionIds) return;
    const abandoned = record.abandonedLegacySessionIds ?? [];
    if (abandoned.includes(sessionId)) return;
    upsertPreferenceValue(this.db, ONBOARDING_RECORD_KEY, {
      ...record,
      abandonedLegacySessionIds: [...abandoned, sessionId],
    });
  }

  markLegacyRecallDisabled(): void {
    const record = parseRecord(readPreferenceValue(this.db, ONBOARDING_RECORD_KEY));
    if (!record || record.legacyRecallDisabled) return;
    upsertPreferenceValue(this.db, ONBOARDING_RECORD_KEY, {
      ...record,
      legacyRecallDisabled: true,
    });
  }

  /** 세션 상태 행, 정리된 산출물, Reset 실행 이력 중 하나라도 있으면 V2가 이미 동작한 것이다. */
  private async hasExistingMemory(): Promise<boolean> {
    const scope = await this.repository.getScope(GLOBAL_SCOPE_KEY);
    if (scope && (scope.resetEpoch > 0 || scope.consolidatedDigest !== undefined)) return true;
    return this.repository.hasSessionStates(GLOBAL_SCOPE_KEY);
  }
}

function pick<T extends string>(choices: readonly T[], value: unknown): T | undefined {
  return choices.find((choice) => choice === value);
}

function parseRecord(value: unknown): MemoryOnboardingRecord | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const raw = value as Record<string, unknown>;
  const legacyChoice = pick(LEGACY_CHOICES, raw.legacyChoice);
  const backfillChoice = pick(BACKFILL_CHOICES, raw.backfillChoice);
  if (typeof raw.completedAtMs !== 'number' || !Number.isFinite(raw.completedAtMs)) {
    return undefined;
  }
  if (!legacyChoice || !backfillChoice) return undefined;
  return { completedAtMs: raw.completedAtMs, legacyChoice, backfillChoice, ...migrationState(raw) };
}

/** 조용한 마이그레이션의 진행과 마무리 상태. 없는 필드는 기록에 넣지 않으며, 이전 버전 기록은 이것으로 새 버전과 구분된다. */
function migrationState(
  raw: Record<string, unknown>,
): Omit<MemoryOnboardingRecord, 'completedAtMs' | 'legacyChoice' | 'backfillChoice'> {
  const migrated = stringArray(raw.migratedLegacySessionIds);
  const abandoned = stringArray(raw.abandonedLegacySessionIds);
  const epoch = raw.legacyMigrationResetEpoch;
  return {
    ...(migrated ? { migratedLegacySessionIds: migrated } : {}),
    ...(abandoned ? { abandonedLegacySessionIds: abandoned } : {}),
    ...(raw.legacyRecallDisabled === true ? { legacyRecallDisabled: true as const } : {}),
    ...(typeof epoch === 'number' && Number.isInteger(epoch)
      ? { legacyMigrationResetEpoch: epoch }
      : {}),
  };
}

function stringArray(value: unknown): string[] | undefined {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : undefined;
}

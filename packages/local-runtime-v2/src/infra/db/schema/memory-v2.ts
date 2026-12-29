import { asc, desc, sql } from 'drizzle-orm';
import { check, index, integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const memoryV2Scopes = sqliteTable(
  'local_runtime_v2_memory_scopes',
  {
    // 항상 'global'(설계 §2.2). 컬럼과 기본 키 형태는 나중에 다시 파티션할 여지를 두기 위해 유지한다.
    scopeKey: text('scope_key').primaryKey(),
    resetEpoch: integer('reset_epoch').notNull().default(0),
    resetAtMs: integer('reset_at_ms').notNull().default(0),
    consolidatedDigest: text('consolidated_digest'),
    lastConsolidatedAtMs: integer('last_consolidated_at_ms'),
    createdAtMs: integer('created_at_ms').notNull(),
    updatedAtMs: integer('updated_at_ms').notNull(),
    governanceRevision: integer('governance_revision').notNull().default(0),
    consolidatedGovernanceRevision: integer('consolidated_governance_revision')
      .notNull()
      .default(0),
  },
  (table) => [
    check('local_runtime_v2_memory_scopes_reset_epoch_check', sql`${table.resetEpoch} >= 0`),
    check('local_runtime_v2_memory_scopes_reset_at_ms_check', sql`${table.resetAtMs} >= 0`),
  ],
);

export const memoryV2SessionStates = sqliteTable(
  'local_runtime_v2_memory_session_states',
  {
    scopeKey: text('scope_key')
      .notNull()
      .references(() => memoryV2Scopes.scopeKey, { onDelete: 'cascade' }),
    sessionId: text('session_id').notNull(),
    sessionCreatedAtMs: integer('session_created_at_ms').notNull(),
    sourceRevision: text('source_revision').notNull(),
    sourceDigest: text('source_digest').notNull(),
    captureContractId: text('capture_contract_id').notNull(),
    // 세션 기억 문서를 §6.2에 따라 물질화한 미러 내용의 지문. inputDigest에 참여하고 미러 재물질화가 필요한지 감지하는 데 쓴다.
    outputDigest: text('output_digest').notNull(),
    // 세션 기억 문서 본문(§6.2, frontmatter 제외). NULL은 정상적인 빈 결과이거나 제외된 것으로, 선택 집합에 들어가지 않는다.
    content: text('content'),
    // 망각 규칙 전문. NULL은 규칙이 없다는 뜻이다. Reset이나 세션 삭제로만 지워진다(§5.8).
    forgetRules: text('forget_rules'),
    // 주석 메타데이터(§2.2): 미러 frontmatter에 기록하며 §6.4 보충 물질화가 바이트 단위로 복원할 때 쓴다. NULL은 주석이 없다는 뜻이다.
    agentName: text('agent_name'),
    projectName: text('project_name'),
    workspaceDir: text('workspace_dir'),
    capturedAtMs: integer('captured_at_ms').notNull(),
    lastUsedAtMs: integer('last_used_at_ms'),
    exclusionReason: text('exclusion_reason'),
    createdAtMs: integer('created_at_ms').notNull(),
    updatedAtMs: integer('updated_at_ms').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.scopeKey, table.sessionId] }),
    check(
      'local_runtime_v2_memory_session_states_last_used_check',
      sql`${table.lastUsedAtMs} IS NULL OR ${table.lastUsedAtMs} >= 0`,
    ),
    index('idx_local_runtime_v2_memory_session_states_selection').on(
      table.scopeKey,
      table.exclusionReason,
      desc(table.lastUsedAtMs),
      desc(table.capturedAtMs),
      asc(table.sessionId),
    ),
  ],
);

export const memoryV2CaptureAttempts = sqliteTable(
  'local_runtime_v2_memory_capture_attempts',
  {
    scopeKey: text('scope_key')
      .notNull()
      .references(() => memoryV2Scopes.scopeKey, { onDelete: 'cascade' }),
    sessionId: text('session_id').notNull(),
    // 집계에 묶인 출처 리비전. revision이 바뀌면 카운트를 초기화한다(§6.1).
    sourceRevision: text('source_revision').notNull(),
    attempts: integer('attempts').notNull(),
    lastReason: text('last_reason'),
    // 재시도할 수 있는 가장 이른 시각. 만료 자체로는 깨우지 않는다(§2.3).
    retryAtMs: integer('retry_at_ms').notNull(),
    updatedAtMs: integer('updated_at_ms').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.scopeKey, table.sessionId] }),
    check('local_runtime_v2_memory_capture_attempts_attempts_check', sql`${table.attempts} >= 1`),
  ],
);

export const memoryV2BaselineFiles = sqliteTable(
  'local_runtime_v2_memory_baseline_files',
  {
    scopeKey: text('scope_key')
      .notNull()
      .references(() => memoryV2Scopes.scopeKey, { onDelete: 'cascade' }),
    // 'MEMORY.md', 'memory_summary.md' 또는 'sessions/<sessionId>.md'
    fileName: text('file_name').notNull(),
    // 마지막으로 정리에 성공했을 때의 해당 파일 전체 내용. 완료 표시와 같은 트랜잭션에서 통째로 교체한다(§5.6).
    content: text('content').notNull(),
    updatedAtMs: integer('updated_at_ms').notNull(),
  },
  (table) => [primaryKey({ columns: [table.scopeKey, table.fileName] })],
);

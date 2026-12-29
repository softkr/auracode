import type { MigrationDatabase, MigrationEntry } from './migrate.js';

/** Bunny 독립 DB의 마이그레이션 기록 테이블. 메인 DB의 `local_runtime_v2_schema_migrations`와 분리한다. */
export const BUNNY_STORE_MIGRATION_HISTORY_TABLE = 'bunny_schema_migrations';

/** Bunny 독립 DB v1: 공간, 공간 세션, 기억 커서, 설정. */
const createBunnyStore: MigrationEntry = {
  version: 1,
  name: 'create_bunny_store',
  up: `
    CREATE TABLE IF NOT EXISTS local_runtime_task_spaces (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      color TEXT NOT NULL,
      objective TEXT NOT NULL DEFAULT '',
      context_json TEXT NOT NULL DEFAULT '[]',
      projects_json TEXT NOT NULL DEFAULT '[]',
      created_at_ms INTEGER NOT NULL,
      updated_at_ms INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS local_runtime_task_space_sessions (
      session_id TEXT PRIMARY KEY NOT NULL,
      space_id TEXT NOT NULL REFERENCES local_runtime_task_spaces(id) ON DELETE CASCADE,
      created_at_ms INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_task_space_sessions_space
      ON local_runtime_task_space_sessions(space_id);
    CREATE TABLE IF NOT EXISTS local_runtime_bunny_memory_cursors (
      session_id TEXT PRIMARY KEY NOT NULL,
      through_row_id INTEGER NOT NULL,
      updated_at_ms INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS bunny_settings (
      key TEXT PRIMARY KEY NOT NULL,
      value_json TEXT NOT NULL
    );
  `,
};

/**
 * Bunny 독립 DB v2: 배정된 작업과 이벤트. 세션은 메인 DB에 있으므로 세션을 가리키는 외래 키는 두지 않는다. 이벤트에서 작업으로 가는 외래 키는
 * 같은 DB 안에 있어 연쇄 삭제를 유지한다.
 */
const createAssignmentTasks: MigrationEntry = {
  version: 2,
  name: 'create_assignment_tasks',
  up: `
    CREATE TABLE IF NOT EXISTS local_runtime_assignment_tasks (
      task_id TEXT PRIMARY KEY NOT NULL,
      session_id TEXT NOT NULL,
      assigner_session_id TEXT NOT NULL,
      assigner_agent_name TEXT NOT NULL,
      assigner_was_root INTEGER,
      via TEXT NOT NULL,
      depth INTEGER NOT NULL,
      report_back INTEGER NOT NULL,
      assigned_at_ms INTEGER NOT NULL,
      goal TEXT,
      done_when_json TEXT,
      user_words TEXT,
      request_id TEXT,
      request_assigner_session_id TEXT,
      pending_start_content TEXT,
      pending_start_queued_at_ms INTEGER,
      completion_state TEXT,
      completion_by TEXT,
      completion_at_ms INTEGER,
      completion_summary TEXT,
      review_session_id TEXT,
      review_turn_id TEXT,
      review_report_key TEXT,
      review_summary TEXT,
      last_reported_key TEXT,
      revision INTEGER NOT NULL DEFAULT 0,
      created_at_ms INTEGER NOT NULL,
      updated_at_ms INTEGER NOT NULL,
      CONSTRAINT assignment_tasks_identity CHECK (
        length(trim(task_id)) > 0 AND length(trim(session_id)) > 0
      ),
      CONSTRAINT assignment_tasks_depth CHECK (depth >= 1),
      CONSTRAINT assignment_tasks_flags CHECK (
        report_back IN (0, 1) AND (assigner_was_root IS NULL OR assigner_was_root IN (0, 1))
      ),
      CONSTRAINT assignment_tasks_done_when CHECK (
        done_when_json IS NULL OR (json_valid(done_when_json) AND json_type(done_when_json) = 'array')
      ),
      CONSTRAINT assignment_tasks_pending_start CHECK (
        (pending_start_content IS NULL) = (pending_start_queued_at_ms IS NULL)
      ),
      CONSTRAINT assignment_tasks_completion CHECK (
        (completion_state IS NULL AND completion_by IS NULL AND completion_at_ms IS NULL AND completion_summary IS NULL)
        OR (completion_state IS NOT NULL AND completion_by IS NOT NULL AND completion_at_ms IS NOT NULL)
      ),
      CONSTRAINT assignment_tasks_review CHECK (
        (review_session_id IS NULL AND review_turn_id IS NULL AND review_report_key IS NULL AND review_summary IS NULL)
        OR (review_session_id IS NOT NULL AND review_turn_id IS NOT NULL AND review_report_key IS NOT NULL AND review_summary IS NOT NULL)
      ),
      CONSTRAINT assignment_tasks_timestamps CHECK (
        revision >= 0 AND created_at_ms >= 0 AND updated_at_ms >= created_at_ms
      )
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_assignment_tasks_session
      ON local_runtime_assignment_tasks(session_id);
    CREATE INDEX IF NOT EXISTS idx_assignment_tasks_assigner_agent
      ON local_runtime_assignment_tasks(assigner_agent_name, assigned_at_ms);
    CREATE INDEX IF NOT EXISTS idx_assignment_tasks_assigner_session
      ON local_runtime_assignment_tasks(assigner_session_id);
    CREATE INDEX IF NOT EXISTS idx_assignment_tasks_review
      ON local_runtime_assignment_tasks(review_session_id) WHERE review_session_id IS NOT NULL;
    CREATE INDEX IF NOT EXISTS idx_assignment_tasks_pending
      ON local_runtime_assignment_tasks(pending_start_queued_at_ms)
      WHERE pending_start_queued_at_ms IS NOT NULL;
    CREATE INDEX IF NOT EXISTS idx_assignment_tasks_request
      ON local_runtime_assignment_tasks(request_assigner_session_id, request_id)
      WHERE request_id IS NOT NULL;

    CREATE TABLE IF NOT EXISTS local_runtime_assignment_task_events (
      seq INTEGER PRIMARY KEY AUTOINCREMENT,
      task_id TEXT NOT NULL REFERENCES local_runtime_assignment_tasks(task_id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      dedupe_key TEXT,
      created_at_ms INTEGER NOT NULL,
      CONSTRAINT assignment_task_events_identity CHECK (
        length(trim(task_id)) > 0 AND length(trim(type)) > 0
        AND (dedupe_key IS NULL OR length(trim(dedupe_key)) > 0)
      ),
      CONSTRAINT assignment_task_events_payload CHECK (
        json_valid(payload_json) AND json_type(payload_json) = 'object'
      ),
      CONSTRAINT assignment_task_events_timestamp CHECK (created_at_ms >= 0)
    );
    CREATE INDEX IF NOT EXISTS idx_assignment_task_events_task
      ON local_runtime_assignment_task_events(task_id, seq);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_assignment_task_events_dedupe
      ON local_runtime_assignment_task_events(dedupe_key)
      WHERE dedupe_key IS NOT NULL;
  `,
};

/**
 * Bunny 독립 DB v3: 작업 상태 장부(최근 합의)와 그 변경 이벤트. 항목은 Bunny를 초기화할 때만 삭제한다.
 * 이벤트의 최대 `seq`가 장부 버전이며, `operation_id` 덕분에 재실행된 정리 쓰기는 아무 일도 하지 않는다.
 */
const createWorkingState: MigrationEntry = {
  version: 3,
  name: 'create_working_state',
  up: `
    CREATE TABLE IF NOT EXISTS local_runtime_working_state_entries (
      id TEXT PRIMARY KEY NOT NULL,
      kind TEXT NOT NULL,
      scope TEXT NOT NULL,
      text TEXT NOT NULL,
      replaces TEXT,
      expires_at_ms INTEGER,
      supersedes TEXT,
      status TEXT NOT NULL,
      close_reason TEXT,
      source_session_id TEXT,
      source_message_id TEXT,
      source_at_ms INTEGER,
      author TEXT NOT NULL,
      inferred INTEGER NOT NULL DEFAULT 0,
      updated_by TEXT NOT NULL,
      handoff_at_ms INTEGER,
      created_at_ms INTEGER NOT NULL,
      updated_at_ms INTEGER NOT NULL,
      closed_at_ms INTEGER,
      CONSTRAINT working_state_entries_kind
        CHECK (kind IN ('correction', 'constraint', 'open_question', 'context_gap')),
      CONSTRAINT working_state_entries_scope
        CHECK (scope = 'global' OR (kind = 'context_gap' AND scope LIKE 'space:_%')),
      CONSTRAINT working_state_entries_status CHECK (status IN ('active', 'superseded', 'done')),
      CONSTRAINT working_state_entries_close_reason
        CHECK (close_reason IS NULL OR close_reason IN ('done', 'answered', 'withdrawn', 'expired')),
      CONSTRAINT working_state_entries_author CHECK (author IN ('front', 'compactor', 'user')),
      CONSTRAINT working_state_entries_updated_by
        CHECK (updated_by IN ('front', 'compactor', 'user', 'system'))
    );
    CREATE INDEX IF NOT EXISTS idx_working_state_entries_status_updated
      ON local_runtime_working_state_entries(status, updated_at_ms);
    CREATE INDEX IF NOT EXISTS idx_working_state_entries_source
      ON local_runtime_working_state_entries(source_message_id, kind);
    CREATE TABLE IF NOT EXISTS local_runtime_working_state_events (
      seq INTEGER PRIMARY KEY AUTOINCREMENT,
      entry_id TEXT NOT NULL,
      action TEXT NOT NULL,
      actor TEXT NOT NULL,
      operation_id TEXT,
      created_at_ms INTEGER NOT NULL,
      CONSTRAINT working_state_events_action
        CHECK (action IN ('add', 'supersede', 'close', 'expire', 'confirm')),
      CONSTRAINT working_state_events_actor
        CHECK (actor IN ('front', 'compactor', 'user', 'system'))
    );
    CREATE INDEX IF NOT EXISTS idx_working_state_events_entry
      ON local_runtime_working_state_events(entry_id, seq);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_working_state_events_operation
      ON local_runtime_working_state_events(operation_id)
      WHERE operation_id IS NOT NULL;
  `,
};

/**
 * Bunny 독립 DB v4: 전달 기준선(spec 9.4). 메인 대화마다 증분 블록이 마지막으로 전달한 작업, 장부 항목,
 * 공간 context.md, UI 공간 상태를 기록한다. 예약 키 `baseline`은 해당 대화에 이미 기준선이 있음을 뜻한다.
 */
const createDeliveryBaseline: MigrationEntry = {
  version: 4,
  name: 'create_delivery_baseline',
  up: `
    CREATE TABLE IF NOT EXISTS local_runtime_bunny_delivery_baseline (
      session_id TEXT NOT NULL,
      entry_key TEXT NOT NULL,
      delivered_state TEXT NOT NULL,
      updated_at_ms INTEGER NOT NULL,
      PRIMARY KEY (session_id, entry_key)
    );
  `,
};

function hasColumn(database: MigrationDatabase, table: string, column: string): boolean {
  return (
    database.prepare(`SELECT 1 FROM pragma_table_info('${table}') WHERE name = ?`).all(column)
      .length > 0
  );
}

/**
 * Bunny 독립 DB v5: v1, v2가 제자리에서 수정되기 전후의 두 테이블 구조를 수렴한다.
 *
 * v2는 제자리에서 `user_words`를 추가했고 v1은 제자리에서 `local_runtime_task_spaces.status`를 삭제했다. 먼저 만들어진 DB에는 이미
 * 1–4가 기록되어 새 DDL을 다시 실행하지 않으므로, 열 때 `user_words`가 없으면 손상으로 보고 이름을 바꾼다. 여기서 빠진 컬럼을 채운다:
 * `user_words`는 현재 코드가 쓰고, `status`는 현재 코드가 읽지도 쓰지도 않지만 같은 데이터 디렉터리를 쓰는 이전 버전을 위해 남긴다.
 * 이전 버전도 이 컬럼이 없으면 DB 이름을 바꾸고 다시 만든다. 컬럼만 보충하므로 반복 실행할 수 있다. 기존 버전은 더 이상 제자리에서 고치지 말고 새 버전을 추가한다.
 */
const convergeRewrittenColumns: MigrationEntry = {
  version: 5,
  name: 'converge_rewritten_columns',
  up: (database) => {
    if (!hasColumn(database, 'local_runtime_assignment_tasks', 'user_words')) {
      database.exec('ALTER TABLE local_runtime_assignment_tasks ADD COLUMN user_words TEXT');
    }
    if (!hasColumn(database, 'local_runtime_task_spaces', 'status')) {
      database.exec(
        "ALTER TABLE local_runtime_task_spaces ADD COLUMN status TEXT NOT NULL DEFAULT 'active'",
      );
    }
  },
};

/**
 * Bunny 독립 DB v6: 장부 항목을 닫을 때의 설명. `answered`는 사용자의 답변을, `withdrawn`은 규칙이 더 이상
 * 적용되지 않는 이유를 기록하며, 닫힌 항목은 주입 기간 동안 설명과 함께 표시한다. 컬럼만 보충하므로 반복 실행할 수 있다.
 */
const addWorkingStateCloseNote: MigrationEntry = {
  version: 6,
  name: 'add_working_state_close_note',
  up: (database) => {
    if (!hasColumn(database, 'local_runtime_working_state_entries', 'close_note')) {
      database.exec('ALTER TABLE local_runtime_working_state_entries ADD COLUMN close_note TEXT');
    }
  },
};

/**
 * Bunny 독립 DB v7: 사용자가 공간에 가져온 파일. 어떤 세션에도 속하지 않으며, 산출물 디렉터리는 이를 세션 전달물과 함께 나열한다.
 * 공간을 삭제하면 `space_id`를 비운다. 테이블 생성만 한다.
 */
const createArtifactLibrary: MigrationEntry = {
  version: 7,
  name: 'create_artifact_library',
  up: `
    CREATE TABLE IF NOT EXISTS local_runtime_artifact_library (
      id TEXT PRIMARY KEY NOT NULL,
      asset_key TEXT NOT NULL,
      name TEXT NOT NULL,
      path TEXT NOT NULL,
      category TEXT NOT NULL,
      workspace_dir TEXT NOT NULL,
      space_id TEXT,
      imported_at_ms INTEGER NOT NULL,
      updated_at_ms INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_artifact_library_space
      ON local_runtime_artifact_library(space_id);
  `,
};

/** Bunny 독립 DB v8: 구간 압축이 남긴 첨부 파일 설명(spec 12.6). 첨부 파일마다 한 행. 테이블 생성만 한다. */
const createMediaDescriptions: MigrationEntry = {
  version: 8,
  name: 'create_bunny_media_descriptions',
  up: `
    CREATE TABLE IF NOT EXISTS local_runtime_bunny_media_descriptions (
      session_id TEXT NOT NULL,
      message_id TEXT NOT NULL,
      asset_id TEXT NOT NULL,
      description TEXT NOT NULL,
      seen INTEGER NOT NULL CHECK (seen IN (0, 1)),
      compaction_id TEXT NOT NULL,
      created_at_ms INTEGER NOT NULL,
      updated_at_ms INTEGER NOT NULL,
      PRIMARY KEY (session_id, message_id, asset_id)
    );
  `,
};

/**
 * Bunny 독립 DB v9: 비즈니스 계측의 outbox(기본 결정 10). 행마다 보고 대기 이벤트 하나이며, 렌더러 프로세스가 `seq` 순으로
 * 가져가 확인한 뒤 삭제한다. 테이블 생성만 한다.
 */
const createTelemetryOutbox: MigrationEntry = {
  version: 9,
  name: 'create_bunny_telemetry_outbox',
  up: `
    CREATE TABLE IF NOT EXISTS local_runtime_bunny_telemetry_outbox (
      seq INTEGER PRIMARY KEY AUTOINCREMENT,
      event TEXT NOT NULL,
      session_id TEXT NOT NULL,
      occurred_at_ms INTEGER NOT NULL,
      params_json TEXT NOT NULL,
      CONSTRAINT bunny_telemetry_outbox_params CHECK (
        json_valid(params_json) AND json_type(params_json) = 'object'
      )
    );
  `,
};

/**
 * Bunny 독립 DB v10: 비즈니스 계측이 취소되어 v9의 outbox 테이블과, 계측에만 쓰던 첫 사용 및
 * 일일 스냅샷 표시 두 개를 삭제한다. v9는 체인에 남기며, 이미 실행한 DB는 이 단계에서 정리한다.
 */
const dropTelemetryOutbox: MigrationEntry = {
  version: 10,
  name: 'drop_bunny_telemetry_outbox',
  up: `
    DROP TABLE IF EXISTS local_runtime_bunny_telemetry_outbox;
    DELETE FROM bunny_settings
      WHERE key IN ('telemetryFirstUseReported', 'telemetryDailySnapshotDay');
  `,
};

/** v11: Desktop이 작업을 만들고 닫는 비즈니스 계측만 영속화하며, 이미 폐기된 이벤트는 되살리지 않는다. */
const createTaskTelemetry: MigrationEntry = {
  version: 11,
  name: 'create_bunny_task_telemetry',
  up: `CREATE TABLE local_runtime_bunny_task_telemetry (
    event_id TEXT PRIMARY KEY NOT NULL,
    event TEXT NOT NULL,
    session_id TEXT NOT NULL,
    seq INTEGER NOT NULL,
    occurred_at_ms INTEGER NOT NULL,
    params_json TEXT NOT NULL
  );`,
};

/**
 * Bunny 독립 DB v12: 검증 턴 기준으로 종료된 검증을 조회하는 인덱스. 매 턴 마무리는 「이번 턴에 검증한 작업 수」만 세는데,
 * 예전에는 DB 전체의 `review.finished` 이벤트를 메모리로 읽은 뒤 걸러야 했다. 이 단계로 필터링이 인덱스를 타게 한다.
 */
const indexReviewFinishedTurn: MigrationEntry = {
  version: 12,
  name: 'index_review_finished_turn',
  up: `
    CREATE INDEX IF NOT EXISTS idx_assignment_task_events_review_turn
      ON local_runtime_assignment_task_events(json_extract(payload_json, '$.reviewTurnId'))
      WHERE type = 'review.finished';
  `,
};

/**
 * Bunny 독립 DB v13: 기본 공간을 더 이상 특별하게 다루지 않는다. 이전 버전이 자동으로 만든 `id='default'` 행의 이름을 「기본 업무」로 바꾸고,
 * 이후에는 일반 업무로 취급한다. 소속이 없는 가져온 자료는 이 행에 넣는다. 이 행이 없으면 아무것도 하지 않는다. 디렉터리와 파일은 건드리지 않는다.
 */
const retireDefaultSpace: MigrationEntry = {
  version: 13,
  name: 'retire_default_space',
  up: (database) => {
    const row = database
      .prepare('SELECT 1 FROM local_runtime_task_spaces WHERE id = ?')
      .all('default');
    if (row.length === 0) return;
    const now = Date.now();
    database
      .prepare('UPDATE local_runtime_task_spaces SET name = ?, updated_at_ms = ? WHERE id = ?')
      .run('기본 업무', now, 'default');
    database
      .prepare(
        'UPDATE local_runtime_artifact_library SET space_id = ?, updated_at_ms = ? WHERE space_id IS NULL',
      )
      .run('default', now);
  },
};

/**
 * Bunny 독립 DB v14: 작업에 그 작업을 배정한 IM 세션 주소를 기록하고(주소만 저장하며 WeChat context token은 저장하지 않음),
 * 회신과 검증 결론을 이 주소로 원래 채널에 보낸다. 이전 작업은 이 컬럼이 비어 있고 동작은 그대로다.
 */
const addAssignmentOriginChannel: MigrationEntry = {
  version: 14,
  name: 'add_assignment_origin_channel',
  up: (database) => {
    if (!hasColumn(database, 'local_runtime_assignment_tasks', 'origin_channel_json'))
      database.exec(
        'ALTER TABLE local_runtime_assignment_tasks ADD COLUMN origin_channel_json TEXT',
      );
  },
};

/**
 * Bunny 독립 DB v15: Bunny가 IM 세션에서 만든 예약 작업과 자기 알림에 그 세션 주소를 기록하고
 * (주소만 저장하며 WeChat context token은 저장하지 않음), 매 실행 결과를 이 주소로 원래 채널에 보낸다.
 */
const createScheduleOrigins: MigrationEntry = {
  version: 15,
  name: 'create_bunny_schedule_origins',
  up: (database) => {
    database.exec(`CREATE TABLE IF NOT EXISTS local_runtime_bunny_schedule_origins (
      cron_id TEXT PRIMARY KEY NOT NULL,
      origin_channel_json TEXT NOT NULL,
      recorded_at_ms INTEGER NOT NULL
    )`);
  },
};

/**
 * Bunny 독립 DB v16: 대기 중인 작업이 시작될 때 함께 보낼 파일. `pending_start`는 원래 작업 설명만 저장해서 대기 중인 작업이
 * 시작될 때 첨부 파일을 모두 잃었다. 이 컬럼에는 배정할 때 계산한 로컬 경로(JSON 배열)를 저장한다. 이전 작업은 이 컬럼이 비어 있으며 첨부 파일이 없다는 뜻이다. 컬럼만 보충하므로
 * 반복 실행할 수 있다.
 */
const addPendingStartAttachments: MigrationEntry = {
  version: 16,
  name: 'add_pending_start_attachments',
  up: (database) => {
    if (!hasColumn(database, 'local_runtime_assignment_tasks', 'pending_start_attachments_json'))
      database.exec(
        'ALTER TABLE local_runtime_assignment_tasks ADD COLUMN pending_start_attachments_json TEXT',
      );
  },
};

/**
 * Bunny 독립 DB v17: 사용자가 Bunny 메인 대화의 Bunny 답변에 단 이모지. (세션, 메시지, 블록)마다 하나.
 * 지금은 저장하고 표시만 하며 Bunny는 아직 읽지 않는다. 새 테이블 생성이라 반복 실행할 수 있다.
 */
const createMessageReactions: MigrationEntry = {
  version: 17,
  name: 'create_bunny_message_reactions',
  up: `
    CREATE TABLE IF NOT EXISTS local_runtime_bunny_message_reactions (
      session_id TEXT NOT NULL,
      message_id TEXT NOT NULL,
      part_id TEXT NOT NULL,
      emoji TEXT NOT NULL,
      updated_at_ms INTEGER NOT NULL,
      PRIMARY KEY (session_id, message_id, part_id)
    );
  `,
};

/**
 * Bunny 독립 DB v18: Bunny 메인 대화의 메시지별 읽음 상태. (계정, 메인 대화)마다 한 행. 원래는 각 설치 패키지의
 * 렌더러 프로세스 localStorage에 패키지마다 따로 있어서, 패키지를 바꾸거나 오래 열지 않은 패키지에서는 다른 곳에서 읽은 답변이 읽지 않음으로 보였다.
 * 여기로 옮기면 이 기기의 모든 설치 패키지와 창이 공유한다. `revision`은 저장할 때마다 1씩 늘어 동시 쓰기를 감지하는 데 쓴다.
 * `observed_through_ms`는 이 상태가 연속으로 본 최신 답변 시각이며, 읽을 때는 이 세션의 계정별 값 중 최댓값을 쓴다. 새 테이블 생성이라 반복 실행할 수 있다.
 */
const createReadStates: MigrationEntry = {
  version: 18,
  name: 'create_bunny_read_states',
  up: `
    CREATE TABLE IF NOT EXISTS local_runtime_bunny_read_states (
      user_id TEXT NOT NULL,
      session_id TEXT NOT NULL,
      state_json TEXT NOT NULL,
      revision INTEGER NOT NULL,
      updated_at_ms INTEGER NOT NULL,
      observed_through_ms INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (user_id, session_id)
    );
  `,
};

/**
 * Bunny 독립 DB v19: 쓰기 전 심사에 걸린 적이 있는 로컬 차단 목록.
 *
 * 장부 항목과 공간 context.md는 DB에 저장되면 이후 매 턴마다 다시 주입되므로 심사는 반드시 쓰기 전에 해야 한다.
 * 심사 서비스는 통과/차단만 반환하고 걸린 부분 문자열은 주지 않는다. 걸린 조각은 로컬에서 범위를 좁혀 구해 여기에 기록하고, 다음 쓰기 때
 * 이 테이블을 먼저 훑는다(지연 없음, 네트워크 사용 안 함). 장부와 같은 DB라 장부와 함께 백업되고 함께 재설정된다. 테이블 생성만 한다.
 */
const createWriteReviewBlocklist: MigrationEntry = {
  version: 19,
  name: 'create_write_review_blocklist',
  up: `
    CREATE TABLE IF NOT EXISTS local_runtime_working_state_blocklist (
      fragment TEXT PRIMARY KEY NOT NULL,
      scene TEXT NOT NULL,
      first_seen_at_ms INTEGER NOT NULL,
      last_seen_at_ms INTEGER NOT NULL,
      hits INTEGER NOT NULL DEFAULT 1,
      CONSTRAINT working_state_blocklist_fragment CHECK (length(trim(fragment)) > 0),
      CONSTRAINT working_state_blocklist_hits CHECK (hits >= 1),
      CONSTRAINT working_state_blocklist_timestamps
        CHECK (first_seen_at_ms >= 0 AND last_seen_at_ms >= first_seen_at_ms)
    );
  `,
};

/**
 * Bunny 독립 DB v20: v19의 로컬 차단 목록을 없애고, 대신 장부 항목에 보이지 않음 표시를 붙인다.
 *
 * 쓰기 전 심사는 더 이상 걸린 조각을 기록하지 않고, 조각으로 이후 쓰기를 로컬에서 비교하지도 않으며, 매번 심사 결론을 기준으로 한다.
 * 그래서 v19의 테이블을 삭제한다(거부된 조각만 있고 다른 곳에서 참조하지 않음). v19는 체인에 남긴다: 이미 실행한 DB는
 * 이 단계에서 정리하고, 새 DB는 만들었다가 지우므로 결과가 같다.
 *
 * `review_hidden_at_ms` 추가: 압축 쓰기가 마감 시각 뒤에야 거부 결론을 받으면 이미 쓴 그 레코드를
 * 보이지 않음으로 표시한다(표시한 시각을 기록하며, 비어 있으면 보임). 표시된 행은 로컬 백업용으로 테이블에 남기고 주입과 읽기에서는 건너뛴다.
 * 테이블 삭제와 컬럼 보충만 하므로 반복 실행할 수 있다.
 */
const hideRefusedWorkingStateEntries: MigrationEntry = {
  version: 20,
  name: 'hide_refused_working_state_entries',
  up: (database) => {
    database.exec('DROP TABLE IF EXISTS local_runtime_working_state_blocklist');
    if (!hasColumn(database, 'local_runtime_working_state_entries', 'review_hidden_at_ms'))
      database.exec(
        'ALTER TABLE local_runtime_working_state_entries ADD COLUMN review_hidden_at_ms INTEGER',
      );
  },
};

/** Bunny 독립 DB의 마이그레이션 체인. 버전은 1부터 시작하며 메인 DB 버전 번호와 무관하다. */
export const BUNNY_STORE_MIGRATIONS: readonly MigrationEntry[] = [
  createBunnyStore,
  createAssignmentTasks,
  createWorkingState,
  createDeliveryBaseline,
  convergeRewrittenColumns,
  addWorkingStateCloseNote,
  createArtifactLibrary,
  createMediaDescriptions,
  createTelemetryOutbox,
  dropTelemetryOutbox,
  createTaskTelemetry,
  indexReviewFinishedTurn,
  retireDefaultSpace,
  addAssignmentOriginChannel,
  createScheduleOrigins,
  addPendingStartAttachments,
  createMessageReactions,
  createReadStates,
  createWriteReviewBlocklist,
  hideRefusedWorkingStateEntries,
];

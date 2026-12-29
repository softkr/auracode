/**
 * 정리 작업 디렉터리와 초안의 파일 읽기/쓰기 경계(§5.6)이며 MemoryFileStore의 일부다. 작업 디렉터리는
 * `<dataDir>/memories/tmp/`에, 초안은 `<dataDir>/memories/pending/`에 있으며 둘 다 scope 디렉터리와 격리된다.
 *
 * `storage-contracts.ts`와 같은 구조다: `contracts.ts`에서 분리한 단일 주제 계약 파일이며, 소비자는 계속
 * `contracts.js`에서 MemoryFileStore를 가져다 쓴다.
 */
import type { ScopeKey } from './storage-contracts.js';

export interface ConsolidationWorkdirStore {
  /**
   * INCREMENTAL 정리 한 번을 위한 격리 작업 디렉터리를 만들고 초기 파일을 써서(§5.6) 절대 경로를 반환한다.
   * 디렉터리는 `<dataDir>/memories/tmp/` 아래에 있고 scope 디렉터리와 격리된다. 경로 보안 검증 수준은 staging과 같다.
   */
  createConsolidationWorkdir(
    scopeKey: ScopeKey,
    files: readonly { readonly fileName: string; readonly markdown: string }[],
  ): Promise<string>;
  /** 작업 디렉터리의 산출물 파일을 다시 읽어 봉투 검증에 쓴다. 검증을 통과하면 호출자가 writeMemoryIndex / writeMemorySummary로 원자적으로 교체한다. */
  readConsolidationWorkdir(
    workDir: string,
  ): Promise<readonly { readonly fileName: string; readonly markdown: string }[]>;
  /** 작업 디렉터리 전체를 삭제한다. 성공과 실패 경로 모두에서 호출해 잔여물을 남기지 않는다. */
  deleteConsolidationWorkdir(workDir: string): Promise<void>;

  /**
   * 모델 서비스 장애로 중단된 정리의 작업 디렉터리를 초안으로 남겨 `<dataDir>/memories/pending/<scopeKey>/`에 두고,
   * 기록 두 개(작은 신원 기록과 고정한 이번 회차 입력)를 함께 쓴다. scope마다 하나만 남기며 새것이 이전 것을 대체한다.
   */
  saveConsolidationCheckpoint(
    scopeKey: ScopeKey,
    workDir: string,
    records: { readonly meta: string; readonly payload: string },
  ): Promise<void>;
  /** 초안의 기록 하나를 읽는다. 초안이 없으면 undefined를 반환한다. */
  readConsolidationCheckpoint(
    scopeKey: ScopeKey,
    record: 'meta' | 'payload',
  ): Promise<string | undefined>;
  /**
   * 초안을 꺼내 이어 실행한다: 작업 디렉터리를 `memories/tmp/`로 되옮기고 새 경로를 반환하며, 초안 기록은 바로 삭제한다. 이어 실행 도중 프로세스가
   * 종료되면 초안이 남지 않고 다음에 처음부터 정리한다.
   */
  takeConsolidationCheckpoint(scopeKey: ScopeKey): Promise<string>;
  /** 초안을 삭제한다. 없으면 조용히 성공한다. */
  deleteConsolidationCheckpoint(scopeKey: ScopeKey): Promise<void>;
  /** 초안이 저장된 scope를 나열하고, 저장이 중단되며 남긴 디렉터리를 치운다. */
  listConsolidationCheckpoints(): Promise<readonly ScopeKey[]>;
}

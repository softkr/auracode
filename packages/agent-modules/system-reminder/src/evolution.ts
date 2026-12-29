/**
 * Evolution reminder logic — memory write prompts.
 *
 * v3: skill crystallization in-turn reminder removed. Skill reflection moved
 * to the daily-digest session-end fallback re-prompt (see
 * `daily-digest.ts:runSessionLevelFallback`) and the 05:00 memory-cleanup
 * spawn (multi-session pattern detection). The state map signatures still
 * carry `lastSkillReminderAt` / `nextSkillReminderAt` / `skillReminderGap`
 * so external callers compile during the rename window — they're unused
 * by this function in v3.
 *
 * Migrated from legacy prompt transform.
 * State (counters, snapshots) lives on SystemReminderService instance fields.
 */

import type { MemoryDirSnapshot } from './types.js';
import { EVOLUTION_CONFIG } from './types.js';

const MAX_MAP_SIZE = 200;

/** Evict oldest entries when a Map exceeds the size bound. */
export function boundMap<K, V>(map: Map<K, V>, max = MAX_MAP_SIZE): void {
  if (map.size <= max) return;
  const keysToDelete = [...map.keys()].slice(0, map.size - max);
  for (const key of keysToDelete) {
    map.delete(key);
  }
}

export interface EvolutionState {
  memorySnapshots: Map<string, MemoryDirSnapshot>;
  /** @deprecated v3: skill in-turn reminder removed. Field kept so existing
   * SystemReminderService field declarations compile; not read by
   * `getEvolutionReminder` anymore. */
  lastSkillReminderAt: Map<string, number>;
  /** Next turn at which to fire memory reminder (exponential back-off). */
  nextMemoryReminderAt: Map<string, number>;
  /** Current back-off gap for memory reminder (doubles on each miss). */
  memoryReminderGap: Map<string, number>;
  /** @deprecated v3: skill in-turn reminder removed. */
  nextSkillReminderAt: Map<string, number>;
  /** @deprecated v3: skill in-turn reminder removed. */
  skillReminderGap: Map<string, number>;
}

/**
 * Check evolution conditions and return reminder text if needed.
 *
 * v3: only the memory write reminder remains. Schedule:
 *   - First fires at turn INITIAL_INTERVAL (10)
 *   - If ignored, gap doubles: 10 → 20 → 40 (capped at MAX)
 *   - Preserves backoff pace when agent writes memory (only snapshot updated)
 *
 * Skill crystallization reminder removed — skill reflection now happens at
 * session end via the daily-digest fallback re-prompt and at 05:00 via the
 * memory-cleanup multi-session pattern scan.
 *
 * @param currentMemorySnapshot - Host-collected snapshot of agent-level memory files
 * @param sessionId - Current session ID
 * @param agentName - Agent name (for mavis memory commands)
 * @param turnCount - Current turn number (1-indexed, from service layer)
 * @param state - Mutable state maps (owned by SystemReminderService)
 * @returns Reminder text or undefined
 */
export function getEvolutionReminder(
  currentMemorySnapshot: MemoryDirSnapshot | undefined,
  sessionId: string,
  _agentName: string,
  turnCount: number,
  state: EvolutionState,
): string | undefined {
  if (!currentMemorySnapshot) return undefined;

  // Take initial snapshot on first call (agent memory dir — session memory removed)
  if (!state.memorySnapshots.has(sessionId)) {
    state.memorySnapshots.set(sessionId, cloneMemorySnapshot(currentMemorySnapshot));
    boundMap(state.memorySnapshots);
  }

  const reminders: string[] = [];

  // ── Memory reminder with exponential back-off ──
  const nextAt =
    state.nextMemoryReminderAt.get(sessionId) ?? EVOLUTION_CONFIG.MEMORY_REMINDER_INITIAL_INTERVAL;
  const currentGap =
    state.memoryReminderGap.get(sessionId) ?? EVOLUTION_CONFIG.MEMORY_REMINDER_INITIAL_INTERVAL;

  // Compaction detection: if turnCount dropped below the last fire point
  // (context was compressed), reset the back-off schedule.
  const lastFiredAt = nextAt - currentGap;
  if (lastFiredAt > 0 && turnCount < lastFiredAt) {
    state.nextMemoryReminderAt.set(
      sessionId,
      turnCount + EVOLUTION_CONFIG.MEMORY_REMINDER_INITIAL_INTERVAL,
    );
    state.memoryReminderGap.set(sessionId, EVOLUTION_CONFIG.MEMORY_REMINDER_INITIAL_INTERVAL);
  }

  const effectiveNextAt =
    state.nextMemoryReminderAt.get(sessionId) ?? EVOLUTION_CONFIG.MEMORY_REMINDER_INITIAL_INTERVAL;

  if (turnCount >= effectiveNextAt) {
    const initial = state.memorySnapshots.get(sessionId)!; // eslint-disable-line @typescript-eslint/no-non-null-assertion
    const current = currentMemorySnapshot;
    const memoryChanged =
      current.maxMtime > initial.maxMtime || current.files.length > initial.files.length;
    const activeGap =
      state.memoryReminderGap.get(sessionId) ?? EVOLUTION_CONFIG.MEMORY_REMINDER_INITIAL_INTERVAL;

    if (!memoryChanged) {
      // Double the gap, capped at MAX
      const nextGap = Math.min(activeGap * 2, EVOLUTION_CONFIG.MEMORY_REMINDER_MAX_INTERVAL);
      state.memoryReminderGap.set(sessionId, nextGap);
      state.nextMemoryReminderAt.set(sessionId, turnCount + nextGap);
      boundMap(state.memoryReminderGap);
      boundMap(state.nextMemoryReminderAt);

      reminders.push(
        [
          `${turnCount}턴 동안 작업했습니다. 기억해 둘 만한 것이 있는지 확인하세요.`,
          '',
          '스스로 물어보세요: 이번 session에서 **memory를 보지 않으면 다음에 같은 실수를 반복할** 교훈을 얻었나요?',
          '',
          '쓰기 전에 세 가지 질문으로 어디에 속하는지 판단하세요(처음 일치하는 계층에 쓰고, 기본값으로 agent memory에 쓰지 마세요):',
          '  1. 사용자가 바뀌면 달라지는가? → **User memory** (예: MR 병합 선호, 소통 스타일, 번호로 지칭하는 습관)',
          '  2. 프로젝트가 바뀌어도 결론이 유효한가? → **Agent memory** (예: CI 디버깅 요령, 비대화형 shell은 .zshenv 사용)',
          '  3. 현재 프로젝트에서만 유효한가? → **Project memory** AGENTS.md / topic file (예: MR target dev, Lark 그룹 chat_id)',
          '',
          '새로 배운 것이 없나요? 쓰지 않아도 전혀 문제없습니다. 매번 새로운 지식이 있는 것은 아닙니다.',
          '',
          '쓰지 마세요: 코드 구조, git 기록, API schema, 기존 문서에서 찾을 수 있는 정보.',
          '`mavis-memory` skill을 아직 읽지 않았다면 먼저 load한 뒤 쓰세요. 전체 계층 규칙과 제외 항목이 들어 있습니다.',
        ].join('\n'),
      );
    } else {
      // Memory was written — update baseline snapshot and advance schedule
      // by current gap (no reset to initial — backoff pace is preserved).
      state.memorySnapshots.set(sessionId, cloneMemorySnapshot(current));
      state.nextMemoryReminderAt.set(sessionId, turnCount + activeGap);
      boundMap(state.memorySnapshots);
      boundMap(state.nextMemoryReminderAt);
    }
  }

  return reminders.length > 0 ? reminders.join('\n\n---\n\n') : undefined;
}

function cloneMemorySnapshot(snapshot: MemoryDirSnapshot): MemoryDirSnapshot {
  return { files: [...snapshot.files], maxMtime: snapshot.maxMtime };
}

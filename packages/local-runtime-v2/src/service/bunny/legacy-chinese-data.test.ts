import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { readTaskReport, upgradeLegacyHandoff } from '../coordinator-text/index.js';
import { readSpaceContext } from '../session-system/files/library/space-context.js';
import {
  parseForgotten,
  parseMemory,
  serializeMemory,
  upgradeLegacyMemory,
  validateFiles,
} from './memory/format.js';

/** Data stored before the fixed markers moved from Chinese to Korean must stay readable. */
describe('stored data with Chinese markers', () => {
  it('reads the main memory and keeps the words of the entries', () => {
    const [entry] = parseMemory(
      upgradeLegacyMemory(
        '# Bunny 记得的事\n\n## 倾向\n- [m-01] 状态：有效 的说法保留\n  例：周报\n  依据：用户原话 · 出处：mvs_a/m1；mvs_a/m2 · 支持 2 次 · 状态：待确认 · 首次 2026-01-02 · 更新 2026-02-03\n',
      ),
    );
    expect(entry).toEqual({
      id: 'm-01',
      type: '성향',
      content: '状态：有效 的说法保留',
      example: '周报',
      meta: expect.any(String),
      basis: '사용자 원문',
      status: '확인 대기',
      sources: ['mvs_a/m1', 'mvs_a/m2'],
      first: '2026-01-02',
      updated: '2026-02-03',
    });
    expect(parseMemory(serializeMemory([entry!]))).toHaveLength(1);
  });

  it('reads deleted memories and daily records', () => {
    expect(
      parseForgotten(
        upgradeLegacyMemory('# 用户删除的记忆\n\n- [m-02] 内容\n  出处：mvs_a/m1 · 删除于 2026-03-04\n'),
      ),
    ).toEqual([{ id: 'm-02', content: '内容', sources: ['mvs_a/m1'], deletedOn: '2026-03-04' }]);
    const daily = upgradeLegacyMemory(
      '# 2026-03-04\n\n## 记录\n- [d-0304-01] 做法 · AI推断 · 待观察\n  现象：a\n  触发：b\n  期待：c\n  出处：mvs_a/m1 · 记录于 2026-03-04\n',
    );
    expect(daily).toContain('- [d-0304-01] 방식 · AI 추론 · 관찰 중');
    expect(() => validateFiles({ 'daily/2026-03-04.md': daily })).not.toThrow();
  });

  it('reads the headings of a stored handoff header', () => {
    const today = '## Handoff summary\n### Goal and current topic\nA\n\n## Time clues\nB';
    expect(upgradeLegacyHandoff('## 交接摘要\n### 目标与当前话题\nA\n\n## 时间线索\nB')).toBe(today);
    expect(upgradeLegacyHandoff('## 인계 요약\n### 목표와 현재 주제\nA\n\n## 시간 단서\nB')).toBe(today);
  });

  it('reads task reports and space summaries', () => {
    expect(readTaskReport('任务：周报（已完成，会话 ID：mvs_a）\n状态：已结束\n目标：写周报')).toMatchObject({
      goal: '写周报',
      status: '已结束',
    });
    expect(
      readTaskReport('작업：주간 보고（업무 · 프로젝트，세션 ID：mvs_b）\n상태：종료됨\n목표：보고서 쓰기'),
    ).toEqual({ title: '주간 보고', sessionId: 'mvs_b', goal: '보고서 쓰기', status: '종료됨' });
    const directory = mkdtempSync(path.join(tmpdir(), 'legacy-space-'));
    try {
      writeFileSync(
        path.join(directory, 'context.md'),
        '<goal>\ng\n</goal>\n<summary>\n## 最新进展\n完成\n\n## 约定\n不变\n</summary>\n',
      );
      expect(readSpaceContext(directory).summary).toBe('## 최신 진행 상황\n完成\n\n## 합의 사항\n不变');
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
});

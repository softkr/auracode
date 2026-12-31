import { KEY_HINT, keyHints } from '../../theme/key-hints.js';
import { getRuntimeLocaleLanguage } from '@mavis/shared/runtime-i18n';
import type { TuiStatusLineItem } from '../../shell/status-line-items.js';

const en = {
  title: 'Status Line',
  search: 'Search',
  preview: 'Preview',
  defaults: 'Defaults',
  unavailable: 'No current data; hidden until available.',
  empty: 'Status line hidden',
  noMatches: 'No matching items',
  saving: 'Saving…',
  failed: 'Could not save. Check config.yaml syntax and permissions; previous settings kept.',
  locked: 'build-mode is startup-only. Edit config.yaml and restart to change it.',
  help: keyHints('Space toggle', '←→ reorder', 'Enter save', KEY_HINT.cancel),
  compactHelp: 'Space · ←→ · Enter · Esc',
  reset: 'Ctrl+R restores defaults; type to search',
  filtered: 'Clear search before reordering',
  custom: 'Uses the saved command. Starts only after saving; preview never runs it.',
  close: 'Enter / Esc close',
} as const;
const ko: Record<keyof typeof en, string> = {
  title: '상태 표시줄',
  search: '검색',
  preview: '미리보기',
  defaults: '기본값',
  unavailable: '지금은 데이터가 없습니다. 데이터가 있을 때 표시됩니다.',
  empty: '상태 표시줄 숨김',
  noMatches: '일치하는 항목 없음',
  saving: '저장 중…',
  failed: '저장하지 못했습니다. config.yaml 문법과 권한을 확인하세요. 이전 설정은 유지됩니다.',
  locked: 'build-mode는 시작할 때만 적용됩니다. 바꾸려면 config.yaml을 수정하고 다시 시작하세요.',
  help: 'Space 선택 · ←→ 순서 변경 · Enter 저장 · Esc 취소',
  compactHelp: 'Space · ←→ · Enter · Esc',
  reset: 'Ctrl+R 기본값 복원, 입력하면 검색',
  filtered: '순서를 바꾸려면 검색어를 지우세요',
  custom: '설정된 명령을 사용합니다. 저장한 뒤에만 시작되며 미리보기에서는 실행하지 않습니다.',
  close: 'Enter / Esc 닫기',
};

const descriptions: Record<Exclude<TuiStatusLineItem, 'build-mode'>, readonly [string, string]> = {
  'current-dir': ['Current working directory', '현재 작업 디렉터리'],
  'session-title': ['Current session title', '현재 세션 제목'],
  'git-branch': ['Current Git branch', '현재 Git 브랜치'],
  'review-link': [
    'Current branch PR / MR link, shipped with the merge request panel (internal only for now)',
    '현재 브랜치의 PR / MR 링크. 병합 요청 패널과 함께 제공되며 지금은 내부에서만 사용 가능',
  ],
  'plan-mode': ['Plan mode', '계획 모드'],
  'approval-mode': ['Current permission mode', '현재 권한 모드'],
  'model-with-reasoning': ['Model and reasoning', '모델과 추론 설정'],
  model: ['Model name', '모델 이름'],
  'context-window': ['Context window capacity', '컨텍스트 전체 용량'],
  subagent: ['Subagent identity', '하위 Agent 식별 정보'],
  'cache-read-ratio': ['Session cache read ratio', '세션 캐시 읽기 비율'],
  'context-remaining': ['Remaining context window', '남은 컨텍스트 창'],
  'context-meter': ['Remaining context gauge', '남은 컨텍스트 게이지'],
  'custom-command': ['Configured custom command output', '설정된 사용자 지정 명령 출력'],
};

function isKorean(locale?: string): boolean {
  return (
    getRuntimeLocaleLanguage(locale ?? Intl.DateTimeFormat().resolvedOptions().locale) === 'ko'
  );
}

export function statusLineText(key: keyof typeof en, locale?: string): string {
  return isKorean(locale) ? ko[key] : en[key];
}

export function statusLineItemDescription(
  item: Exclude<TuiStatusLineItem, 'build-mode'>,
  locale?: string,
): string {
  return descriptions[item][isKorean(locale) ? 1 : 0];
}

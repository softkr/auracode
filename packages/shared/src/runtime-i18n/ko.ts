import type { RuntimeTranslations } from './en.js';

export const KO_RUNTIME_TRANSLATIONS = {
  'plan.entry.title': '계획 모드 시작',
  'plan.entry.question': '이 작업에 계획 모드를 사용할까요?',
  'plan.entry.confirm.label': '확인',
  'plan.entry.confirm.description': '구현하기 전에 먼저 조사하고 계획을 세웁니다.',
  'plan.entry.decline.label': '거절',
  'plan.entry.decline.description': '계획 모드 없이 계속 진행합니다.',
  'plan.implementation.display': '이 계획 구현',
  'questionnaire.noAnswer': '답변 없음',
  'questionnaire.others': '기타',
  'nestedRuntime.deleteGuard':
    '이 Agent 세션에는 삭제 방지(샌드박스 파일 시스템 모드 “delete_guard”)가 켜져 있어 그 안에서 Aura Code를 중첩 실행할 수 없습니다. 중첩된 Runtime은 작업 공간 밖에 잠금 파일과 소유권 파일을 만들 수 있지만 삭제하지 못해, 남은 잠금이 이후 시작을 막을 수 있습니다. 이번 중첩 실행은 Runtime 상태를 만들기 전에 중지했습니다. 이 Agent 세션 밖의 터미널에서 Aura Code를 실행하세요.',
  'update.versionedInstalled':
    'Aura Code {version}이(가) 설치되었습니다. 새로 시작하는 Aura Code 세션부터 새 버전을 사용하며, 실행 중인 세션은 계속 사용할 수 있습니다.',
} as const satisfies RuntimeTranslations;

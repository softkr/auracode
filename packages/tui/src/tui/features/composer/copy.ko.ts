import type { ComposerCopyKey } from './copy.en.js';

export const KO_COMPOSER_COPY = {
  imagePreviewLoading: '미리보기 불러오는 중…',
  imagePreviewUnavailable: '미리볼 수 없음 · 첨부 파일은 보낼 수 있음',
  imagePreviewTextOnly: '이 터미널에서는 이미지 미리보기를 지원하지 않습니다',
  imagePreviewHint: 'Esc 닫기 · Enter 보내기',
  pastedTextPreviewLines: '{count}줄',
  pastedTextPreviewHint: '텍스트 파일로 전송 · Backspace 삭제 · Esc 닫기',
  placeholder: 'Ask Aura Code to do anything',
  draftSaveFailed: '초안 복구용 백업을 저장할 수 없습니다.',
  draftCleanupFailed: '초안 복구용 백업을 정리할 수 없습니다.',
  draftMigrationFailed: '초안 복구용 백업을 현재 세션으로 옮길 수 없습니다.',
  draftRestoreFailed: '초안 복구용 백업을 읽을 수 없습니다.',
  draftRecoveryUnavailable: 'Aura Code는 계속 사용할 수 있지만, 다시 시작하면 보내지 않은 내용이 복구되지 않을 수 있습니다.',
  draftCleanupNextStep: '이전 초안이나 첨부 파일 백업이 디스크에 남아 있을 수 있습니다.',
} as const satisfies Readonly<Record<ComposerCopyKey, string>>;

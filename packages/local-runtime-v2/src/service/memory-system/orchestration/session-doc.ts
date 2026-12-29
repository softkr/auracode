/**
 * 세션 기억 문서의 봉투 검증과 미러 렌더링(§5.5, §6.2).
 *
 * 미러는 상태 행에서 바이트 단위로 다시 구체화할 수 있어야 하므로(§6.4), 여기의 렌더링은 상태 행 필드에만 의존하며
 * capture, 거버넌스 직접 편집, Reconciler 보충 구체화가 같은 구현을 함께 쓴다.
 */
import { createHash } from 'node:crypto';

/** §6.2의 고정된 2단계 소절 제목 세 개. 비어 있지 않은 문서는 그중 하나 이상을 포함한다. */
const SESSION_DOC_SECTIONS = ['## 사용자 선호', '## 사실과 결정', '## 작업 방식과 주의점'] as const;

export interface SessionDocMeta {
  readonly sessionId: string;
  readonly sourceRevision: string;
  readonly sourceDigest: string;
  readonly capturedAtMs: number;
  readonly agentName: string | undefined;
  readonly projectName: string | undefined;
  readonly workspaceDir: string | undefined;
}

export type DocumentEnvelopeResult =
  | { readonly status: 'ok'; readonly content: string }
  | { readonly status: 'empty' }
  | {
      readonly status: 'invalid';
      /** 바이트 상한 초과와 소절 골격 누락은 조사 방향이 다르므로 호출자가 이에 따라 원인 코드를 보고한다. */
      readonly reason: 'size-limit-exceeded' | 'model-invalid-output';
      readonly detail: string;
    };

/** 봉투 검증(§5.5): UTF-8/LF는 gateway가 보장하며, 여기서는 바이트 상한과 소절 골격을 검증한다. */
export function validateDocumentEnvelope(
  document: string,
  maxDocBytes: number,
): DocumentEnvelopeResult {
  const content = document.replace(/\r\n?/gu, '\n').trim();
  if (content.length === 0) return { status: 'empty' };
  if (Buffer.byteLength(content, 'utf8') > maxDocBytes) {
    return {
      status: 'invalid',
      reason: 'size-limit-exceeded',
      detail: 'document exceeds maxSessionDocBytes',
    };
  }
  const hasSection = SESSION_DOC_SECTIONS.some((section) => content.includes(section));
  if (!hasSection) {
    return {
      status: 'invalid',
      reason: 'model-invalid-output',
      detail: 'document is missing the section skeleton',
    };
  }
  return { status: 'ok', content };
}

/** §6.2에 따라 미러를 조립한다: frontmatter는 모두 상태 행 필드에서 와서 보충 구체화의 바이트 일치를 보장한다. */
export function renderSessionMirror(meta: SessionDocMeta, content: string): string {
  const lines = [
    '---',
    'version: 2',
    `session_id: ${meta.sessionId}`,
    `source_revision: ${meta.sourceRevision}`,
    `source_digest: ${meta.sourceDigest}`,
    `captured_at_ms: ${meta.capturedAtMs}`,
    ...(meta.agentName ? [`agent: ${meta.agentName}`] : []),
    ...(meta.projectName ? [`project: ${meta.projectName}`] : []),
    ...(meta.workspaceDir ? [`workspace: ${meta.workspaceDir}`] : []),
    '---',
    '',
    content,
    '',
  ];
  return lines.join('\n');
}

/** 망각 규칙 미러(§6.2). */
export function renderRulesMirror(input: {
  readonly sessionId: string;
  readonly updatedAtMs: number;
  readonly rules: string;
}): string {
  return [
    '---',
    'version: 1',
    `session_id: ${input.sessionId}`,
    `updated_at_ms: ${input.updatedAtMs}`,
    '---',
    '',
    '# 망각 규칙',
    '',
    input.rules,
    '',
  ].join('\n');
}

/** 미러 내용 지문. content가 비어 있으면(정상적인 빈 결과) 빈 본문으로 계산한다(§6.1). */
export function computeOutputDigest(mirrorMarkdown: string | undefined): string {
  return createHash('sha256')
    .update(mirrorMarkdown ?? '', 'utf8')
    .digest('base64url');
}

/** 문서의 1단계 제목(세션 주제). 목록 표시에 쓰며 제목이 없으면 빈 문자열을 반환한다. */
export function extractDocTitle(content: string): string {
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (trimmed.startsWith('# ')) return trimmed.slice(2).trim();
    if (trimmed.length > 0 && !trimmed.startsWith('#')) break;
  }
  return '';
}

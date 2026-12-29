/**
 * Reader: Bunny's main conversation model, in a segment an emergency rebuild opened.
 * Injected: when an emergency rebuild replaces a failing Turn's history: the incident notes of
 * the handoff header's 이상 상황 설명 section, the summary note of a safety-level header, and the
 * notes that stand in place of what the rebuild moved out of the foreground (tool results,
 * images and videos, over-long user messages). The parts of a previous header the rebuild reads
 * back (the carried summary and incident notes) are named here too.
 * Cache: written into the rebuilt history; the header and the notes open the new segment's
 * cached prefix.
 */

// The handoff header (turn-system/compaction/segment/emergency/handoff.ts, compose.ts).

/** Heading a carried summary in another format gets, whole. */
export const EMERGENCY_PREVIOUS_SUMMARY_HEADING = '이전 구간 요약';

/** The summary section of a safety-level header. */
export const EMERGENCY_SAFETY_SUMMARY_NOTE =
  '（이 구간은 안전 단계 비상 재구성으로 시작되어 이전 구간의 인계 요약을 가져오지 않았습니다. 더 이른 일은 conversation_search로 찾으세요.）';

/** The line of a note that tells Bunny what to say to the user (spec 5.4). */
export const INCIDENT_TELL_USER_PREFIX = '- 사용자에게：';

/** What Bunny tells the user about the affected content it names, once, in one sentence like the example. */
function incidentTellUserOnce(subject: string, example: string): string {
  return `${INCIDENT_TELL_USER_PREFIX}다음에 사용자에게 말할 때, ${subject}을(를) 바로 사용하지 못했다는 점과 사용자가 할 수 있는 일을 한 문장으로 설명하세요. 예를 들면 이렇습니다: “${example}” 이 두 가지를 한 문장 안에서 다 말하고, 어떻게 처리했는지(예: 원본을 다시 읽었음)를 설명하는 문장을 따로 덧붙이지 마세요. 나중에 원본을 다시 읽었더라도 이 문장은 그대로 말하고, 한 번 말했으면 다시 꺼내지 마세요. 이것만 말하면 되며, 대화에서 텍스트 설명으로 바뀐 다른 내용은 언급할 필요가 없습니다. 재구성, 폴백, 오류 코드 같은 내부 원인도 언급하지 마세요.`;
}

/** The same request in a note carried into a later rebuild's header. */
export const INCIDENT_TOLD_USER_BEFORE =
  '- 사용자에게：이것은 이전 한 차례의 설명입니다. 이미 사용자에게 알렸으면 다시 꺼내지 마세요. 아직 말하지 않았으면, 다음에 사용자에게 말할 때 위의 어떤 내용을 사용하지 못했고 사용자가 무엇을 할 수 있는지 한 문장으로 설명하세요. 재구성, 오류 코드 같은 내부 원인은 언급하지 마세요.';

const INCIDENT_CATEGORY_LABEL = {
  context_overflow: '컨텍스트 창 초과',
  request_too_large: '요청이 너무 큼',
  image_limit: '이미지 수 초과',
  safety: '안전 정책 거부',
  bad_request: '기타 400',
  server_error: '서버 오류',
  incomplete_stream: '스트림 불완전',
  empty_response: '오류 형태의 빈 응답',
  unknown: '알 수 없는 오류',
  host_internal: '호스트 내부 실패',
  output_limit_exhausted: '출력 한도 재시도 소진',
  history_corrupted: '기록 파일 손상',
  builtin_config_corrupted: '내장 설정 손상',
  optional_injection: '선택적 주입을 읽을 수 없음',
} as const;

const INCIDENT_LEVEL_LABEL = {
  standard: '표준',
  image: '이미지',
  tight: '축소',
  safety: '안전',
} as const;

const INCIDENT_REPLACED_LABEL: Readonly<Record<string, string>> = {
  image: '이미지',
  video: '동영상',
  thinking: '사고 내용',
  tool_result: '도구 결과',
  user_message: '사용자 메시지',
};

/** What a repair of the history did, as the note tells it. */
interface IncidentRepairText {
  readonly kind: 'prefix' | 'snapshot' | 'empty';
  readonly removedCount: number;
  readonly keptCount: number;
  readonly recalledCount: number;
  readonly snapshotGeneration?: number;
}

/** One emergency rebuild's note; the excerpt comes on one line. */
export interface IncidentNoteText {
  readonly time: string;
  readonly turnId: string;
  readonly category: keyof typeof INCIDENT_CATEGORY_LABEL;
  readonly errorCode?: number;
  readonly excerpt: string;
  readonly level: keyof typeof INCIDENT_LEVEL_LABEL;
  /** Records replaced or removed, by kind; kinds with none are left out. */
  readonly replaced: readonly { readonly kind: string; readonly count: number }[];
  readonly repair?: IncidentRepairText;
  /** The user messages named one by one, and how many more there are. */
  readonly affected?: {
    readonly named: readonly {
      readonly messageId: string;
      readonly names: readonly string[];
      readonly media: boolean;
      readonly shortened?: 'preview' | 'file';
    }[];
    readonly unlisted: number;
    /** Some of them, listed or not, had images or videos replaced. */
    readonly media: boolean;
  };
}

export function incidentNoteText(note: IncidentNoteText): string {
  const replaced = note.replaced.map(
    ({ kind, count }) => `${INCIDENT_REPLACED_LABEL[kind] ?? kind} ${String(count)}건`,
  );
  return [
    `### ${note.time}(턴 ${note.turnId})`,
    `- 실패 유형: ${INCIDENT_CATEGORY_LABEL[note.category]}`,
    `- 오류 코드: ${note.errorCode === undefined ? '없음' : String(note.errorCode)}`,
    `- 원문 발췌: ${note.excerpt || '(없음)'}`,
    ...(note.repair ? [incidentRepairLine(note.repair)] : []),
    `- 처리: 비상 재구성, ${INCIDENT_LEVEL_LABEL[note.level]} 단계. 대체하거나 제거한 항목: ${replaced.length > 0 ? replaced.join(', ') : '없음'}`,
    note.repair ? '- 이 턴은 준비를 다시 한 뒤 이어서 진행합니다.' : '- 이 턴은 자동으로 재시도했습니다.',
    ...(note.affected ? incidentAffectedLines(note.affected, note.category) : []),
  ].join('\n');
}

/** How many records the repair cut or rolled back, and what it found again. */
function incidentRepairLine(repair: IncidentRepairText): string {
  const removed = String(repair.removedCount);
  const kept = String(repair.keptCount);
  const repaired = {
    prefix: `손상된 기록부터 ${removed}건을 잘라 내고 앞의 ${kept}건을 유지함`,
    snapshot: `읽을 수 있는 부분에 사용자 메시지가 없어 ${String(repair.snapshotGeneration ?? '?')}세대 스냅샷(${kept}건)으로 롤백함. 원래 기록 ${removed}건은 더 이상 쓰지 않음`,
    empty: `읽을 수 있는 부분에 사용자 메시지도 스냅샷도 없어 빈 기록에서 시작함. 원래 기록 ${removed}건은 더 이상 쓰지 않음`,
  }[repair.kind];
  const recalled =
    repair.recalledCount > 0
      ? `; 대화 기록에서 아직 답변하지 않은 사용자 메시지 ${String(repair.recalledCount)}건을 되찾음`
      : '';
  return `- 기록 복구: ${repaired}${recalled}.`;
}

/** How the soft line shortened a message's own words (emergency/fit.ts). */
const INCIDENT_SHORTENED = {
  preview: '원문이 너무 길어 앞부분과 끝부분만 남김',
  file: '원문이 너무 길어 파일에 저장함',
} as const;

function incidentAffectedLines(
  affected: NonNullable<IncidentNoteText['affected']>,
  category: IncidentNoteText['category'],
): string[] {
  const named = affected.named.map((item) => {
    const names = item.media ? `(${item.names.length > 0 ? item.names.join(', ') : '첨부 파일'})` : '';
    const how = item.shortened
      ? `${item.media ? '，' : ' '}${INCIDENT_SHORTENED[item.shortened]}`
      : '';
    return `메시지 ${item.messageId}${names}${how}`;
  });
  const items =
    affected.unlisted === 0
      ? named
      : [
          ...named,
          `${named.length > 0 ? '그 밖에' : '모두'} ${String(affected.unlisted)}건의 메시지는 하나씩 나열하지 않았으며, 대화에 있는 자리 표시에 메시지 ID와 파일 이름이 적혀 있음`,
        ];
  return [
    `- 영향을 받은 사용자 내용: ${items.join('; ')}${affected.media ? '. 그중 이미지와 동영상은 텍스트 설명으로 바뀜' : ''}.`,
    incidentTellUserOnce(tellSubject(affected), tellExample(affected, category)),
  ];
}

/** Items the tell-once line names one by one; with more it points at the list. */
const TELL_NAMED_MAX = 3;

/** What the tell-once line names: the files, else the messages, as the affected line lists them. */
function tellSubject(affected: NonNullable<IncidentNoteText['affected']>): string {
  if (affected.unlisted > 0 || affected.named.length > TELL_NAMED_MAX) return '위에 나열한 내용';
  const named = affected.named.map((item) =>
    item.media && item.names.length > 0 ? item.names.join(', ') : `메시지 ${item.messageId}`,
  );
  return named.join('、');
}

/** The sentence the tell-once line offers: what the user sees named, and one thing to do about it. */
function tellExample(
  affected: NonNullable<IncidentNoteText['affected']>,
  category: IncidentNoteText['category'],
): string {
  if (!affected.media) {
    const one = affected.named.length + affected.unlisted === 1;
    return `방금 보내신 ${one ? '메시지가' : '메시지들이'} 너무 길어 전부 활용하지 못했으니, 다음에는 여러 번 나눠서 보내 주세요.`;
  }
  const listed = affected.unlisted === 0 && affected.named.length <= TELL_NAMED_MAX;
  const files = listed ? affected.named.flatMap((item) => (item.media ? item.names : [])) : [];
  const what = files.length > 0 ? files.join(', ') : '보내신 첨부 파일들';
  const action = category === 'bad_request' ? '형식을 바꿔서 다시 보내 주세요' : '장수를 줄이거나 나눠서 보내 주세요';
  return `${what}을(를) 이번에는 바로 사용하지 못했으니, 다음에는 ${action}.`;
}

// What the rebuild moved out of the foreground (emergency/content.ts, emergency/fit.ts).

type MovedMedia = 'image' | 'video';

const MOVED_MEDIA_LABEL: Readonly<Record<MovedMedia, string>> = { image: '이미지', video: '동영상' };

/** A saved file, with the line-cut copy when a line of it is too long for the read tool. */
export function movedFilePath(path: string, readablePath?: string): string {
  return readablePath ? `${path}(한 줄이 너무 길면 줄 단위로 나눈 사본 ${readablePath}을(를) 읽으세요)` : path;
}

/** A tool result moved into a file whole. */
export function movedToolResultText(toolName: string, toolCallId: string, path: string): string {
  return `도구 결과를 컨텍스트 밖으로 옮겼습니다(${toolName}, 호출 ${toolCallId}): 전문은 파일 ${path}에 저장되어 있으니 필요할 때 읽으세요.`;
}

/** A tool result's image or video moved into a file, in its place. */
export function movedToolMediaPlaceholder(type: MovedMedia, path: string): string {
  return `[도구 결과의 ${MOVED_MEDIA_LABEL[type]}을(를) 컨텍스트 밖으로 옮겨 파일 ${path}에 저장했으니 필요할 때 읽으세요.]`;
}

/** The line naming the file a tool result's image or video went into. */
export function savedToolMediaLine(type: MovedMedia, path: string): string {
  return `결과의 ${MOVED_MEDIA_LABEL[type]}은(는) 파일 ${path}에 저장되었습니다.`;
}

/** A user's image or video replaced by its description; without an asset, its message. */
export function mediaPlaceholderText(
  type: MovedMedia,
  messageId: string,
  asset?: { readonly assetId: string; readonly name: string; readonly description?: string },
): string {
  const label = MOVED_MEDIA_LABEL[type];
  if (!asset)
    return `[${label}을(를) 텍스트 설명으로 바꿈: 메시지 ${messageId}의 첨부 파일 하나이며, 원본은 conversation_read로 메시지 ID를 지정해 읽으세요.]`;
  const description = asset.description ?? '저장된 설명 없음';
  return `[${label}을(를) 텍스트 설명으로 바꿈: 자산 ID ${asset.assetId}, 파일 이름 ${asset.name}, 설명: ${description}. 원본은 자산 ID로 읽으세요.]`;
}

/** A placeholder's rough length: what a replaced image or video weighs in the retention shares. */
export const MEDIA_PLACEHOLDER_WEIGHT =
  '[이미지를 텍스트 설명으로 바꿈: 자산 ID, 파일 이름, 설명. 원본은 자산 ID로 읽으세요.]';

/** An over-long user message as its head and tail; `path` when the whole of it went into a file. */
export function userMessagePreviewText(input: {
  readonly messageId: string;
  readonly body: string;
  readonly path?: string;
  readonly assets: readonly { readonly assetId: string; readonly name: string }[];
}): string {
  const { messageId, assets } = input;
  return [
    `사용자 메시지가 너무 길어 여기에는 앞부분과 끝부분만 남겼습니다(메시지 ID：${messageId}).`,
    input.body,
    `전체 원문은 conversation_read로 메시지 ID ${messageId}을(를) 지정해 읽으세요.`,
    ...(input.path === undefined ? [] : [`전문은 파일 ${input.path}에 따로 저장되어 있으니 필요할 때 읽으세요.`]),
    ...(assets.length > 0
      ? [`첨부 파일: ${assets.map((asset) => `${asset.name}(자산 ID ${asset.assetId})`).join(', ')}`]
      : []),
  ].join('\n');
}

/** An over-long tool result as its head and tail, the whole of it in a file. */
export function toolResultPreviewText(input: {
  readonly toolName: string;
  readonly toolCallId: string;
  readonly body: string;
  readonly path: string;
  readonly mediaLines: readonly string[];
}): string {
  return [
    `도구 결과가 너무 길어 여기에는 앞부분과 끝부분만 남겼습니다(${input.toolName}, 호출 ${input.toolCallId}).`,
    input.body,
    `전문은 파일 ${input.path}에 저장되어 있으니 필요할 때 읽으세요.`,
    ...input.mediaLines,
  ].join('\n');
}

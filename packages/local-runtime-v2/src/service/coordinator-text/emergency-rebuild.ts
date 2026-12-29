/**
 * Reader: Bunny's main conversation model, in a segment an emergency rebuild opened.
 * Injected: when an emergency rebuild replaces a failing Turn's history: the incident notes of
 * the handoff header's Irregularities section, the summary note of a safety-level header, and the
 * notes that stand in place of what the rebuild moved out of the foreground (tool results,
 * images and videos, over-long user messages). The parts of a previous header the rebuild reads
 * back (the carried summary and incident notes) are named here too.
 * Cache: written into the rebuilt history; the header and the notes open the new segment's
 * cached prefix.
 */

// The handoff header (turn-system/compaction/segment/emergency/handoff.ts, compose.ts).

/** Heading a carried summary in another format gets, whole. */
export const EMERGENCY_PREVIOUS_SUMMARY_HEADING = 'previous segment summary';

/** The summary section of a safety-level header. */
export const EMERGENCY_SAFETY_SUMMARY_NOTE =
  '(This segment was opened by a safety-level emergency rebuild and does not carry the handoff summary of the previous segment. Use conversation_search to find anything earlier.)';

/** The line of a note that tells Bunny what to say to the user (spec 5.4). */
export const INCIDENT_TELL_USER_PREFIX = '- Tell the user: ';

/** What Bunny tells the user about the affected content it names, once, in one sentence like the example. */
function incidentTellUserOnce(subject: string, example: string): string {
  return `${INCIDENT_TELL_USER_PREFIX}the next time you speak to the user, say in one sentence, in the user's language, that ${subject} could not be used directly and what the user can do about it, for example: “${example}” Say both things in that one sentence, and do not add another sentence about how it was handled (such as having read the original again). Say it even if you later read the original again, and once you have said it, do not bring it up again. Say only this: other content in the conversation that was replaced by text descriptions need not be mentioned. Do not mention internal causes such as the rebuild, fallbacks or error codes either.`;
}

/** The same request in a note carried into a later rebuild's header. */
export const INCIDENT_TOLD_USER_BEFORE =
  '- Tell the user: this note is about an earlier incident. If you have already told the user, do not bring it up again. If you have not, say in one sentence, the next time you speak to the user, which of the content above could not be used and what the user can do about it. Do not mention internal causes such as the rebuild or error codes.';

const INCIDENT_CATEGORY_LABEL = {
  context_overflow: 'context window exceeded',
  request_too_large: 'request too large',
  image_limit: 'too many images',
  safety: 'safety refusal',
  bad_request: 'other 400',
  server_error: 'server error',
  incomplete_stream: 'incomplete stream',
  empty_response: 'empty response reported as an error',
  unknown: 'unknown error',
  host_internal: 'host internal failure',
  output_limit_exhausted: 'output limit retries exhausted',
  history_corrupted: 'history file corrupted',
  builtin_config_corrupted: 'built-in configuration corrupted',
  optional_injection: 'optional injection unreadable',
} as const;

const INCIDENT_LEVEL_LABEL = {
  standard: 'standard',
  image: 'image',
  tight: 'tight',
  safety: 'safety',
} as const;

const INCIDENT_REPLACED_LABEL: Readonly<Record<string, string>> = {
  image: 'images',
  video: 'videos',
  thinking: 'thinking blocks',
  tool_result: 'tool results',
  user_message: 'user messages',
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
    ({ kind, count }) => `${INCIDENT_REPLACED_LABEL[kind] ?? kind}: ${String(count)}`,
  );
  return [
    `### ${note.time} (Turn ${note.turnId})`,
    `- Failure category: ${INCIDENT_CATEGORY_LABEL[note.category]}`,
    `- Error code: ${note.errorCode === undefined ? 'none' : String(note.errorCode)}`,
    `- Excerpt of the original error: ${note.excerpt || '(none)'}`,
    ...(note.repair ? [incidentRepairLine(note.repair)] : []),
    `- Handling: emergency rebuild, ${INCIDENT_LEVEL_LABEL[note.level]} level. Replaced or removed: ${replaced.length > 0 ? replaced.join(', ') : 'none'}`,
    note.repair ? '- This Turn was prepared again and goes on.' : '- This Turn was retried automatically.',
    ...(note.affected ? incidentAffectedLines(note.affected, note.category) : []),
  ].join('\n');
}

/** How many records the repair cut or rolled back, and what it found again. */
function incidentRepairLine(repair: IncidentRepairText): string {
  const removed = String(repair.removedCount);
  const kept = String(repair.keptCount);
  const repaired = {
    prefix: `cut the records from the corrupted one on (records removed: ${removed}) and kept the ones before it (records kept: ${kept})`,
    snapshot: `the readable part held no user message, so the history was rolled back to snapshot generation ${String(repair.snapshotGeneration ?? '?')} (records: ${kept}); the original history (records: ${removed}) is no longer used`,
    empty: `the readable part held no user message and there was no snapshot, so the history starts empty; the original history (records: ${removed}) is no longer used`,
  }[repair.kind];
  const recalled =
    repair.recalledCount > 0
      ? `; user messages not yet replied to, recovered from the conversation record: ${String(repair.recalledCount)}`
      : '';
  return `- History repair: ${repaired}${recalled}.`;
}

/** How the soft line shortened a message's own words (emergency/fit.ts). */
const INCIDENT_SHORTENED = {
  preview: 'its text was too long, so only the beginning and end were kept',
  file: 'its text was too long, so it was saved to a file',
} as const;

function incidentAffectedLines(
  affected: NonNullable<IncidentNoteText['affected']>,
  category: IncidentNoteText['category'],
): string[] {
  const named = affected.named.map((item) => {
    const names = item.media ? ` (${item.names.length > 0 ? item.names.join(', ') : 'attachments'})` : '';
    const how = item.shortened ? `, ${INCIDENT_SHORTENED[item.shortened]}` : '';
    return `message ${item.messageId}${names}${how}`;
  });
  const items =
    affected.unlisted === 0
      ? named
      : [
          ...named,
          `${named.length > 0 ? 'further messages' : 'messages'} not listed one by one: ${String(affected.unlisted)} (their placeholders in the conversation give the message IDs and file names)`,
        ];
  return [
    `- Affected user content: ${items.join('; ')}${affected.media ? '. The images and videos among it were replaced by text descriptions' : ''}.`,
    incidentTellUserOnce(tellSubject(affected), tellExample(affected, category)),
  ];
}

/** Items the tell-once line names one by one; with more it points at the list. */
const TELL_NAMED_MAX = 3;

/** What the tell-once line names: the files, else the messages, as the affected line lists them. */
function tellSubject(affected: NonNullable<IncidentNoteText['affected']>): string {
  if (affected.unlisted > 0 || affected.named.length > TELL_NAMED_MAX) return 'the content listed above';
  const named = affected.named.map((item) =>
    item.media && item.names.length > 0 ? item.names.join(', ') : `message ${item.messageId}`,
  );
  return named.join(', ');
}

/** The sentence the tell-once line offers: what the user sees named, and one thing to do about it. */
function tellExample(
  affected: NonNullable<IncidentNoteText['affected']>,
  category: IncidentNoteText['category'],
): string {
  if (!affected.media) {
    const one = affected.named.length + affected.unlisted === 1;
    return `The ${one ? 'message you just sent was' : 'messages you just sent were'} too long to use in full; next time, please send it in several parts.`;
  }
  const listed = affected.unlisted === 0 && affected.named.length <= TELL_NAMED_MAX;
  const files = listed ? affected.named.flatMap((item) => (item.media ? item.names : [])) : [];
  const what = files.length > 0 ? files.join(', ') : 'The attachments you sent';
  const action = category === 'bad_request' ? 'try sending another format' : 'send fewer at a time or send them separately';
  return `${what} could not be used directly this time; next time, please ${action}.`;
}

// What the rebuild moved out of the foreground (emergency/content.ts, emergency/fit.ts).

type MovedMedia = 'image' | 'video';

const MOVED_MEDIA_LABEL: Readonly<Record<MovedMedia, string>> = { image: 'image', video: 'video' };

/** A saved file, with the line-cut copy when a line of it is too long for the read tool. */
export function movedFilePath(path: string, readablePath?: string): string {
  return readablePath ? `${path} (if a line is too long, read the line-split copy ${readablePath})` : path;
}

/** A tool result moved into a file whole. */
export function movedToolResultText(toolName: string, toolCallId: string, path: string): string {
  return `Tool result moved out of the context (${toolName}, call ${toolCallId}): the full text is saved in the file ${path}; read it when needed.`;
}

/** A tool result's image or video moved into a file, in its place. */
export function movedToolMediaPlaceholder(type: MovedMedia, path: string): string {
  return `[A tool result ${MOVED_MEDIA_LABEL[type]} was moved out of the context and saved in the file ${path}; read it when needed.]`;
}

/** The line naming the file a tool result's image or video went into. */
export function savedToolMediaLine(type: MovedMedia, path: string): string {
  return `The ${MOVED_MEDIA_LABEL[type]} in the result is saved in the file ${path}.`;
}

/** A user's image or video replaced by its description; without an asset, its message. */
export function mediaPlaceholderText(
  type: MovedMedia,
  messageId: string,
  asset?: { readonly assetId: string; readonly name: string; readonly description?: string },
): string {
  const label = MOVED_MEDIA_LABEL[type];
  if (!asset)
    return `[${label} replaced by this text: it is an attachment of message ${messageId}; read the original with conversation_read by message ID.]`;
  const description = asset.description ?? 'no description saved';
  return `[${label} replaced by a text description: asset ID ${asset.assetId}, file name ${asset.name}, description: ${description}. Read the original by asset ID.]`;
}

/** A placeholder's rough length: what a replaced image or video weighs in the retention shares. */
export const MEDIA_PLACEHOLDER_WEIGHT =
  '[image replaced by a text description: asset ID, file name, description. Read the original by asset ID.]';

/** An over-long user message as its head and tail; `path` when the whole of it went into a file. */
export function userMessagePreviewText(input: {
  readonly messageId: string;
  readonly body: string;
  readonly path?: string;
  readonly assets: readonly { readonly assetId: string; readonly name: string }[];
}): string {
  const { messageId, assets } = input;
  return [
    `The user message was too long, so only its beginning and end are kept here (message ID: ${messageId}).`,
    input.body,
    `Read the full original with conversation_read, message ID ${messageId}.`,
    ...(input.path === undefined ? [] : [`The full text is also saved in the file ${input.path}; read it when needed.`]),
    ...(assets.length > 0
      ? [`Attachments: ${assets.map((asset) => `${asset.name} (asset ID ${asset.assetId})`).join(', ')}`]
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
    `The tool result was too long, so only its beginning and end are kept here (${input.toolName}, call ${input.toolCallId}).`,
    input.body,
    `The full text is saved in the file ${input.path}; read it when needed.`,
    ...input.mediaLines,
  ].join('\n');
}

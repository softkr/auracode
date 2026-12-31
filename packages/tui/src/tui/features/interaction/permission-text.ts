/**
 * Plain wording for what a permission request carries. The runtime explains a decision in the
 * terms of its own rule engine; a person deciding needs one sentence and a rule they can read.
 */

/** Wrappers the runtime puts in front of the sentence that matters. */
const REASON_WRAPPERS: readonly RegExp[] = [
  /^PTC에서 요청:\s*/u,
  /^(?:Needs confirmation|확인 필요):\s*/u,
  /^bash subcommand decision for ".*?"\.\s+(?=(?:Needs confirmation|Allowed|Blocked):)/su,
  /^bash 하위 명령 ".*?"의 판정입니다\.\s+(?=(?:확인 필요|허용됨|거부됨|Needs confirmation|Allowed|Blocked):)/su,
];

const REASON_SENTENCES: readonly (readonly [RegExp, (match: RegExpExecArray) => string])[] = [
  [
    /^No matching permission rule for command: /su,
    () => 'No permission rule covers this command yet.',
  ],
  [
    /^No permission rule matched for tool ".*"\.?$/su,
    () => 'No permission rule covers this tool yet.',
  ],
  [/^Tool ".*" requires user interaction\.?$/su, () => 'This tool always asks first.'],
  [
    /^filesystem path is outside the workspace or configured allow paths\. Path: (.+)$/su,
    (match) => `Outside this workspace: ${match[1] ?? ''}`,
  ],
  [
    /^matched (global|agent|session) ask permission rule for (.+?)\.?$/su,
    (match) => `Your ${match[1] ?? ''} rule for ${match[2] ?? ''} asks every time.`,
  ],
  [
    /^sensitive credential or system-secret read requires .*? Reason: (.+?)\.?$/su,
    (match) => `This may read passwords or keys: ${match[1] ?? ''}.`,
  ],
  [
    /^command opens a raw shell\/network channel .*? Reason: (.+?)\.?$/su,
    (match) => `This opens a direct shell or network connection: ${match[1] ?? ''}.`,
  ],
  [
    /^(?:system secret|credential or private-key) access requires .*? Path: (.+?)\. Reason: (.+?)\.?$/su,
    (match) => `This may reach passwords or keys in ${match[1] ?? ''}: ${match[2] ?? ''}.`,
  ],
  [
    /^Environment secret read: .+$/su,
    () => 'This may read passwords or keys from the environment.',
  ],
];

/**
 * The reason as one plain sentence. Anything the table does not know is kept word for word, so an
 * unfamiliar warning is never lost.
 */
export function describePermissionReason(reason: string): string {
  let text = reason.trim();
  for (let previous = ''; previous !== text; ) {
    previous = text;
    for (const wrapper of REASON_WRAPPERS) text = text.replace(wrapper, '');
  }
  for (const [pattern, describe] of REASON_SENTENCES) {
    const match = pattern.exec(text);
    if (match) return describe(match);
  }
  return text || reason;
}

/** The runtime marks requests made inside a program with its own abbreviation. */
export function describePermissionTool(description: string): string {
  return description.replace(/^PTC:\s*/u, '');
}

/** The tokens of a rule saved as an argument list, or nothing for any other kind of rule. */
export function parseArgvRule(rule: string): readonly string[] | undefined {
  if (!rule.startsWith('[')) return undefined;
  try {
    const parsed: unknown = JSON.parse(rule);
    return Array.isArray(parsed) && parsed.every((item) => typeof item === 'string')
      ? (parsed as string[])
      : undefined;
  } catch {
    return undefined;
  }
}

/**
 * A rule the way it would be typed. Argument lists match by prefix, which the closing `*` says; an
 * argument with any other character than the plain ones is quoted, so a literal `*` differs.
 */
export function formatPermissionRule(rule: string): string {
  const argv = parseArgvRule(rule.trim());
  if (!argv || argv.length === 0) return rule;
  const words = argv.map((token) =>
    /^[\p{L}\p{N}_@%+=:,./~-]+$/u.test(token) ? token : JSON.stringify(token),
  );
  return `${words.join(' ')} *`;
}

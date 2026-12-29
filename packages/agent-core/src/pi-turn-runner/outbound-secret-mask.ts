import type { Message } from '@earendil-works/pi-ai';

/**
 * Masks credentials and high-confidence personal identifiers in the text a
 * provider receives. Applied to the temporary request copy only: persisted
 * history and tool execution keep the real values.
 *
 * Built for Korean, English and digits. Korean text has no spaces between
 * words the way English does, so keys are matched without `\b` (ASCII-only in
 * JS, so it misfires next to Hangul). Digits from Korean IME input may be
 * full-width (０-９, －), so digit classes accept both forms.
 *
 * Deterministic on purpose, so a replayed history masks identically on every
 * request and the provider's prompt cache stays valid.
 */

const DIGIT = '[0-9０-９]';
const DASH = '[-‐‑–－]';
const DASH_OR_SPACE = '[-‐‑–－ ]';
const NOT_DIGIT_BEFORE = '(?<![0-9０-９])';
const NOT_DIGIT_AFTER = '(?![0-9０-９])';

// English and Korean names for a credential. Token names are kept apart: a
// usage count such as `토큰: 500` is not a secret.
const GENERIC_KEY =
  '(?:api[_\\s-]?(?:key|키)|access[_\\s-]?key|secret(?:[_-]?key)?|password|passwd|credentials?|private[_\\s-]?key|비밀번호|패스워드|비밀키|인증키|시크릿|암호)';
const TOKEN_KEY = '(?:token|토큰)';
const keyHead = (key: string): string => `(?<![A-Za-z0-9_])([A-Za-z0-9_.-]*?${key})`;
// Text that was serialized to JSON before it got here has backslashes before its quotes.
const QUOTE = `\\\\*["']`;
const SEPARATOR = `((?:${QUOTE})?\\s*[:=]\\s*)`;
const QUOTED_VALUE = `(${QUOTE})(?!\\[REDACTED)[^"'\\n]{4,}\\3`;
// Environment variable names, upper case only: `DB_PASS`, `MYSQL_PWD`, `API_KEY_PROD`.
// The suffixes are a fixed list, so that `TOKEN_URL` and `MAX_TOKEN_COUNT` stay readable.
const ENV_KEY_HEAD =
  '(?<![A-Za-z0-9_])([A-Z0-9_]*(?:_PASS|_PWD|(?:API_KEY|ACCESS_KEY|SECRET_KEY|PRIVATE_KEY|SECRET|PASSWORD|TOKEN)_(?:BASE|PROD|PRODUCTION|STAGING|DEV|TEST|LIVE|V?[0-9]+)))';
// A value ends at whitespace, quotes, brackets and code punctuation. Hangul is allowed.
const VALUE_CHAR = '[^\\s"\'\\u0060,;{}()[\\]<>]';
// Korean particle or ending between a label and its value: "비밀번호는 …", "여권번호: …".
const KO_PARTICLE = '((?:은|는|이|가|을|를)?\\s*[:=]?\\s*)';
const ASCII_SECRET_CHAR = '[A-Za-z0-9!@#$%^&*_.+-]';

// `codeExempt` rules are skipped for file-reading tool results. Emails and
// private addresses appear in source as config values and test fixtures, and
// masking them there would change the code the model is working on. Every
// other rule still applies to file contents.
const TEXT_RULES: ReadonlyArray<{ pattern: RegExp; replace: string; codeExempt?: boolean }> = [
  {
    pattern: /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z0-9 ]*PRIVATE KEY-----|$)/g,
    replace: '[REDACTED:private-key]',
  },
  {
    pattern: /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g,
    replace: '[REDACTED:token]',
  },
  {
    pattern:
      /\b(?:sk-[A-Za-z0-9_-]{16,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|glpat-[A-Za-z0-9_-]{20,}|npm_[A-Za-z0-9]{36}|[sr]k_(?:live|test)_[A-Za-z0-9]{16,}|(?:xox[abprs]|xapp)-[A-Za-z0-9-]{10,}|(?:A3T[A-Z0-9]|AKIA|AGPA|AIDA|AROA|AIPA|ANPA|ANVA|ASIA)[A-Z0-9]{16}|AIza[0-9A-Za-z_-]{35})/g,
    replace: '[REDACTED:token]',
  },
  {
    pattern: /(\b[a-z][a-z0-9+.-]*:\/\/)[^\s/:@]*:[^\s/@]+@/gi,
    replace: '$1[REDACTED:credential]@',
  },
  {
    pattern: new RegExp(
      `(authorization(?:${QUOTE})?\\s*[:=]\\s*(?:${QUOTE})?(?:(?:Basic|Digest|Bearer|Token)\\s+)?)(?=${VALUE_CHAR}{4,})${VALUE_CHAR}*${DIGIT}${VALUE_CHAR}*`,
      'gi',
    ),
    replace: '$1[REDACTED:credential]',
  },
  {
    pattern: /(\bBearer\s+)[A-Za-z0-9._~+/=-]{12,}/gi,
    replace: '$1[REDACTED:credential]',
  },
  // Quoted values are always credentials here.
  {
    pattern: new RegExp(
      `${keyHead(`(?:${GENERIC_KEY}|${TOKEN_KEY})`)}${SEPARATOR}${QUOTED_VALUE}`,
      'gi',
    ),
    replace: '$1$2$3[REDACTED:credential]$3',
  },
  {
    pattern: new RegExp(`${ENV_KEY_HEAD}${SEPARATOR}${QUOTED_VALUE}`, 'g'),
    replace: '$1$2$3[REDACTED:credential]$3',
  },
  {
    pattern: new RegExp(
      `${ENV_KEY_HEAD}${SEPARATOR}(?=${VALUE_CHAR}{4,})${VALUE_CHAR}*${DIGIT}${VALUE_CHAR}*`,
      'g',
    ),
    replace: '$1$2[REDACTED:credential]',
  },
  // Unquoted values must contain a digit: code such as `apiKey: turn.llm.apiKey`
  // or `token: string` names identifiers and types, and masking those would
  // corrupt what the model reads.
  {
    pattern: new RegExp(
      `${keyHead(GENERIC_KEY)}${SEPARATOR}(?=${VALUE_CHAR}{4,})${VALUE_CHAR}*${DIGIT}${VALUE_CHAR}*`,
      'gi',
    ),
    replace: '$1$2[REDACTED:credential]',
  },
  // Token values are mixed: letters and digits. A count such as `토큰: 500` or
  // `토큰: 500개` has no ASCII letter and passes.
  {
    pattern: new RegExp(
      `${keyHead(TOKEN_KEY)}${SEPARATOR}(?=${VALUE_CHAR}{4,})(?=${VALUE_CHAR}*[A-Za-z])${VALUE_CHAR}*${DIGIT}${VALUE_CHAR}*`,
      'gi',
    ),
    replace: '$1$2[REDACTED:credential]',
  },
  // Korean prose: "비밀번호는 abc1234입니다" (digit required) or
  // "비밀번호는 correcthorse입니다" (8+ ASCII characters ending at a Korean
  // ending, space, punctuation or end of text). "비밀번호 변경 방법" stays readable.
  {
    pattern: new RegExp(
      `(비밀번호|패스워드|암호|비밀키|인증키|시크릿|API 키)${KO_PARTICLE}(?:(?=${ASCII_SECRET_CHAR}*${DIGIT})${ASCII_SECRET_CHAR}{4,}|[A-Za-z0-9!@#$%^&*_+-]{8,}(?=[가-힣\\s.,!?。]|$))`,
      'gi',
    ),
    replace: '$1$2[REDACTED:credential]',
  },
  // Passport: the number is only recognised after a 여권/passport label, because
  // letter-plus-digits strings are too common to match on shape alone.
  {
    pattern: new RegExp(
      `(여권(?:\\s*번호)?|passport(?:\\s*(?:no|number))?)${KO_PARTICLE}[A-Za-z]{1,2}${DIGIT}{7,8}${NOT_DIGIT_AFTER}`,
      'gi',
    ),
    replace: '$1$2[REDACTED:passport]',
  },
  // Bank account: same label rule as passports, since account formats differ by bank.
  {
    pattern: new RegExp(
      `(계좌(?:\\s*번호)?|account(?:\\s*(?:no|number))?)${KO_PARTICLE}(?:${DIGIT}{2,6}(?:${DASH_OR_SPACE}${DIGIT}{2,8}){1,4}|${DIGIT}{10,16})${NOT_DIGIT_AFTER}`,
      'gi',
    ),
    replace: '$1$2[REDACTED:account]',
  },
  // Korean mobile numbers: 010-1234-5678, 01012345678, +82 10 1234 5678.
  {
    pattern: new RegExp(
      `${NOT_DIGIT_BEFORE}(?:\\+82${DASH_OR_SPACE}?|[0０])[1１][016789０１６７８９]${DASH_OR_SPACE}?${DIGIT}{3,4}${DASH_OR_SPACE}?${DIGIT}{4}${NOT_DIGIT_AFTER}`,
      'g',
    ),
    replace: '[REDACTED:phone]',
  },
  // Landline: area code plus separators, e.g. 02-123-4567, 031-123-4567. The
  // separator is required so that bare digit runs are left alone.
  {
    pattern: new RegExp(
      `${NOT_DIGIT_BEFORE}(?:02|0[3-6][1-5]|070)${DASH_OR_SPACE}${DIGIT}{3,4}${DASH_OR_SPACE}${DIGIT}{4}${NOT_DIGIT_AFTER}`,
      'g',
    ),
    replace: '[REDACTED:phone]',
  },
  // Email addresses. Runs after the URL rule, so "user:pass@host" is already masked.
  {
    pattern: /\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/g,
    replace: '[REDACTED:email]',
    codeExempt: true,
  },
  // Private network addresses (RFC 1918). Loopback and public addresses are left alone.
  {
    pattern:
      /\b(?:10\.(?:[0-9]{1,3}\.){2}[0-9]{1,3}|172\.(?:1[6-9]|2[0-9]|3[01])\.[0-9]{1,3}\.[0-9]{1,3}|192\.168\.[0-9]{1,3}\.[0-9]{1,3})\b/g,
    replace: '[REDACTED:private-ip]',
    codeExempt: true,
  },
];

const RESIDENT_NUMBER_CANDIDATE = new RegExp(
  `${NOT_DIGIT_BEFORE}(${DIGIT}{6})${DASH}([1-8１-８]${DIGIT}{6})${NOT_DIGIT_AFTER}`,
  'g',
);

const CARD_CANDIDATE = new RegExp(
  `${NOT_DIGIT_BEFORE}[3-6３-６](?:[ －-]?${DIGIT}){12,18}${NOT_DIGIT_AFTER}`,
  'g',
);

function toAsciiDigits(text: string): string {
  return text.replace(/[０-９]/g, (digit) => String.fromCharCode(digit.charCodeAt(0) - 0xfee0));
}

// Birth month and day must exist, and the check digit of the 13-digit number must match.
function passesResidentNumberCheck(digits: string): boolean {
  const month = Number(digits.slice(2, 4));
  const day = Number(digits.slice(4, 6));
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const weights = [2, 3, 4, 5, 6, 7, 8, 9, 2, 3, 4, 5];
  const sum = weights.reduce((total, weight, index) => total + Number(digits[index]) * weight, 0);
  return (11 - (sum % 11)) % 10 === Number(digits[12]);
}

// The dash is required: without it, 13-digit timestamps and order numbers would
// match. The check digit rejects most other 6-7 digit pairs.
function maskResidentNumbers(text: string): string {
  return text.replace(RESIDENT_NUMBER_CANDIDATE, (match, front: string, back: string) =>
    passesResidentNumberCheck(toAsciiDigits(front + back)) ? '[REDACTED:rrn]' : match,
  );
}

function passesLuhn(digits: string): boolean {
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let digit = Number(digits[i]);
    if (double) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    double = !double;
  }
  return sum % 10 === 0;
}

function maskCardNumbers(text: string): string {
  return text.replace(CARD_CANDIDATE, (candidate) =>
    passesLuhn(toAsciiDigits(candidate.replace(/[ －-]/g, '')))
      ? '[REDACTED:card]'
      : candidate,
  );
}

// Tool results whose text is file content or search hits from the workspace.
const FILE_CONTENT_TOOL_NAMES: ReadonlySet<string> = new Set(['read', 'grep']);

export function maskSecretsInText(text: string, options: { fileContent?: boolean } = {}): string {
  let masked = text;
  for (const { pattern, replace, codeExempt } of TEXT_RULES) {
    if (options.fileContent && codeExempt) continue;
    masked = masked.replace(pattern, replace);
  }
  return maskCardNumbers(maskResidentNumbers(masked));
}

function maskTextBlocks<T extends { type: string }>(
  blocks: readonly T[],
  options: { fileContent?: boolean } = {},
): T[] {
  return blocks.map((block) =>
    block.type === 'text' && 'text' in block && typeof block.text === 'string'
      ? { ...block, text: maskSecretsInText(block.text, options) }
      : block,
  );
}

/**
 * Mask a whole provider request context: the system prompt and every message.
 * Tool definitions are app-authored and are not masked.
 */
export function maskSecretsInContext<C extends { systemPrompt?: string; messages: Message[] }>(
  context: C,
): C {
  return {
    ...context,
    messages: maskSecretsInMessages(context.messages),
    ...(context.systemPrompt === undefined
      ? {}
      : { systemPrompt: maskSecretsInText(context.systemPrompt) }),
  };
}

/**
 * Mask text content of provider-bound messages. Thinking blocks and tool-call
 * arguments are left as they are: thinking is signed by the provider, and
 * arguments must replay exactly as the model produced them.
 */
export function maskSecretsInMessages(messages: Message[]): Message[] {
  return messages.map((message): Message => {
    if (message.role === 'user') {
      return typeof message.content === 'string'
        ? { ...message, content: maskSecretsInText(message.content) }
        : { ...message, content: maskTextBlocks(message.content) };
    }
    if (message.role === 'assistant') {
      return { ...message, content: maskTextBlocks(message.content) };
    }
    const fileContent = FILE_CONTENT_TOOL_NAMES.has(message.toolName);
    return { ...message, content: maskTextBlocks(message.content, { fileContent }) };
  });
}

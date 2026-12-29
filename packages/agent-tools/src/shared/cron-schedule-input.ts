/** 어댑터가 `after`/`at`, `every` 입력을 해석할 때 쓰는 고정된 검증 오류. */
export class LocalMavisCronValidationError extends Error {
  readonly status = 400;
  readonly statusCode = 400;
  readonly code = 'CRON_VALIDATION_ERROR';

  constructor(message: string) {
    super(message);
    this.name = 'LocalMavisCronValidationError';
  }
}

/**
 * `cron_create` 생성 진입점의 예약값: 작업 전용 세션을 만들고 이후 실행에서 계속 재사용한다.
 *
 * 도구 생성 입력에만 나타난다. 런타임은 이를 「아직 실제 ID에 바인딩되지 않은」 pending
 * 대상으로 번역하고, 데스크톱이나 클라우드가 첫 실행 때 전용 세션을 만들어 바인딩한다. 이 값으로 세션을 조회하거나,
 * 실제 대상 ID로 영속화하거나, 실제 ID가 필요한 요청에 넘기는 것은 금지한다.
 */
export const CRON_FIXED_SESSION_ID = 'fixed';

/** 대소문자와 앞뒤 공백을 `me`와 같은 방식으로 처리해, 같은 입력이 양쪽에서 다르게 해석되지 않게 한다. */
export function isCronFixedSessionId(value: unknown): boolean {
  return typeof value === 'string' && value.trim().toLowerCase() === CRON_FIXED_SESSION_ID;
}

/**
 * 생성 진입점에서 「작업 자체 대화」를 판정하는 유일한 곳: 명시적 `fixed` 또는 `session_id` 생략.
 *
 * 파라미터 검증과 handler는 반드시 이곳을 공유해야 한다. 그러지 않으면 공유 도구 정의가 알리는 생략 형태를 schema가
 * 막아 버리고, handler에 준비된 분기에는 영원히 도달할 수 없다.
 */
export function isCronDedicatedSessionTarget(
  session: { mode?: string; session_id?: string } | undefined,
): boolean {
  return (
    session?.mode === 'sessionId' &&
    (session.session_id === undefined || isCronFixedSessionId(session.session_id))
  );
}

export function isMeSessionSentinel(value: unknown): boolean {
  return typeof value === 'string' && value.trim().toLowerCase() === 'me';
}

/**
 * 생성 진입점의 이전 별칭 설명. `fixed`는 「작업 자체 대화」를 맡고, `me`는
 * `self_reminder`가 나타내는 현재 작업 후속 처리에만 속한다.
 */
export const CRON_CREATE_ME_REJECTED_MESSAGE =
  'session.session_id "me" is not accepted when creating a scheduled task. ' +
  'Use session_id "fixed" to give the task its own conversation that every run reuses, ' +
  'or pass a real session ID to bind an existing conversation. ' +
  'Use self_reminder for follow-up on the current conversation.';

// Desktop과 Cloud는 시간과 간격 해석을 공유해 입력 의미를 일치시킨다.

const DURATION_UNIT_MS: Record<string, number> = {
  ms: 1,
  s: 1000,
  m: 60_000,
  h: 3_600_000,
  d: 86_400_000,
  w: 604_800_000,
};

/**
 * `cron once` 요청의 절대 실행 시각을 해석한다. 단위는 Unix ms. 상대 시간 `after`와
 * 절대 시각 `at` 중 정확히 하나만 제공해야 하며, 결과는 현재 시각보다 반드시 늦어야 한다.
 */
export function parseOnceRunAtMs(
  req: { after?: string; at?: string | number; timezone?: string },
  now: number,
): number {
  const hasAfter = typeof req.after === 'string' && req.after.trim().length > 0;
  const hasAt = req.at !== undefined && String(req.at).trim().length > 0;
  if (hasAfter === hasAt) {
    throw new LocalMavisCronValidationError('cron once requires exactly one of `after` or `at`');
  }
  const runAtMs = hasAfter ? now + parseDurationMs(req.after!) : parseAtMs(req.at!, req.timezone);
  if (!Number.isFinite(runAtMs) || runAtMs <= now) {
    throw new LocalMavisCronValidationError('cron once target time must be in the future');
  }
  return runAtMs;
}

function parseAtMs(input: string | number, timezone: string | undefined): number {
  if (typeof input === 'number') {
    if (timezone) validateTimeZone(timezone);
    return input;
  }
  const raw = input.trim();
  if (timezone) validateTimeZone(timezone);
  if (/^\d+$/.test(raw)) return Number(raw);

  const wallClock = parseWallClockWithoutOffset(raw);
  if (timezone && wallClock) return zonedWallClockToEpochMs(wallClock, timezone);

  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?$/.test(raw)
    ? raw.replace(' ', 'T')
    : raw;
  const parsed = Date.parse(normalized);
  if (Number.isNaN(parsed)) {
    throw new LocalMavisCronValidationError(`Invalid cron once at time: ${JSON.stringify(input)}`);
  }
  return parsed;
}

type WallClockParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
};

function parseWallClockWithoutOffset(input: string): WallClockParts | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/.exec(input);
  if (!match) return undefined;
  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
    hour: Number(match[4]),
    minute: Number(match[5]),
    second: match[6] ? Number(match[6]) : 0,
  };
}

function validateTimeZone(timezone: string): void {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: timezone }).format(new Date(0));
  } catch {
    throw new LocalMavisCronValidationError(
      `Invalid cron once timezone: ${JSON.stringify(timezone)}`,
    );
  }
}

function zonedWallClockToEpochMs(parts: WallClockParts, timezone: string): number {
  const localAsUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  let utcMs = localAsUtc - getTimeZoneOffsetMs(timezone, localAsUtc);
  utcMs = localAsUtc - getTimeZoneOffsetMs(timezone, utcMs);

  const resolved = getWallClockParts(timezone, utcMs);
  if (
    resolved.year !== parts.year ||
    resolved.month !== parts.month ||
    resolved.day !== parts.day ||
    resolved.hour !== parts.hour ||
    resolved.minute !== parts.minute ||
    resolved.second !== parts.second
  ) {
    throw new LocalMavisCronValidationError(
      `Invalid cron once at time for timezone ${timezone}: nonexistent wall-clock time`,
    );
  }

  return utcMs;
}

function getTimeZoneOffsetMs(timezone: string, utcMs: number): number {
  const parts = getWallClockParts(timezone, utcMs);
  const zonedAsUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  return zonedAsUtc - utcMs;
}

function getWallClockParts(timezone: string, utcMs: number): WallClockParts {
  const formatted = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    hour12: false,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(new Date(utcMs));
  const value = (type: Intl.DateTimeFormatPartTypes) => {
    const part = formatted.find((item) => item.type === type)?.value;
    if (!part) throw new Error(`Missing ${type} while formatting timezone ${timezone}`);
    return Number(part);
  };
  return {
    year: value('year'),
    month: value('month'),
    day: value('day'),
    hour: value('hour'),
    minute: value('minute'),
    second: value('second'),
  };
}

function parseDurationMs(input: string): number {
  const raw = input.trim().toLowerCase();
  // Consume one anchored `<number><unit>` token at a time: a start-anchored pattern cannot be
  // retried from every offset, so long digit runs fail in linear rather than quadratic time.
  // `ms` must precede `m` so millisecond tokens are not split into minutes plus a stray `s`.
  const token = /^(\d+(?:\.\d+)?)(ms|s|m|h|d|w)/;
  let total = 0;
  let rest = raw;
  while (rest) {
    const match = token.exec(rest);
    if (!match) break;
    const amount = Number(match[1]);
    const unit = match[2]!;
    total += amount * DURATION_UNIT_MS[unit]!;
    rest = rest.slice(match[0].length);
  }
  if (!total || rest) {
    throw new LocalMavisCronValidationError(
      `Invalid cron once after duration: ${JSON.stringify(input)}`,
    );
  }
  return Math.floor(total);
}

/**
 * `cron self`의 `every` 간격을 5필드 Cron 표현식으로 변환한다. 간결한 시간 표기
 * `30s`, `5m`, `1h30m`, `2d12h`, `1w`를 지원하며, 5필드 또는 6필드 Cron 표현식은 그대로 전달한다.
 */
export function everyToCronExpression(every: string): string {
  const raw = every.trim().toLowerCase();
  if (!raw) {
    throw new LocalMavisCronValidationError(
      'cron self `every` is empty; try "5m" or a cron expression',
    );
  }
  if (/\s/.test(raw)) {
    const parts = raw.split(/\s+/);
    if (parts.length < 5 || parts.length > 6) {
      throw new LocalMavisCronValidationError(
        `cannot parse cron self interval ${JSON.stringify(every)}: expected a duration like "5m" or a 5-field cron expression`,
      );
    }
    return raw;
  }

  const seconds = parseIntervalSeconds(raw, every);
  return intervalSecondsToCron(seconds, every);
}

function isAsciiDigit(code: number): boolean {
  return code >= 48 && code <= 57;
}

function parseIntervalSeconds(raw: string, original: string): number {
  let total = 0;
  let index = 0;
  let valid = raw.length > 0;
  while (valid && index < raw.length) {
    const numStart = index;
    while (index < raw.length && isAsciiDigit(raw.charCodeAt(index))) index += 1;
    if (index === numStart) {
      valid = false;
      break;
    }
    if (raw[index] === '.') {
      index += 1;
      const fracStart = index;
      while (index < raw.length && isAsciiDigit(raw.charCodeAt(index))) index += 1;
      if (index === fracStart) {
        valid = false;
        break;
      }
    }
    const unit = raw[index];
    if (unit !== 's' && unit !== 'm' && unit !== 'h' && unit !== 'd' && unit !== 'w') {
      valid = false;
      break;
    }
    const amount = Number(raw.slice(numStart, index));
    index += 1;
    total += amount * (DURATION_UNIT_MS[unit]! / 1000);
  }
  if (!valid || !total || index !== raw.length) {
    throw new LocalMavisCronValidationError(
      `cannot parse cron self interval ${JSON.stringify(original)}: expected a duration like "5m" or a cron expression`,
    );
  }
  return Math.floor(total);
}

function intervalSecondsToCron(seconds: number, original: string): string {
  if (seconds < 60) {
    throw new LocalMavisCronValidationError(
      `cron self interval ${JSON.stringify(original)} is below the 1-minute minimum; use a cron expression for sub-minute cadences`,
    );
  }
  const minutes = Math.round(seconds / 60);
  // 5필드 Cron의 스텝 필드 `*/N`은 N이 필드 범위 안에 있어야 한다: 분 0-59, 시 0-23,
  // 일 1-31. 90m, 150m, 60d 같은 간격은 단일 스텝으로 정확히 표현할 수 없고,
  // `*/90 * * * *`는 croner에서 문법 오류이며 의미도 “90분마다”가 아니다.
  // 잘못된 패턴을 만들지 않도록 여기서 명확히 거부하고 전체 표현식을 쓰라고 호출자에게 안내한다.
  if (minutes < 60) return `*/${minutes} * * * *`;
  if (minutes % 60 === 0) {
    const hours = minutes / 60;
    if (hours < 24) return `0 */${hours} * * *`;
    if (hours % 24 === 0) {
      const days = hours / 24;
      if (days <= 31) return `0 0 */${days} * *`;
    }
  }
  throw new LocalMavisCronValidationError(
    `cron self interval ${JSON.stringify(original)} has no faithful cron form; use a whole number of minutes (<60), hours (<24), or days (<=31), or pass an explicit cron expression`,
  );
}

export function appendQuietOnSkipPromptSuffix(basePrompt: string, quietOnSkip: boolean): string {
  if (!quietOnSkip) return basePrompt;
  return [
    basePrompt.trimEnd(),
    '',
    '---',
    '[gate-discipline] If your guard condition is not met (CI still running, MR not merged, no new evidence), wrap a one-line status in `<mavis-progress>...</mavis-progress>` and exit. The progress tag lets the user glance at "still waiting" without lighting up an unread notification. Do NOT send IMs and do NOT write plain replies on skip ticks.',
  ].join('\n');
}

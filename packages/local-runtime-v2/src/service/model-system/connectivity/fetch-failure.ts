// 공급자 요청이 HTTP 응답을 받기 전에 실패하면(DNS, 연결 거부, TLS, 잘못된 주소 등) 외부에는 여전히 모두
// `network`를 반환한다. 여기서는 로그에 안전하게 쓸 수 있는 진단 정보만 추출해 사용자가 보낸 로그에서 구체적 원인을 구분하게 돕는다.
// origin과 고정 형식 오류 코드만 남기고 전체 URL, query, header, 오류 원문은 기록하지 않는다:
// 잘못된 주소의 오류 원문에는 사용자가 입력한 URL 전체가 들어간다.

export interface FetchFailureSummary {
  /** 요청 주소의 origin. 주소를 해석할 수 없으면 `invalid-url`. */
  origin: string;
  /** 예외 타입 이름. 예: `TypeError`. */
  kind: string;
  /**
   * 저수준 오류 코드. 예: `ECONNREFUSED`, `ERR_INVALID_URL`, `net::ERR_NAME_NOT_RESOLVED`,
   * `unknown_scheme`. 얻을 수 없으면 `unknown`.
   */
  code: string;
}

const SAFE_CODE = /^[A-Za-z0-9_:.-]{1,64}$/u;
const CHROMIUM_NET_ERROR = /net::ERR_[A-Z0-9_]+/u;
const FIXED_PHRASE = /^[a-z]+(?: [a-z]+){0,4}$/u;

export function describeFetchFailure(error: unknown, url: string): FetchFailureSummary {
  return { origin: safeOrigin(url), kind: errorKind(error), code: errorCode(error) };
}

function safeOrigin(url: string): string {
  try {
    const origin = new URL(url).origin;
    return origin && origin !== 'null' ? origin : 'invalid-url';
  } catch {
    return 'invalid-url';
  }
}

function errorKind(error: unknown): string {
  const name = readField(error, 'name');
  if (typeof name === 'string' && SAFE_CODE.test(name)) return name;
  return error === null ? 'null' : typeof error;
}

function errorCode(error: unknown): string {
  // Node fetch(undici)는 시스템 오류를 cause.code에 넣고, Electron net.fetch는 message에만 net::ERR_*를 담는다.
  for (const candidate of [
    readField(readField(error, 'cause'), 'code'),
    readField(error, 'code'),
  ]) {
    if (typeof candidate === 'string' && SAFE_CODE.test(candidate)) return candidate;
  }
  for (const message of [
    readField(error, 'message'),
    readField(readField(error, 'cause'), 'message'),
  ]) {
    if (typeof message !== 'string') continue;
    const match = CHROMIUM_NET_ERROR.exec(message);
    if (match) return match[0];
  }
  // undici는 주소 수준의 거부에 고정 구문(예: `unknown scheme`, `bad port`)만 주고 오류 코드는 주지 않는다.
  // 순수 소문자와 공백만 받아들여 호스트 이름, 경로, 키가 새어 나가지 않게 한다.
  const causeMessage = readField(readField(error, 'cause'), 'message');
  if (typeof causeMessage === 'string' && FIXED_PHRASE.test(causeMessage)) {
    return causeMessage.replaceAll(' ', '_');
  }
  return 'unknown';
}

function readField(value: unknown, key: string): unknown {
  if ((typeof value !== 'object' && typeof value !== 'function') || value === null)
    return undefined;
  try {
    return (value as Record<string, unknown>)[key];
  } catch {
    return undefined;
  }
}

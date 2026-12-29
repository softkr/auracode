const SAFE_ARG_RE = /^[A-Za-z0-9_./:=-]+$/;

/**
 * POSIX 작은따옴표 quoting. 안전한 문자는 그대로 반환하고, 그 외 문자는 `'…'` + 내부
 * `'\''` 이스케이프를 쓴다. 빈 문자열은 `''`가 된다.
 */
export function shellQuote(arg: string): string {
  if (arg === '') return "''";
  if (SAFE_ARG_RE.test(arg)) return arg;
  return `'${arg.replace(/'/g, `'\\''`)}'`;
}

/**
 * `ask_user` 도구 스위치와 질문 정책. 기본으로 켜져 있으며 호출자가 호스트 기본값을 전달할 수 있다.
 * 사용자는 `config.yaml`의 `askUser.*`로 명시적으로 덮어쓴다.
 *
 * 세 정책 설정은 서로 독립이다(AskUser 2차 동기/비동기 방안):
 * - `defaultPolicy`: Goal / Plan이 아닐 때 적용되며, Goal / Plan에서 `follow`를 고르면 쓰는 값이기도 하다.
 * - `goalPolicy` / `planPolicy`: 해당 상황에서만 적용되며 기본값은 각각 `skip`, `block`이다.
 *   `follow`(기본값 따름)는 더 이상 어떤 상황의 기본값도 아니지만 여전히 유효한 값이다.
 */
export interface AskUserConfig {
  /** ask_user 도구를 노출할지 여부. */
  enabled: boolean;
  /** 기본 질문 정책: `auto`는 모델이 전달한 `async`를 따르고, `block`은 모두 동기, `skip`은 모두 비동기. */
  defaultPolicy: AskUserPolicy;
  /** Goal 중의 질문 정책. `follow`는 `defaultPolicy`를 쓴다. */
  goalPolicy: AskUserContextPolicy;
  /** Plan 중의 질문 정책. `follow`는 `defaultPolicy`를 쓴다. */
  planPolicy: AskUserContextPolicy;
}

/** 적용 정책. `block` = 모두 차단하고 대기, `skip` = 모두 건너뜀, `auto` = 모델의 `async`로 결정. */
export type AskUserPolicy = 'auto' | 'block' | 'skip';

/** Goal / Plan 설정 항목의 값. 적용 정책에 `follow`(기본값 따름)가 하나 더 있다. */
export type AskUserContextPolicy = 'follow' | AskUserPolicy;

/**
 * ask_user 호출이 일어난 상황. Goal과 Plan은 제품 규칙상 상호 배타적이라 호출자는 하나만 전달한다.
 * 둘 다 아니면 `ordinary`다.
 */
export type AskUserPolicyContext = 'ordinary' | 'goal' | 'plan';

/** ask_user 호출 한 번이 실제로 실행되는 모드: `sync`는 도구 안에서 답변을 기다리고, `async`는 즉시 반환한다. */
export type AskUserResponseMode = 'sync' | 'async';

export const ASK_USER_CONFIG_DEFAULTS: AskUserConfig = {
  enabled: true,
  defaultPolicy: 'auto',
  // Goal은 사람이 지켜보지 않는 자율 실행이라 동기 질문은 사용자가 돌아올 때까지 Goal 전체를 멈춘다. 그래서 목표 모드는 기본으로 답변을 기다리지 않는다:
  // 질문은 대화에 남고 Agent는 추천 항목으로 계속하며, 답변은 나중에 새 메시지로 전달된다. 기다려야 하는 사용자는 설정 화면에서
  // 목표 모드를 「차단」이나 「자동」으로 바꿀 수 있다. config.yaml에 이미 `goalPolicy`를 쓴 경우 원래 값을 유지한다.
  goalPolicy: 'skip',
  // 계획 모드의 질문은 사용자와 방안을 논의하고 확정하는 과정이라 다음 단계가 답변에 달려 있으므로 기본으로 답변을 기다린다.
  // 기다리고 싶지 않은 사용자는 설정 화면에서 계획 모드를 「건너뛰기」나 「자동」으로 바꿀 수 있다.
  planPolicy: 'block',
};

/**
 * 잘못된 값은 전체를 버리지 않고 항목별로 기본값으로 되돌린다: 사용자가 config.yaml을 직접 고치다 정책 하나를 잘못 써도
 * 나머지 설정(`enabled` 포함)은 사용자 의도대로 적용된다.
 */
export function parseAskUserConfig(
  raw: Record<string, unknown>,
  defaults: AskUserConfig = ASK_USER_CONFIG_DEFAULTS,
): AskUserConfig {
  const rawAskUser = raw.askUser;
  if (rawAskUser == null || typeof rawAskUser !== 'object' || Array.isArray(rawAskUser)) {
    return { ...defaults };
  }
  const obj = rawAskUser as Record<string, unknown>;
  return {
    enabled: typeof obj.enabled === 'boolean' ? obj.enabled : defaults.enabled,
    defaultPolicy: readPolicy(obj, 'defaultPolicy', isAskUserPolicy, defaults.defaultPolicy),
    goalPolicy: readPolicy(obj, 'goalPolicy', isAskUserContextPolicy, defaults.goalPolicy),
    planPolicy: readPolicy(obj, 'planPolicy', isAskUserContextPolicy, defaults.planPolicy),
  };
}

function readPolicy<T extends string>(
  obj: Record<string, unknown>,
  key: 'defaultPolicy' | 'goalPolicy' | 'planPolicy',
  isValid: (value: unknown) => value is T,
  fallback: T,
): T {
  const value = obj[key];
  if (isValid(value)) return value;
  // 생략은 정상 상황이라 로그를 남기지 않는다. “썼지만 유효하지 않은” 경우에만 알려 직접 편집한 실수를 찾기 쉽게 한다.
  if (value !== undefined) warnInvalidAskUserPolicy(key, fallback);
  return fallback;
}

/**
 * config 패키지에는 pino 인스턴스가 없으므로 `asr.ts` 방식대로 pino 호환 JSON 한 줄을 바로
 * stderr에 쓴다. config.yaml의 임의 내용이 로그에 들어가지 않도록 원래 값은 출력하지 않는다.
 */
function warnInvalidAskUserPolicy(key: string, fallback: string): void {
  const line = JSON.stringify({
    level: 40,
    time: Date.now(),
    name: 'config.askUser',
    msg: `Ignoring invalid askUser.${key} in config.yaml; using "${fallback}".`,
    reason: 'ask_user_policy_invalid',
    field: `askUser.${key}`,
    fallback,
  });
  process.stderr.write(`${line}\n`);
}

export function isAskUserPolicy(value: unknown): value is AskUserPolicy {
  return value === 'auto' || value === 'block' || value === 'skip';
}

export function isAskUserContextPolicy(value: unknown): value is AskUserContextPolicy {
  return value === 'follow' || isAskUserPolicy(value);
}

/**
 * 상황별로 적용 정책을 고른다: plan은 `planPolicy`, goal은 `goalPolicy`를 쓰고, `follow`를 골랐거나
 * 상황이 ordinary이면 `defaultPolicy`를 쓴다.
 *
 * 입력은 `parseAskUserConfig`로 정규화하지 않은 객체(예: 호스트가 그대로 넘긴
 * raw 설정)일 수 있으므로 여기서 잘못된 값을 한 번 더 폴백 처리한다: 상황별 값이 잘못되면 `follow`로,
 * 기본값이 잘못되면 `auto`로 처리해 항상 세 가지 적용 정책 중 하나를 반환한다.
 */
export function resolveEffectiveAskUserPolicy(
  config: AskUserConfig,
  context: AskUserPolicyContext,
): AskUserPolicy {
  const contextual =
    context === 'plan' ? config.planPolicy : context === 'goal' ? config.goalPolicy : 'follow';
  if (isAskUserPolicy(contextual)) return contextual;
  return isAskUserPolicy(config.defaultPolicy)
    ? config.defaultPolicy
    : ASK_USER_CONFIG_DEFAULTS.defaultPolicy;
}

/**
 * 적용 정책과 모델이 전달한 `async`를 실제 실행 모드로 매핑한다:
 * block → sync, skip → async, auto는 `async === true`일 때만 async.
 * 전달하지 않았거나 불리언이 아니면 모두 sync로 처리해, 일반 설문이 항상 기다리던 기존 동작과 호환한다.
 */
export function resolveAskUserResponseMode(
  policy: AskUserPolicy,
  requestedAsync: unknown,
): AskUserResponseMode {
  if (policy === 'block') return 'sync';
  if (policy === 'skip') return 'async';
  return requestedAsync === true ? 'async' : 'sync';
}

/**
 * Turn 시작(SR)과 도구 호출(설문) 두 곳 모두 이 함수 하나로 Plan / Goal 사실을
 * 상황으로 정리해 우선순위가 어긋나지 않게 한다. Goal과 Plan은 제품 규칙상 상호 배타적이며, 만약 동시에 참이면
 * Plan을 따른다. Plan 중의 ask_user는 원래 계획 논의만을 위한 것이기 때문이다.
 */
export function resolveAskUserPolicyContext(input: {
  readonly planActive: boolean;
  readonly goalActive: boolean;
}): AskUserPolicyContext {
  if (input.planActive) return 'plan';
  if (input.goalActive) return 'goal';
  return 'ordinary';
}

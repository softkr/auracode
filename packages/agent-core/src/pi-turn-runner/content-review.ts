/**
 * 서버 측 콘텐츠 심사(biz-gateway 모델 프록시)의 `content_error` 처리.
 *
 * 게이트웨이 심사를 통과하지 못하면 SSE에 `event: error`를 보내며, data는
 * `{"type":"error","error":{"type":"content_error","message":"content unavailable","code":50201,"action":4,"guide_prompt":"...","request_id":"..."}}`；
 * 업스트림이 응답을 시작하기 전에 반려될 수도 있다(HTTP 200, 첫 프레임이 바로 이 error이고 콘텐츠 프레임은 없음).
 *
 * 이 모듈의 역할:
 * - 여러 형태의 provider 실패에서 content_error를 파싱한다(pi-ai가 던진 일반 Error, SDK의 APIError,
 *   `400 {json}` 텍스트, assistant의 errorMessage).
 * - provider의 가장 안쪽에서 유도 문구가 담긴 오류 텍스트를 게이트웨이가 준 중립 문구(`message`)로 바꾸고, 구조화 정보는
 *   메모리에만 등록해 바깥쪽의 재시도, 지표, 이벤트, 기록에서 유도 문구가 보이지 않게 한다.
 * - runner에 결정과 재전송 요청 재작성(유도 문구, 재전송 요청 헤더)을 제공한다.
 *
 * 유도 문구는 모델에게만 보인다: errorMessage, 이벤트, 기록, 호출자에게 보내는 알림에는 나타나지 않는다.
 */
import type { StreamFn } from '@earendil-works/pi-agent-core';
import {
  streamSimple,
  type AssistantMessage,
  type AssistantMessageEvent,
  type AssistantMessageEventStream,
} from '@earendil-works/pi-ai';
import {
  LLM_AWAIT_PARTIAL_STREAM_RESET,
  LLM_IN_FLIGHT_REQUEST_HEADERS,
} from '../protocol/stream-reset.js';

/** action=4일 때 같은 모델 호출을 기본으로 최대 몇 번 재전송하는지(outputSafetyMaxRegenerations를 따른다). */
export const DEFAULT_CONTENT_REVIEW_MAX_REGENERATIONS = 3;
/** 재전송 요청 헤더: 반려된 요청의 request_id. */
export const CONTENT_REVIEW_REGENERATE_OF_HEADER = 'X-Aura-Regenerate-Of';
/** 재전송 요청 헤더: 몇 번째 재전송인지(1..N). */
export const CONTENT_REVIEW_REGENERATE_ATTEMPT_HEADER = 'X-Aura-Regenerate-Attempt';

const ACTION_REPLACE = 3;
const ACTION_REGENERATE = 4;

/** 게이트웨이 content_error에서 파싱한 구조화 정보. */
export interface ContentReviewError {
  /** 게이트웨이가 준 중립 문구. errorMessage 교체용이며 유도 문구는 포함하지 않는다. */
  readonly message?: string;
  /** 50201 콘텐츠 적중. */
  readonly code?: number;
  /** 2 턴 전체 회수, 3 고정 답변, 4 유도 문구를 붙여 이 답변을 다시 생성. */
  readonly action?: number;
  /** action=4에서만. 모델에게만 보이며 표시하거나 기록·이벤트에 쓰면 안 된다. */
  readonly guidePrompt?: string;
  /** action=3에서만: 고정 답변 텍스트. */
  readonly suggestion?: string;
  /** 이번 모델 요청의 request_id. 재전송할 때 `X-Aura-Regenerate-Of`에 넣는다. */
  readonly requestId?: string;
}

/**
 * 반려된 답변 하나에 대한 runner의 처리:
 * - `regenerate`: 이 답변을 회수하고 유도 문구를 붙여 같은 모델 호출을 재전송한다.
 * - `recall`: action=2(또는 인식할 수 없는 action), 턴 전체를 회수한다.
 * - `replace`: action=3, 이 답변을 회수하고 고정 답변을 쓴 뒤 이번 턴을 끝낸다.
 * - `exhausted`: action=4이지만 재전송 횟수를 다 쓴 경우(또는 이번 턴에 재전송이 꺼져 있거나 이미 중단됨), 턴 전체를 회수한다.
 */
export type ContentReviewKind = 'regenerate' | 'recall' | 'replace' | 'exhausted';

/** 답변이 반려될 때마다 호출자에게 보내는 알림. 유도 문구는 포함하지 않는다. */
export interface ContentReviewRejection {
  readonly kind: ContentReviewKind;
  /**
   * 반려된 assistant 메시지의 id: messageIdAllocator가 이 호출에 할당해 스트리밍 이벤트에 쓴 바로 그 id다.
   * 업스트림이 응답하기 전에 게이트웨이가 반려하면 이 메시지에는 콘텐츠 프레임이 없고 id가 어떤 이벤트에도 나오지 않으므로, 회수할 때 찾지 못하는 경우를 허용해야 한다.
   * 할당에 실패하면 생략된다.
   */
  readonly assistantMessageId?: string;
  readonly requestId?: string;
  readonly code?: number;
  readonly action?: number;
  /** `replace`에서만: 고정 답변 텍스트(게이트웨이가 주지 않으면 생략). */
  readonly suggestion?: string;
  /** 이 모델 호출이 반려되기 전까지 이미 재전송된 횟수. `regenerate`라면 곧 보낼 것은 `regenerations + 1`번째다. */
  readonly regenerations: number;
}

/** 이번 턴이 content_error로 끝났을 때의 구조화 결과. runTurn이 끝난 뒤 반환값에서 읽는다. */
export type ContentReviewOutcome = ContentReviewRejection & {
  readonly kind: Exclude<ContentReviewKind, 'regenerate'>;
};

/** 호출자가 한 턴에 켜는 서버 측 심사 처리. */
export interface ContentReviewTurnOptions {
  /** action=4일 때 같은 모델 호출의 최대 재전송 횟수. 기본값 3, 음이 아닌 정수여야 하며 0은 재전송하지 않음을 뜻한다. */
  readonly maxRegenerations?: number;
  /** 게이트웨이가 유도 문구를 주지 않았을 때 쓰는 수정 지시. 비어 있으면 안 된다. */
  readonly defaultGuidePrompt: string;
  /** 답변이 반려될 때마다 호출한다(재전송 전과 이번 턴 종료 전에 모두 호출). 오류를 던져도 로그만 남기고 처리는 바꾸지 않는다. */
  readonly onRejected?: (rejection: ContentReviewRejection) => void | Promise<void>;
  /**
   * 호스트가 제공하는 모델 답변 콘텐츠 심사(요청이 모델 게이트웨이 심사를 거치지 않는 호스트용, 예: 클라우드).
   * 메인 대화 턴에서만 이미 생성된 사고와 본문을 심사하며(정상 완료, 스트림 단절 후 이어 실행하며 버린 부분 출력, 취소나 오류로 남은 부분 출력 포함),
   * 보조 압축 요청은 여기를 거치지 않는다. undefined를 반환하면 통과를 뜻한다(심사를 사용할 수 없을 때의 fail-open 포함).
   */
  readonly reviewResponse?: (input: {
    readonly stage: 'thinking' | 'output';
    readonly content: string;
  }) => Promise<ContentReviewError | undefined>;
}

export interface ContentReviewRegeneration {
  /** 몇 번째 재전송인지(1..N). */
  readonly attempt: number;
  readonly requestId?: string;
  /** 이번 재전송에서 마지막 user 메시지 끝에 임시로 붙이는 유도 문구. */
  readonly guidePrompt: string;
}

/** runner 내부의 단일 턴 상태. */
export interface ContentReviewTurnState {
  readonly options?: ContentReviewTurnOptions & { readonly maxRegenerations: number };
  /** 현재 모델 호출이 이미 재전송된 횟수. 정상 답변을 받으면 0으로 초기화한다. */
  regenerations: number;
  /** 반려되어 runner의 재전송을 기다리는 호출. */
  pending?: ContentReviewRegeneration;
  /** 다음 실제 provider 호출에 넘길 재전송 파라미터. */
  active?: ContentReviewRegeneration;
  /** 현재 논리 호출이 스트림 단절 후 이어질 때, 부분 출력에서 판정된 재전송 파라미터를 같은 호출의 후속 물리 요청에 기록한다. */
  inFlight?: (regeneration: ContentReviewRegeneration) => void;
  /** 이번 턴이 content_error로 끝났을 때의 결과. */
  outcome?: ContentReviewOutcome;
  /** 이번 턴이 content_error로 끝났을 때의 실패 문구. 게이트웨이의 `message`에서 가져온다. */
  message?: string;
}

/** 파싱 결과 등록 테이블: 중립화된 메시지와 오류 객체 → 구조화 정보. */
const registered = new WeakMap<object, ContentReviewError>();
/** 원본 오류 → 중립 오류. 같은 원본 오류는 한 번만 바꾼다. */
const neutralErrors = new WeakMap<object, Error>();

/**
 * provider 실패에서 content_error를 파싱한다. content_error가 아니면 undefined를 반환한다.
 * 허용 입력: 이 모듈이 중립화한 메시지/오류, 일반 Error(message가 SSE data), SDK APIError(`.error`가 body),
 * `400 {json}` 같은 텍스트, assistant 메시지(errorMessage를 읽음), body 객체 자체.
 */
export function parseContentReviewError(source: unknown): ContentReviewError | undefined {
  if (typeof source === 'string') return parseText(source);
  if (source === null || typeof source !== 'object') return undefined;
  const known = registered.get(source);
  if (known) return known;
  const record = source as Record<string, unknown>;
  return (
    fromBody(record.error) ??
    fromBody(record) ??
    (typeof record.message === 'string' ? parseText(record.message) : undefined) ??
    (typeof record.errorMessage === 'string' ? parseText(record.errorMessage) : undefined)
  );
}

/**
 * provider StreamFn의 가장 안쪽을 감싼다: content_error를 식별해 errorMessage를 제자리에서 중립 문구로 바꾸고 구조화 정보를 등록한다.
 * onProviderError가 받은 원본 오류도 똑같이 등록된 중립 Error로 바꾼다. streamFn이 던진 content_error는
 * 스트림 안의 error 이벤트로 변환해(StreamFn은 실패를 스트림에 인코딩하기로 약속함) runner가 같은 경로로 처리할 수 있게 한다.
 * 그 외 실패는 그대로 전달한다.
 */
export function withContentReviewErrorShield(inner: StreamFn | undefined): StreamFn {
  return (async (model, context, options) => {
    const base = inner ?? streamSimple;
    const callerOnProviderError = options?.onProviderError;
    const shieldedOptions = callerOnProviderError
      ? {
          ...options,
          onProviderError: (error: unknown, errorModel: typeof model) =>
            callerOnProviderError(neutralError(error), errorModel),
        }
      : options;
    let stream: AssistantMessageEventStream;
    try {
      stream = await base(model, context, shieldedOptions);
    } catch (thrown) {
      const error = parseContentReviewError(thrown);
      if (!error) throw thrown;
      return finishedStream(contentErrorMessage(model, error));
    }
    return shieldStream(model, stream);
  }) as StreamFn;
}

/** 게이트웨이 결과와 재전송 예산에 따라 이번에 반려된 답변을 어떻게 처리할지 결정한다. */
export function decideContentReview(
  error: ContentReviewError,
  input: {
    readonly regenerations: number;
    readonly maxRegenerations: number;
    readonly aborted: boolean;
  },
): ContentReviewKind {
  if (error.action === ACTION_REGENERATE) {
    return !input.aborted && input.regenerations < input.maxRegenerations
      ? 'regenerate'
      : 'exhausted';
  }
  if (error.action === ACTION_REPLACE) return 'replace';
  return 'recall';
}

/** 호출자 설정을 검증하고 단일 턴 상태를 만든다. 설정이 잘못되면 폴백 없이 바로 오류를 던진다. */
export function newContentReviewTurnState(
  options: ContentReviewTurnOptions | undefined,
): ContentReviewTurnState {
  if (!options) return { regenerations: 0 };
  const maxRegenerations = options.maxRegenerations ?? DEFAULT_CONTENT_REVIEW_MAX_REGENERATIONS;
  if (!Number.isInteger(maxRegenerations) || maxRegenerations < 0) {
    throw new Error(
      `content_review_max_regenerations_invalid: ${String(options.maxRegenerations)}`,
    );
  }
  if (typeof options.defaultGuidePrompt !== 'string' || options.defaultGuidePrompt.trim() === '') {
    throw new Error('content_review_default_guide_prompt_missing');
  }
  return { options: { ...options, maxRegenerations }, regenerations: 0 };
}

/**
 * 메인 호출 StreamFn의 바깥을 감싸며(llm-retry 바깥, 실제 provider 호출에만), 재전송 요청만 재작성한다:
 * `X-Aura-Regenerate-Of` / `X-Aura-Regenerate-Attempt`를 추가하고, 유도 문구를 `<system-reminder>`로 감싸 새
 * text 블록으로 마지막 user 메시지 끝에 붙인다. 시스템 프롬프트와 transcript는 건드리지 않는다. 나머지 호출은 그대로 전달한다.
 * 재작성은 호스트 onPayload 뒤에 걸리고 llm-retry의 물리 재시도는 같은 options를 재사용하므로, 같은 재전송이 재시도될 때도 다시 포함된다.
 */
export function withContentReviewRequests(
  inner: StreamFn,
  state: ContentReviewTurnState,
): StreamFn {
  if (!state.options) return inner;
  return ((model, context, options) => {
    const initial = state.active;
    delete state.active;
    const hasHostReview = Boolean(state.options?.reviewResponse);
    if (!initial && !hasHostReview) {
      delete state.inFlight;
      return inner(model, context, options);
    }
    let current = initial;
    state.inFlight = (next) => {
      current = next;
    };
    const callerOnPayload = options?.onPayload;
    return inner(model, context, {
      ...(options ?? {}),
      ...(hasHostReview
        ? {
            [LLM_AWAIT_PARTIAL_STREAM_RESET]: true,
            [LLM_IN_FLIGHT_REQUEST_HEADERS]: () =>
              current ? regenerationHeaders(current) : undefined,
          }
        : {}),
      ...(initial
        ? { headers: { ...(options?.headers ?? {}), ...regenerationHeaders(initial) } }
        : {}),
      onPayload: async (payload, payloadModel) => {
        const shaped = (await callerOnPayload?.(payload, payloadModel)) ?? payload;
        return current
          ? withTextAppendedToLastUserMessage(shaped, guideReminder(current.guidePrompt))
          : shaped;
      },
    });
  }) as StreamFn;
}

function regenerationHeaders(regeneration: ContentReviewRegeneration): Record<string, string> {
  return {
    ...(regeneration.requestId
      ? { [CONTENT_REVIEW_REGENERATE_OF_HEADER]: regeneration.requestId }
      : {}),
    [CONTENT_REVIEW_REGENERATE_ATTEMPT_HEADER]: String(regeneration.attempt),
  };
}

/**
 * 유도 문구는 system-reminder로 감싼다: 게이트웨이는 입력 심사 때 이런 블록을 제거하므로 유도 문구를 사용자의 말로 보고 다시 심사하지 않는다.
 */
function guideReminder(guidePrompt: string): string {
  return `<system-reminder>\n${guidePrompt}\n</system-reminder>`;
}

/**
 * 텍스트를 새 text 블록으로 요청 본문의 마지막 role=user 메시지(tool_result도 user 메시지) 끝에 추가한다.
 * 배열과 메시지 객체를 복사하며, provider가 transcript와 공유할 수 있는 원본 배열은 수정하지 않는다.
 * 기존 블록 뒤에 추가하므로 원래 마지막 블록의 캐시 브레이크포인트는 그대로이고, 긴 컨텍스트 캐시도 평소처럼 적중한다.
 */
function withTextAppendedToLastUserMessage(payload: unknown, text: string): unknown {
  if (!isRecord(payload) || !Array.isArray(payload.messages)) return payload;
  const messages: unknown[] = payload.messages;
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (!isRecord(message) || message.role !== 'user') continue;
    const block = { type: 'text', text };
    let content: unknown[];
    if (typeof message.content === 'string') {
      // 빈 문자열 content에 빈 text 블록을 남기면 안 된다. provider가 거부한다.
      content = message.content ? [{ type: 'text', text: message.content }, block] : [block];
    } else if (Array.isArray(message.content)) {
      content = [...message.content, block];
    } else {
      return payload;
    }
    const nextMessages = [...messages];
    nextMessages[index] = { ...message, content };
    return { ...payload, messages: nextMessages };
  }
  return payload;
}

function shieldStream(
  model: Parameters<StreamFn>[0],
  stream: AssistantMessageEventStream,
): AssistantMessageEventStream {
  let lastPartial: AssistantMessage | undefined;
  /** 이터레이션 중 던져진 content_error를 변환한 마지막 메시지. result()는 같은 객체를 반환한다. */
  let converted: AssistantMessage | undefined;
  const convert = (error: ContentReviewError): AssistantMessage => {
    converted ??= contentErrorMessage(model, error, lastPartial);
    return converted;
  };
  return {
    [Symbol.asyncIterator]() {
      const iterator = stream[Symbol.asyncIterator]();
      let finished = false;
      const shielded: AsyncIterator<AssistantMessageEvent> = {
        async next() {
          if (finished) return { done: true, value: undefined };
          let next: IteratorResult<AssistantMessageEvent>;
          try {
            next = await iterator.next();
          } catch (thrown) {
            const error = parseContentReviewError(thrown);
            if (!error) throw thrown;
            finished = true;
            return {
              done: false,
              value: { type: 'error', reason: 'error', error: convert(error) },
            };
          }
          if (next.done) return next;
          const event = next.value;
          if ('partial' in event) lastPartial = event.partial;
          if (event.type === 'error') neutralizeMessage(event.error);
          return next;
        },
      };
      if (iterator.return) shielded.return = iterator.return.bind(iterator);
      if (iterator.throw) shielded.throw = iterator.throw.bind(iterator);
      return shielded;
    },
    async result() {
      try {
        return neutralizeMessage(await stream.result());
      } catch (thrown) {
        if (converted) return converted;
        const error = parseContentReviewError(thrown);
        if (!error) throw thrown;
        return convert(error);
      }
    },
  } as unknown as AssistantMessageEventStream;
}

/**
 * content_error의 errorMessage를 제자리에서 게이트웨이가 준 중립 문구로 바꾸고 등록한다. 게이트웨이가 주지 않으면 비워 두며 원본 오류는 남기지 않는다
 * (안에 유도 문구가 있음). 멱등이며 다른 메시지는 건드리지 않는다.
 */
function neutralizeMessage(message: AssistantMessage): AssistantMessage {
  if (!isRecord(message) || registered.has(message) || typeof message.errorMessage !== 'string') {
    return message;
  }
  const error = parseText(message.errorMessage);
  if (!error) return message;
  registered.set(message, error);
  message.errorMessage = error.message ?? '';
  return message;
}

function neutralError(error: unknown): unknown {
  if (error === null || typeof error !== 'object') {
    const parsed = typeof error === 'string' ? parseText(error) : undefined;
    return parsed ? registeredError(parsed) : error;
  }
  if (registered.has(error)) return error;
  const cached = neutralErrors.get(error);
  if (cached) return cached;
  const parsed = parseContentReviewError(error);
  if (!parsed) return error;
  const neutral = registeredError(parsed);
  neutralErrors.set(error, neutral);
  return neutral;
}

function registeredError(error: ContentReviewError): Error {
  const neutral = new Error(error.message ?? '');
  registered.set(neutral, error);
  return neutral;
}

function contentErrorMessage(
  model: Parameters<StreamFn>[0],
  error: ContentReviewError,
  partial?: AssistantMessage,
): AssistantMessage {
  const message: AssistantMessage = partial
    ? {
        ...partial,
        content: [...partial.content],
        stopReason: 'error',
        errorMessage: error.message ?? '',
      }
    : {
        role: 'assistant',
        content: [],
        api: model.api,
        provider: model.provider,
        model: model.id,
        usage: {
          input: 0,
          output: 0,
          cacheRead: 0,
          cacheWrite: 0,
          totalTokens: 0,
          cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
        },
        stopReason: 'error',
        errorMessage: error.message ?? '',
        timestamp: Date.now(),
      };
  registered.set(message, error);
  return message;
}

/** start + error 두 프레임만 있는 스트림. 게이트웨이가 첫 프레임에서 반려해 콘텐츠 프레임이 없는 경우에 해당한다. */
function finishedStream(message: AssistantMessage): AssistantMessageEventStream {
  const events: AssistantMessageEvent[] = [
    { type: 'start', partial: message },
    { type: 'error', reason: 'error', error: message },
  ];
  return {
    [Symbol.asyncIterator]() {
      let index = 0;
      return {
        async next() {
          const value = events[index];
          index += 1;
          return value ? { done: false, value } : { done: true, value: undefined };
        },
      };
    },
    async result() {
      return message;
    },
  } as unknown as AssistantMessageEventStream;
}

function parseText(text: string): ContentReviewError | undefined {
  if (!text.includes('content_error')) return undefined;
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) return undefined;
  try {
    return fromBody(JSON.parse(text.slice(start, end + 1)));
  } catch {
    return undefined;
  }
}

function fromBody(value: unknown): ContentReviewError | undefined {
  if (!isRecord(value)) return undefined;
  const inner =
    value.type === 'content_error'
      ? value
      : isRecord(value.error) && value.error.type === 'content_error'
        ? value.error
        : undefined;
  if (!inner) return undefined;
  const message = readText(inner.message);
  const code = readInteger(inner.code);
  const action = readInteger(inner.action);
  const guidePrompt = readText(inner.guide_prompt);
  const suggestion = readText(inner.suggestion);
  const requestId = readText(inner.request_id);
  return {
    ...(message === undefined ? {} : { message }),
    ...(code === undefined ? {} : { code }),
    ...(action === undefined ? {} : { action }),
    ...(guidePrompt === undefined ? {} : { guidePrompt }),
    ...(suggestion === undefined ? {} : { suggestion }),
    ...(requestId === undefined ? {} : { requestId }),
  };
}

function readInteger(value: unknown): number | undefined {
  if (typeof value === 'number') return Number.isInteger(value) ? value : undefined;
  if (typeof value === 'string' && /^\d+$/.test(value)) return Number(value);
  return undefined;
}

function readText(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object';
}

/**
 * PTC 하위 호출의 bash 전문 출구.
 *
 * compute에서 실행한 명령에는 pi가 harness 호스트에 남기는 전체 출력 파일이 없어(core-tools는
 * `persistOutput: false`로 bash를 만든다), core bash 도구가 전문을 다시 읽지 못하고 하위 호출은
 * 앞뒤 미리보기만 받는다. 그러나 compute의 exec와 관리형 전면 되읽기는 원래 최대 8 MiB의 완전한 출력을
 * harness에 넘기며, pi가 메모리에 앞뒤만 남길 뿐이다. 여기서는 도구 호출 컨텍스트별로 이를 모아 core bash
 * 도구에 넘기고, 메모리에서 전문을 이어 붙여 기존 `uncappedOutput` 출구를 쓰게 한다. 상한은 여전히
 * `PTC_CHILD_FULL_OUTPUT_MAX_BYTES`이며 core bash 도구가 판정한다.
 *
 * PTC 하위 호출에만 모은다: 최상위 bash는 모으지 않고 데스크톱은 여기를 거치지 않아 동작이 같다. harness 호스트에 파일을 쓰지 않는다.
 */
import { Buffer } from 'node:buffer';

/** 도구 호출 한 번의 전체 출력. 도착 순서대로 chunk를 모은다(pi가 받는 순서와 같음). */
export interface BashFullOutputCapture {
  readonly chunks: Uint8Array[];
  /** compute가 스스로 출력을 잘랐다(exec의 `outputTruncated` / 관리형 전면 읽기가 상한에 도달). */
  outputTruncated: boolean;
}

const captures = new WeakMap<object, BashFullOutputCapture>();

/** agent-tools `isPtcChildCall`과 같은 판정: run_code 하위 호출만 parentToolCallId를 가진다. */
export function isPtcChildContext(ctx: { readonly parentToolCallId?: string }): boolean {
  return typeof ctx.parentToolCallId === 'string' && ctx.parentToolCallId.length > 0;
}

/**
 * 이번 도구 호출의 capture. 같은 ctx 객체를 createOperations, 관리형 전면 실행,
 * readFullOutput이 함께 쓰므로, execute 한 번 안의 세 경로가 같은 누적 출력을 본다.
 */
export function bashFullOutputCapture(ctx: object): BashFullOutputCapture {
  const existing = captures.get(ctx);
  if (existing) return existing;
  const capture: BashFullOutputCapture = { chunks: [], outputTruncated: false };
  captures.set(ctx, capture);
  return capture;
}

/**
 * 모은 전체 출력. chunk를 하나도 모으지 못했으면 undefined를 반환하고 core bash 도구는 원래 경로로 돌아간다
 * (pi의 출력 파일을 읽고, 그다음 미리보기로 되돌아감).
 *
 * 읽으면 바로 비운다: 도구 호출 한 번에 한 번만 읽으며, 읽고 나면 이 capture를 테이블에서 삭제한다. 같은 ctx 객체를
 * 재사용하면 다음 호출은 빈 capture에서 시작하며 이전 출력이 섞이지 않는다.
 */
export function readBashFullOutput(ctx: object): string | undefined {
  const capture = captures.get(ctx);
  if (!capture) return undefined;
  captures.delete(ctx);
  if (capture.chunks.length === 0) return undefined;
  return Buffer.concat(capture.chunks.map((chunk) => Buffer.from(chunk))).toString('utf8');
}

/** 전체 출력을 덮어써 쓴다. 관리형 전면 실행이 전체를 한 번에 되읽을 때 사용한다. */
export function setBashFullOutput(ctx: object, output: string, outputTruncated: boolean): void {
  const capture = bashFullOutputCapture(ctx);
  capture.chunks.length = 0;
  capture.chunks.push(Buffer.from(output, 'utf8'));
  capture.outputTruncated = outputTruncated;
}

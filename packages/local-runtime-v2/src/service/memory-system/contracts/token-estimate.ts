/**
 * 추출 예산의 고정 추정 기준: UTF-8 바이트 수 / 4로 token을 추정하며 tokenizer 구현에 따라 흔들리지 않는다.
 * 기록 잘라내기, 계약 상한에서 프롬프트 비용 차감, 재추출 때 이전 문서 몫 예약이 모두 같은 기준을 써서 각 항목을 더할 수 있게 한다.
 */
export function estimateCaptureTokens(value: string): number {
  return Math.ceil(Buffer.byteLength(value, 'utf8') / 4);
}

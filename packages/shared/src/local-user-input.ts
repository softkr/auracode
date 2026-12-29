/**
 * 이 기기에서 직접 입력한 메시지의 출처. undefined는 직접 API 메시지의 이전 표기다. runtime과 클라이언트가
 * 이 규칙 하나를 공유한다: 회수된 메시지는 사용자가 이 기기에서 입력한 것일 때만 입력창에 되돌리며, IM, 예약 작업, team,
 * 목표에서 온 것은 되돌리지 않는다.
 */
export function isLocallyOriginatedUserSource(source: string | undefined): boolean {
  return (
    source === undefined ||
    source === 'api' ||
    source === 'code_review' ||
    source === 'cloud_session_handoff'
  );
}

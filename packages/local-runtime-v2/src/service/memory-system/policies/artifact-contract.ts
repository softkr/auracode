/**
 * 분리 호출 스냅샷 도입 전에 디스크에 저장된 계약과 호환해, 업그레이드 때 전량 재추출이나 INIT이 일어나지 않게 한다.
 * 이전 ID로는 형식 버전을 역산할 수 없다. 과거 input-v5 등의 문서도 현재 읽을 수 있는 형식으로 이어받게 허용하며,
 * 이전 입력 잘라내기나 prompt 규칙을 다시 돌리지 않는다. 호출자는 반드시 출처 수위, 문서 봉투 또는 파일 프로토콜을 검증해야 한다.
 * 아래 접두사는 받는 쪽 버전을 한정할 뿐이며 이전 산출물도 v3/input-v6이라는 뜻은 아니다. 이후의 비호환 버전은 자동으로 추가할 수 없다.
 */
export function isCompatibleLegacyArtifactContract(
  storedContractId: string | undefined,
  artifactContractId: string,
): boolean {
  return (
    /^[a-f0-9]{64}$/.test(storedContractId ?? '') &&
    /^(capture|consolidation)-v3-input-v6:[a-f0-9]{64}$/.test(artifactContractId)
  );
}

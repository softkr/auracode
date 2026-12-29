export interface MemoryVersionConfig {
  readonly v2_enabled?: boolean;
  readonly v2?: {
    readonly enabled?: unknown;
    readonly writeEnabled?: unknown;
    readonly recallEnabled?: unknown;
  };
}

/**
 * 설정이 직접 선택한 버전: `v2_enabled`. 없으면 이전 필드 `v2.enabled`와 호환하고, 그것도 없으면 생성이나 사용을 켠 적이 있을 때 V2로 본다
 * (이 스위치는 V2에서만 의미가 있음). 모두 없으면 undefined를 반환하고 기본 버전은 호출자가 정한다. 버전 필드와 그 우선순위는 여기서만 정의한다.
 */
export function explicitMemoryVersion(memory: unknown): boolean | undefined {
  if (typeof memory !== 'object' || memory === null) return undefined;
  if ('v2_enabled' in memory && typeof memory.v2_enabled === 'boolean') return memory.v2_enabled;
  if (!('v2' in memory)) return undefined;
  const v2 = memory.v2;
  if (typeof v2 !== 'object' || v2 === null) return undefined;
  if ('enabled' in v2 && typeof v2.enabled === 'boolean') return v2.enabled;
  const switchedOn =
    ('writeEnabled' in v2 && v2.writeEnabled === true) ||
    ('recallEnabled' in v2 && v2.recallEnabled === true);
  return switchedOn ? true : undefined;
}

/**
 * 버전 선택이자 V2의 활성화 스위치. `memory.enabled`는 V1만 제약한다. 명시적 선택이 없으면 이전 버전이다:
 * `parseMemoryConfig`로 해석한 설정은 항상 `v2_enabled`를 써 넣으며, 기본 버전은 그곳에서 채운다.
 */
export function isMemoryV2Enabled(memory: unknown): boolean {
  return explicitMemoryVersion(memory) ?? false;
}

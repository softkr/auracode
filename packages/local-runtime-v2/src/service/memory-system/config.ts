import { isMemoryV2Enabled, MEMORY_V2_DEFAULTS, type MemoryConfig } from '@mavis/config';
import type { MemoryV2Config } from './contracts.js';

export type MemoryV2ConfigOverrides = Partial<MemoryV2Config>;

/** 명시적 undefined는 애플리케이션 설정의 기본값을 유지한다. */
export function resolveMemoryV2Config(overrides: MemoryV2ConfigOverrides = {}): MemoryV2Config {
  return {
    ...MEMORY_V2_DEFAULTS,
    // 도메인 서비스를 직접 조립할 때는 명시적 활성화 의미를 그대로 따른다. 애플리케이션 총 스위치는 전체 설정 진입점에서 합성한다.
    active: true,
    ...Object.fromEntries(Object.entries(overrides).filter(([, value]) => value !== undefined)),
    enabled: isMemoryV2Enabled({ v2: overrides }),
  };
}

export type MemorySystemAppConfig = Partial<Omit<MemoryConfig, 'v2'>> & {
  readonly v2?: Partial<MemoryConfig['v2']>;
};

/** 영속 선호는 보존하고, 도메인 서비스는 현재 유효한 권한만 소비한다. */
export function resolveMemorySystemConfig(memory: MemorySystemAppConfig = {}): MemoryV2Config {
  // `memory.enabled`는 V1 주입만 제어한다. V2 활성화 안내에서 "이전 기억 버리기"를 선택하면 false로 기록된다.
  const active = isMemoryV2Enabled(memory);
  const preferences = resolveMemoryV2Config(memory.v2);
  return {
    ...preferences,
    active,
    // 이전 서비스는 여전히 중첩된 버전 필드를 읽으므로, 유효 활성화 상태로 일괄 매핑한다.
    enabled: active,
    writeEnabled: active && preferences.writeEnabled,
    recallEnabled: active && preferences.recallEnabled,
  };
}

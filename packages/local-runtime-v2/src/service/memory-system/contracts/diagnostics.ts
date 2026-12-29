/** 디버그 관찰 능력. 전체 페이로드는 명시적으로 켠 로컬 로그에만 쓴다. */
export interface MemoryDiagnosticRecorder {
  run<T>(operation: string, request: unknown, work: () => Promise<T>, newRun?: boolean): Promise<T>;
  event(event: string, payload: unknown): string | undefined;
  flush(): Promise<void>;
}

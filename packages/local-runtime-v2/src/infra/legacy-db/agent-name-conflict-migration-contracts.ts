/** 과거 Agent 이름 충돌 마이그레이션이 쓰는 동결된 이름 매핑. */
export type AgentNameMapping = {
  from: string;
  to: string;
  stage: string;
};

# When to Bundle Scripts — 언제 스크립트를 만들고 언제 다른 메커니즘을 쓸지

> 흔한 실수는 "스크립트를 쓸 수 있으면 일단 쓰는" 것이다. Aura에는 작업 유형별로 처리하는 메커니즘이 이미 여럿 있다. 먼저 **이 일이 본질적으로 무엇인지** 판단한 뒤 무엇을 쓸지 정한다.

## 결정 트리

```
skill에서 반복 실행해야 하는 동작이 있다 →
│
├─ 결정적인 로컬 계산인가(LLM 판단 불필요)?
│   ├─ 예 → Node.js 스크립트를 작성한다(scripts/에 둠)
│   └─ 아니요 → 아래로 계속
│
├─ Aura 네이티브 tool이 이미 지원하는가?
│   ├─ 예 → 해당 tool(`mavis` / `skill` 등)을 직접 호출하고 스크립트를 쓰지 않는다
│   └─ 아니요 → 아래로 계속
│
├─ 다중 agent 협업 / 검토 / 비교가 관련되는가?
│   ├─ 예 → 백그라운드 Task 하위 에이전트(subagent)를 쓰고, SKILL.md procedure에 분담을 기술한다
│   └─ 아니요 → 아래로 계속
│
├─ session 간 상태 전달이 관련되는가?
│   ├─ 예 → scratchpad를 쓴다(파일을 쓰지 않음)
│   └─ 아니요 → 아래로 계속
│
└─ 판단 / 창작 작업인가?
    └─ SKILL.md의 procedure에서 LLM이 직접 하게 하고 스크립트를 쓰지 않는다
```

## 작업 유형별 메커니즘

### 스크립트 사용(scripts/*.js)

적합: **순수 로컬 결정적 계산 / 검증 / 서식 지정**

예:
- `lint-skill.js` — SKILL.md 형식, frontmatter 검증
- 파일 파싱, 통계, 변환

**판단 기준**: 같은 입력에는 항상 같은 출력이 나오며 LLM 개입이 필요 없다.

**제약**: Node.js + 내장 fs를 사용하며, 서드파티 npm 패키지 의존을 금지한다.

### Aura 네이티브 tool 사용

적합: **Aura가 이미 캡슐화한 기능**

예:
- 기존 skill 나열 → context의 `<available_skills>` 블록 확인
- session 상태 확인 → `mavis({ command: "session list" })`
- 예약 작업 관리 → `mavis({ command: "cron list" })`

**판단 기준**: 그 동작이 이미 Aura의 표준 API인지 본다. 그렇다면 직접 호출하고 스크립트로 감싸지 않는다.

### 백그라운드 Task 하위 에이전트 사용

적합: **다중 agent 협업 / 비교 검토 / verify 루프가 필요한 경우**(task 도구 + `run_in_background: true`. 전경 task 호출은 순차 블로킹이며, 백그라운드여야 실제로 병렬 실행된다)

예:
- skill 평가: producer / baseline 백그라운드 하위 에이전트 둘을 병렬 실행 + 메인 session이 직접 compare 작성
- 다각도 검토: reviewer 3개가 문서 하나를 동시에 독립 검토

**판단 기준**: "여러 worker에게 일 배정 + 결과 대기 + 취합"이 필요한 동작인지 본다. 그렇다면 SKILL.md procedure에서 백그라운드 Task 하위 에이전트로 표현하고, 스크립트에서 직접 오케스트레이션하지 않는다.

### scratchpad 사용

적합: **session 간 정보 전달**

예:
- skill iterate 중 cycle N의 피드백을 cycle N+1에 전달
- 여러 worker가 중간 상태 공유

**판단 기준**: 여러 session이 봐야 하는 정보인지 본다. 그렇다면 scratchpad 파일에 쓰고 agent memory에 넣지 않는다(agent memory는 경험을 쌓는 곳이지 임시 진행 상황을 두는 곳이 아니다).

### LLM이 직접 수행

적합: **판단 / 창작 / 컨텍스트 이해가 필요한 작업**

예:
- skill 이름 짓기
- description 작성
- reuse할지 create할지 결정
- 두 skill 출력 중 어느 쪽이 나은지 평가

**판단 기준**: 입력이 바뀌면 처리 방식도 바뀌어야 하면 → LLM이 SKILL.md procedure에서 직접 하게 한다.

## 반례: 스크립트를 잘못 만든 경우

### 반례 A: 기존 skill을 스캔하는 스크립트

```js
// scan-existing-skills.js — 불필요
const skills = fs.readdirSync('{{DATA_DIR}}/skills/');
const matches = skills.filter(s => s.includes(query));
```

**문제**: context의 `<available_skills>` 블록에 모든 skill이 이미 나열되어 있어 그대로 보면 되며, 스크립트가 필요 없다.

### 반례 B: eval을 실행하는 스크립트

```js
// run-eval.js — 불필요
runWorker(`load ${skillPath} and handle: ${prompt}`);
runWorker(prompt);  // baseline
compareOutputs();
```

**문제**: 전형적인 producer/baseline/compare 작업 흐름이므로 백그라운드 Task 하위 에이전트를 써야 한다. 스크립트에서 worker를 직접 spawn하는 것은 subagent 오케스트레이션을 다시 만드는 셈이다.

### 반례 C: 반복 피드백을 취합하는 스크립트

```js
// summarize-iteration.js — 불필요
const feedback = JSON.parse(fs.readFileSync('feedback.json'));
const summary = aggregateByCategory(feedback);
fs.writeFileSync('summary.md', summary);
```

**문제**: 판단 작업(무엇이 "중요한 피드백"이고 무엇이 "잡음"인지)이므로, LLM이 SKILL.md procedure에서 eval 피드백 + scratchpad를 읽고 직접 처리해야 한다.

## 업스트림의 "transcript를 보고 바퀴 재발명 찾기" 조언

업스트림 skill-creator는 유용한 판단 방법을 언급한다. **eval을 몇 차례 돌린 뒤 worker transcript를 보고, 여러 worker가 같은 보조 함수를 각자 작성했다면, 그때 그 동작을 스크립트로 bundle해야 한다**.

다시 말해:
- 스크립트는 미리 정해서 쓰는 것이 아니라, 반복 과정에서 써야 한다고 **발견**하는 것이다
- 첫 버전 skill에서는 서둘러 스크립트를 쓰지 말고, 먼저 LLM이 직접 하게 해 어떤 동작이 정말 자주 일어나고 결정적인지 본다
- 자주 일어나고 결정적인 부분만 스크립트로 내린다

## 요약: 오컴의 면도날 점검 목록

스크립트를 쓰기 전에 묻는다.
- [ ] Aura 네이티브 tool이 이미 지원하는가?
- [ ] 다중 agent가 관련되는가(→ 백그라운드 Task 하위 에이전트)?
- [ ] session 간 전달이 관련되는가(→ scratchpad)?
- [ ] LLM이 직접 하면 충분한가(→ procedure에 바로 작성)?
- [ ] 정말 결정적인 로컬 계산인가?

5개 질문에 모두 답하고, 마지막 질문이 여전히 "예"일 때에만 스크립트를 쓴다.

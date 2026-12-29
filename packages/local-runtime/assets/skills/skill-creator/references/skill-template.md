# Skill Template — Aura 자체의 SKILL.md 뼈대

> 이것은 참고용 빈칸 채우기 템플릿이며, "그대로 적용해야 하는" 형식이 아니다. 각 절이 존재하는 이유를 먼저 이해한 뒤, 이번 skill에 필요한지 결정한다.

## Frontmatter

```yaml
---
name: <kebab-case-name>     # 필수, 디렉터리 이름과 동일
description: |              # 필수, 트리거 면. LLM이 skill을 열지 결정하는 근거
  한 문장 기능 + 구체적인 트리거 상황 + 트리거하면 안 되는 인접 상황
---
```

`description`은 `description-rubric.md`를 참고한다.

## 본문 절(권장 순서)

원칙: `description`은 트리거를 맡고, 본문은 실행을 맡는다. 같은 트리거 조건을 body에 다시 쓰지 않는다.

```markdown
# <Skill Name>

## Inputs to collect
- skill을 호출하기 전에 LLM이 사용자에게 묻거나 컨텍스트를 읽어 확인해야 할 정보
- 이 절이 없으면 모델이 잘못된 가정으로 밀어붙인다

## Procedure
- 단계별 동작(명령문)
- 단계마다 명령만 주지 말고 "이렇게 하는 이유"를 적는다
- 단계에 ALWAYS / NEVER를 쓰지 않는다. "왜 이렇게 하는지"와 "그러지 않으면 생기는 결과"를 적는다

## Output contract
- 이 skill이 어떤 형태로 출력해야 하는지
- 파일, 메시지, 또는 구조화 데이터

## Failure handling
- 실패하면 어떻게 할지: 포기, 하향 처리, 사용자에게 보고
- 막히기 쉬운 부분은 미리 예방해 둔다

## Examples
- 실제 예시(input → output). 지어낸 placeholder가 아니어야 한다
- 1-2개면 충분하다. 5개씩 쓰지 않는다
```

선택 절: `Inputs to collect`. skill 입력이 아주 단순하면 생략할 수 있다.

선택 절: `## Windows (win32) platform notes`. skill에 shell 명령, 스크립트 호출, `python3` 참조가 있으면 Windows 대응 단락을 추가해 PowerShell 동등 명령이나 크로스 플랫폼 대안을 제공한다. 순수 절차 skill(shell 명령 없음)은 건너뛰어도 된다.

권장하지 않는 절: `When to use this skill`. 트리거 조건은 frontmatter `description`에 두어 context 중복 점유를 피한다.

## 템플릿 예시: 빈칸을 채운 버전

다음은 가상의 `db-migrator` skill을 이 템플릿으로 작성한 모습이다.

```markdown
---
name: db-migrator
description: |
  Generate and apply Postgres schema migrations. Use when the user asks to
  "add a column", "migrate the database", "alter a table" or describes a
  schema change. Do NOT use for one-off SQL queries (use direct psql instead).
---

# DB Migrator

## Inputs to collect
- 대상 테이블 이름(사용자가 말하지 않았으면 묻는다)
- 변경 유형과 구체적인 필드
- 운영 환경에서 실행해야 하는지(wrap in transaction 여부에 영향)

## Procedure
1. `migrations/` 디렉터리를 읽어 다음 순번을 확인한다
   이유: 순번 충돌 방지
2. 템플릿으로 up/down SQL을 생성한다
   이유: down migration은 롤백 보험이다
3. 로컬 docker postgres에서 dry run 한다
   이유: 문법 오류를 잡고 실제 데이터베이스를 오염시키지 않는다

## Output contract
- 파일 하나 `migrations/NNNN_<description>.sql`
- `-- up`과 `-- down` 두 구간 포함

## Failure handling
- dry run 실패 → 사용자에게 오류를 알리고, SQL 자동 수정을 시도하지 않는다
- 순번 충돌 → 번호를 건너뛰고 덮어쓰지 않는다

## Examples
Input: "users 테이블에 last_login_at timestamp 컬럼 추가해 줘"
Output: `migrations/0042_add_users_last_login_at.sql` 생성
```

## 작성 제약 목록

- 본문 ≤ 500줄. 넘으면 `references/<topic>.md`로 나눈 뒤 `references/... 참고`로 참조한다
- 본문에는 실행 동작, 출력 제약, 실패 처리를 우선 적는다. README식 배경 소개, 기능 안내, 모듈형 API 튜토리얼은 쓰지 않는다
- 트리거 조건과 near misses는 frontmatter `description`에 두고 본문에 다시 나열하지 않는다
- 예시는 1-2개의 canonical case만 남기고, 나머지는 모델이 스크립트 `--help`, 참조 파일, 코드로 직접 확인하게 한다
- 독자가 다른 모델이라고 가정하며, 프로젝트 배경을 이미 안다고 가정하지 않는다
- 어떤 단락이 사람을 위한 것(교육/역사 배경)이면 분명히 표시해 모델 context를 오염시키지 않는다
- 절 순서는 바꿔도 되지만, 앞의 몇 절은 어떤 입력을 보충하고, 어떻게 실행하고, 실패하면 어떻게 할지에 빠르게 답해야 한다

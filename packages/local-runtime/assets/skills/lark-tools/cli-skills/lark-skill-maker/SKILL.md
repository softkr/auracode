---
name: lark-skill-maker
version: 1.0.0
description: "lark-cli의 사용자 지정 Skill 만들기. 사용자가 Lark API 작업을 재사용 가능한 Skill로 감싸야 할 때(원자 API 래핑 또는 여러 단계 절차 편성) 사용한다."
metadata:
  requires:
    bins: ["lark-cli"]
---

# Skill Maker

lark-cli 기반으로 새 Skill을 만든다. Skill = AI에게 CLI 명령으로 작업을 완료하는 법을 가르치는 `SKILL.md` 한 개.

## CLI 핵심 기능

```bash
lark-cli <service> <resource> <method>          # 등록된 API
lark-cli <service> +<verb>                      # Shortcut(고수준 래퍼)
lark-cli api <METHOD> <path> [--data/--params]  # 임의의 Lark OpenAPI
lark-cli schema <service.resource.method>       # 파라미터 정의 조회
```

우선순위: Shortcut > 등록된 API > `api` 직접 호출.

## API 조사

```bash
# 1. 이미 있는 API 리소스와 Shortcut 확인
lark-cli <service> --help

# 2. 파라미터 정의 조회
lark-cli schema <service.resource.method>

# 3. 등록되지 않은 API는 api로 직접 호출
lark-cli api GET /open-apis/vc/v1/rooms --params '{"page_size":"50"}'
lark-cli api POST /open-apis/vc/v1/rooms/search --data '{"query":"5F"}'
```

위 명령으로 요구를 충족할 수 없으면(CLI에 대응하는 등록 API나 Shortcut이 없음), [lark-openapi-explorer](../lark-openapi-explorer/SKILL.md)로 Lark 공식 문서 저장소에서 네이티브 OpenAPI 엔드포인트를 단계별로 찾아 전체 메서드, 경로, 파라미터, 권한 정보를 얻은 뒤 `lark-cli api` 직접 호출로 작업을 완료하세요.

위 절차로 필요한 API, 파라미터, scope를 확정하세요.

## SKILL.md 템플릿

파일 위치는 `skills/lark-<name>/SKILL.md`:

```markdown
---
name: lark-<name>
version: 1.0.0
description: "<기능 설명>. 사용자가 <트리거 상황>이 필요할 때 사용한다."
metadata:
  requires:
    bins: ["lark-cli"]
---


# <제목>

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../lark-shared/SKILL.md)를 읽으세요.

## 명령

\```bash
# 단일 단계 작업
lark-cli api POST /open-apis/xxx --data '{...}'

# 여러 단계 편성: 단계 간 데이터 전달 설명
# Step 1: ...(반환된 xxx_id 기록)
# Step 2: Step 1의 xxx_id 사용
\```

## 권한

| 작업 | 필요한 scope |
|------|-----------|
| xxx | `scope:name` |
```

## 핵심 원칙

- **description이 트리거를 결정** — 기능 키워드 + "사용자가 ...이 필요할 때 사용"을 포함
- **인증** — 필요한 scope를 나열한다. 권한이 없으면 agent가 `cli-skills/lark-shared/SKILL.md` §Agent가 대신 인증 시작의 canonical 템플릿대로 보충하게 한다: 기본 scope가 없으면 `--recommend`, 권장 외의 민감도 높은 scope가 없으면 `--scope <name>`을 실행하며, 둘 다 agent가 직접 `--no-wait --json` + 백그라운드 `--device-code`로 처리한다. 문서에서는 **canonical 템플릿을 가리키기만** 하고 `lark-cli auth login` 명령 전체를 반복해 붙이지 말며 `--domain`도 더 이상 가르치지 않는다.
- **보안** — 쓰기 작업 전에 사용자 의도를 확인하고 `--dry-run` 미리 보기를 권장
- **편성** — 데이터 전달, 실패 시 롤백, 병렬 가능한 단계를 설명

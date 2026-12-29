# base +table-create

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

테이블을 만든다. 선택적으로 필드와 뷰도 이어서 만든다.

## 권장 명령

```bash
lark-cli base +table-create \
  --base-token app_xxx \
  --name "고객 명단"

lark-cli base +table-create \
  --base-token app_xxx \
  --name "프로젝트 관리" \
  --fields '[{"name":"프로젝트 이름","type":"text"}]' \
  --view '[{"name":"기본 표","type":"grid"}]' 
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base Token |
| `--name <name>` | 예 | 새 테이블 이름 |
| `--fields <json>` | 아니요 | 필드 JSON 배열 |
| `--view <json>` | 아니요 | 뷰 JSON 객체 또는 배열 |

## API 입력 파라미터 상세

**HTTP 메서드와 경로:**

```
POST /open-apis/base/v3/bases/:base_token/tables
```

- `--fields`을(를) 전달하면 CLI가 이어서 필드 API를 호출한다.
- `--view`을(를) 전달하면 CLI가 이어서 뷰 API를 호출한다.

## 반환 핵심

- 최소한 `table`을 반환한다.
- `--fields` / `--view`을(를) 전달하면 `fields` / `views`도 함께 반환한다.

## 워크플로


1. 먼저 `--name`만 전달해 빈 테이블을 만든다.
2. 필드나 뷰 파라미터가 복잡하면 먼저 최소 필수 필드로 줄인 뒤 인라인 JSON으로 전달한다.

## 함정

- ⚠️ 쓰기 작업이므로 실행 전에 반드시 확인해야 한다.
- ⚠️ CLI는 `--fields`의 첫 번째 요소로 시스템 기본 첫 열을 업데이트하며, 이후 요소부터 새 필드가 된다.
- ⚠️ 상태 경합을 피하려면 같은 테이블을 병렬로 수정하지 않는다.

## 참고

- [lark-base-table.md](lark-base-table.md) — table 색인 페이지
- [lark-base-field-create.md](lark-base-field-create.md) — 필드 만들기
- [lark-base-view-create.md](lark-base-view-create.md) — 뷰 만들기

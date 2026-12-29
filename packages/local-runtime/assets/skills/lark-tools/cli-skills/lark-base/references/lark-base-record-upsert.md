# base +record-upsert

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

레코드를 생성하거나, `--record-id`를 붙이면 레코드를 업데이트한다.

## 권장 명령

```bash
lark-cli base +record-upsert \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --json '{"프로젝트명":"Apollo","상태":"진행 중"}' 

lark-cli base +record-upsert \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --record-id rec_xxx \
  --json '{"프로젝트명":"Apollo","상태":"진행 중","태그":["높은 우선순위","외부 의존"],"마감일":"2026-03-24 10:00:00"}'
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base Token |
| `--table-id <id_or_name>` | 예 | 테이블 ID 또는 테이블 이름 |
| `--record-id <id>` | 아니요 | 전달하면 업데이트, 전달하지 않으면 생성 |
| `--json <body>` | 예 | 레코드 JSON 객체 |

## API 입력 파라미터 상세

**HTTP 메서드와 경로:**

```
POST /open-apis/base/v3/bases/:base_token/tables/:table_id/records
```

- `--record-id`를 붙이면 내부적으로 `PATCH /records/:record_id`를 사용한다.

## JSON 값 규격

- `--json`은 반드시 **JSON 객체**여야 한다.
- key에는 필드 이름이나 필드 ID를 쓸 수 있지만, 중복 쓰기 충돌을 피하려면 한 요청에서 같은 필드는 한 가지 식별자만 사용한다.
- value는 필드 유형에 맞아야 한다. 먼저 `+field-list`를 실행한 뒤 값을 구성한다.
- 권장 값 형태(자주 쓰는 것):
  - 텍스트: `"제목"`
  - 숫자: `12.5`
  - 단일 선택: `"Todo"`
  - 다중 선택: `["A","B"]`
  - 체크박스: `true`
  - 사용자: `[{"id":"ou_xxx"}]`
  - 연결 레코드: `[{"id":"rec_xxx"}]`
  - 날짜: `"YYYY-MM-DD HH:mm:ss"`(예: `"2026-03-24 10:00:00"`)
- 필드를 비워야 하면 `null` 전달을 우선한다(필드가 비우기를 허용할 때).
- 수식, 조회 참조, 생성/업데이트 시각, 생성자/수정자 등 읽기 전용 필드는 쓰지 않는다.

**올바름(base +record-upsert)**

```json
{
  "프로젝트명": "Apollo",
  "상태": "진행 중",
  "태그": ["높은 우선순위", "외부 의존"],
  "담당자": [{ "id": "ou_xxx" }],
  "마감일": "2026-03-24 10:00:00"
}
```

## 반환 핵심

- 생성 시에는 `record`와 `created: true`를 반환한다.
- 업데이트 시에는 `record`와 `updated: true`를 반환한다.

## 워크플로


1. 먼저 추가인지 수정인지 확정한다.

## 함정

- ⚠️ `--json`은 반드시 객체여야 하며 배열은 지원하지 않는다.
- ⚠️ `--record-id`가 있으면 반드시 업데이트, 없으면 반드시 생성이며 자동 중복 검사는 하지 않는다.
- ⚠️ 쓰기 작업이므로 실행 전에 반드시 확인해야 한다.

## 참고

- [lark-base-record.md](lark-base-record.md) — record 색인 페이지
- [lark-base-shortcut-record-value.md](lark-base-shortcut-record-value.md) — shortcut 레코드 값 형식 규격(권장)

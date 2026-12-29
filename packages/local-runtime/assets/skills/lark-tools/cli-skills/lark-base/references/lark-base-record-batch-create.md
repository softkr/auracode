# base +record-batch-create

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

레코드를 일괄 생성한다.

## 적용 시나리오(중점)

- CSV / Excel 가져오기, 외부 시스템의 새 데이터 일괄 쓰기 등 대량 생성 쓰기 상황에 적합하다.
- 입력이 긴 표나 긴 텍스트 데이터이면 먼저 [lark-base-shortcut-record-value.md](lark-base-shortcut-record-value.md)에 따라 필드 매핑과 유형 정규화를 하고, `fields + rows`를 조립해 이 명령으로 쓴다.

## 권장 명령

```bash
lark-cli base +record-batch-create \
  --base-token XXXXXX \
  --table-id tblXXX \
  --json '{"fields":["제목","상태"],"rows":[["작업 A","Open"],["작업 B","Done"]]}'
```

```bash
lark-cli base +record-batch-create \
  --base-token XXXXXX \
  --table-id tblXXX \
  --json @batch-create.json
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base Token |
| `--table-id <id_or_name>` | 예 | 테이블 ID 또는 테이블 이름 |
| `--json <body>` | 예 | 일괄 생성 요청 본문, 반드시 JSON 객체. JSON 문자열을 바로 전달하거나 `@<file_path>`로 파일에서 읽기 지원 |

## API 입력 파라미터 상세

**HTTP 메서드와 경로:**

```http
POST /open-apis/base/v3/bases/:base_token/tables/:table_id/records/batch_create
```

## `--json` 구조

객체 형태: `{"fields":[...],"rows":[...]}`.

| 필드 | 유형 | 필수 | 설명 |
|------|------|------|------|
| `fields` | `string[]` | 예 | 필드 ID 또는 필드 이름 배열 |
| `rows` | `any[][]` | 예 | 2차원 배열, 각 행은 `fields`와 같은 순서로 값을 지정. 한 번에 최대 200행 |

## 반환 핵심

`data`는 여러 행의 2차원 배열로, `+record-list`가 반환하는 여러 행 데이터 구조와 같다(`fields` 열 순서에 맞춰 정렬).

| 필드 | 유형 | 설명 |
|------|------|------|
| `fields` | `string[]` | 반환된 필드 이름 배열 |
| `field_id_list` | `string[]` | 반환된 필드 ID 배열 |
| `record_id_list` | `string[]` | 새로 생성된 레코드 ID 목록 |
| `data` | `any[][]` | `fields`에 맞춰 정렬된 여러 행 데이터 |
| `ignored_fields` | `array` | 선택, 무시된 필드 정보 |

## 함정

- ⚠️ `--json`은 반드시 객체여야 한다.
- ⚠️ `rows`를 쓰기 전에 반드시 [lark-base-shortcut-record-value.md](lark-base-shortcut-record-value.md)를 먼저 읽고 필드 유형에 맞게 값을 채우며, 자연어만 보고 value 구조를 추측하지 않는다.
- ⚠️ `fields`와 `rows`의 열 순서는 반드시 일대일로 대응해야 한다.
- ⚠️ 빈 셀은 `null`로 명시해 채울 수 있다.
- ⚠️ 한 번에 최대 200행이며, 초과하면 나눠서 써야 한다.

## 참고

- [lark-base-record.md](lark-base-record.md) — record 색인 페이지
- [lark-base-shortcut-record-value.md](lark-base-shortcut-record-value.md) — 레코드 값 형식 규격

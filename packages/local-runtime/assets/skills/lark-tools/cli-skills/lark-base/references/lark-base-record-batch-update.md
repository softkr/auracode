# base +record-batch-update (batch update)

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

레코드를 일괄 업데이트한다(같은 `patch`를 `record_id_list` 전체에 일괄 적용).

## 권장 명령

```bash
lark-cli base +record-batch-update \
  --base-token XXXXXX \
  --table-id tblXXX \
  --json '{"record_id_list":["recXXX"],"patch":{"field_id_or_name":"value"}}'
```

```bash
lark-cli base +record-batch-update \
  --base-token XXXXXX \
  --table-id tblXXX \
  --json @batch-update.json
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base Token |
| `--table-id <id_or_name>` | 예 | 테이블 ID 또는 테이블 이름 |
| `--json <body>` | 예 | 일괄 업데이트 요청 본문, 반드시 JSON 객체. JSON 문자열을 바로 전달하거나 `@<file_path>`로 파일에서 읽기 지원 |

## `patch` 생성 전 필독

- 먼저 [lark-base-shortcut-record-value.md](lark-base-shortcut-record-value.md)를 읽고 필드 유형에 맞게 `patch`의 value를 구성해 유형 불일치를 피한다.

## API 입력 파라미터 상세

**HTTP 메서드와 경로:**

```http
POST /open-apis/base/v3/bases/:base_token/tables/:table_id/records/batch_update
```

## `--json` 구조

객체 형태: `{"record_id_list":[...],"patch":{...}}`.

| 필드 | 유형 | 필수 | 설명 |
|------|------|------|------|
| `record_id_list` | `string[]` | 예 | 업데이트할 레코드 ID 목록(한 번에 최대 200건) |
| `patch` | `object` | 예 | 동일한 필드 업데이트 객체로, `record_id_list`의 모든 레코드에 적용됨 |

## 반환 핵심

반환 구조는 다음과 같다(`update`는 `+record-list`의 단일 행 필드 객체 구조와 맞출 수 있음):

| 필드 | 유형 | 설명 |
|------|------|------|
| `record_id_list` | `string[]` | 이번에 업데이트된 레코드 ID 목록 |
| `update` | `object` | 이번에 적용된 필드 업데이트 결과. 빈 객체일 수 있음 |
| `ignored_fields` | `{id,name,reason}[]` | 선택, 무시된 필드 정보 |

## 함정

- ⚠️ `--json`은 반드시 객체여야 한다.
- ⚠️ 이 인터페이스는 “동일 값 일괄 업데이트”이다: 같은 요청 안의 모든 `record_id_list`에 동일한 `patch`가 적용된다.
- ⚠️ `record_id_list`는 최대 200건이며, 초과하면 인터페이스 검사에서 거부된다.
- ⚠️ 명령은 필드/행 매핑 변환을 자동으로 하지 않으며, 전달한 그대로 보낸다.

## 참고

- [lark-base-record.md](lark-base-record.md) — record 색인 페이지

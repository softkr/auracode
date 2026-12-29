# base +record-history-list

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

지정한 레코드의 변경 이력을 조회한다. 현재 실행 가능한 명령은 `+record-history-list`이며 `+history-list` 별칭은 없다.

## 권장 명령

```bash
# 최신 이력 한 페이지 조회
lark-cli base +record-history-list \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --record-id rec_xxx

# 페이지 크기를 지정하고 커서로 페이지 넘기기
lark-cli base +record-history-list \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --record-id rec_xxx \
  --page-size 30 \
  --max-version 123456
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base Token |
| `--table-id <id_or_name>` | 예 | 테이블 ID |
| `--record-id <id>` | 예 | 레코드 ID |
| `--page-size <n>` | 아니요 | 페이지당 건수, 기본 `30`, 최대 `50` |
| `--max-version <n>` | 아니요 | 페이지 넘김 커서, 이전 페이지가 반환한 `next_max_version` 값 사용 |

## API 입력 파라미터 상세

**HTTP 메서드와 경로:**

```
GET /open-apis/base/v3/bases/:base_token/record_history
```

- Query 파라미터: `table_id`, `record_id`, `page_size`, `max_version`.

## 반환 핵심

- 레코드의 현재 값이 아니라 레코드 이력 항목 목록(버전 번호 내림차순, 최신이 먼저)을 반환한다.
- 각 이력은 버전 번호(`rev`), 작업자(`operator`), 작업 시각(`create_time`, **초 단위** Unix 타임스탬프), 작업 유형(`activity_type`), 필드 변경 목록(`field_changes`)을 포함한다.
- 필드 변경은 필드 ID, 필드 이름, 필드 유형, 변경 전 값(`before`), 변경 후 값(`after`)을 포함한다.
- 누가 이 레코드를 언제, 어떤 필드를 바꿨는지 찾는 데 적합하다.

### activity_type 값

| 값 | 의미 |
|------|------|
| `create` | 레코드 생성 |
| `update` | 레코드 편집 |
| `delete` | 레코드 삭제 |

### 이력에 나타나지 않는 필드 유형

다음 필드 유형의 변경은 `field_changes`에 **나타나지 않는다**:
- **계산 필드**: 수식(formula), 조회 참조(lookup)
- **시스템 필드**: 자동 번호, 생성 시각, 생성자, 수정 시각, 수정자

## 페이지 넘김 워크플로

1. **첫 요청**: `--max-version`을 전달하지 않고 최신 페이지를 가져온다.
2. **다음 페이지 여부 판단**: 반환된 `has_more` 필드를 확인한다.
3. **페이지 넘김**: `has_more = true`이면 반환된 `next_max_version` 값을 다음 요청의 `--max-version`에 전달한다.
4. **종료**: `has_more = false`이면 중지한다.

## 워크플로

1. 먼저 `table-id`와 `record-id`가 같은 테이블에서 왔는지 확인한다.
2. 최신 페이지를 먼저 조회한 뒤 페이지 넘김 워크플로에 따라 이전 페이지로 넘긴다.

## 함정

- ⚠️ `+record-history-list`는 `+xxx-list`에 속하므로 동시 호출 금지. 일괄 실행할 때는 직렬로만 실행.
- ⚠️ 현재 테이블 전체 이력 스캔은 지원하지 않으며 단일 레코드 이력만 지원한다.

## 참고

- [lark-base-history.md](lark-base-history.md) — history 색인 페이지
- [lark-base-record.md](lark-base-record.md) — record 색인 페이지

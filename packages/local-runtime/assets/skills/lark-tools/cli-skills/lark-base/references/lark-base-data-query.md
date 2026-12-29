
# base +data-query

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

다음 문법의 JSON DSL로 Base 데이터를 집계 조회(그룹화, 필터, 정렬, 집계 계산)한다:

## 제한

- **권한 요구 사항**: 호출자는 대상 Base의 관리자여야 대상 Base의 **FA(Full Access / 전체 접근 권한)**를 가질 수 있으며, 그렇지 않으면 권한 오류가 반환된다
- **지원하는 필드 유형**(화이트리스트, 다음 유형만 dimensions / measures / filters / sort에 사용 가능):
  텍스트, 이메일, 바코드, 숫자, 진행률, 통화, 평점, 단일 선택, 다중 선택, 날짜, 체크박스, 사용자, 하이퍼링크
- **지원하지 않는 필드 유형**: 수식, 조회 참조, 첨부 파일, 기간, 단계, 생성 시각, 수정 시각, 생성자, 수정자, 그룹, 전화번호, 자동 번호, 지리 위치, 연결, 양방향 연결 — dimensions / measures / filters / sort에 사용할 수 없으며, 사용하면 검사 오류가 반환된다

## 권장 명령

```bash
# 필드별 그룹화 개수 세기
lark-cli base +data-query \
  --base-token MAGObxxxxx \
  --dsl '{
    "datasource": {"type": "table", "table": {"tableId": "tblxxxxxxxx"}},
    "dimensions": [{"field_name": "도시", "alias": "dim_city"}],
    "measures": [{"field_name": "도시", "aggregation": "count", "alias": "count"}],
    "shaper": {"format": "flat"}
  }'

# 필터 조건 + 정렬 + 행 수 제한
lark-cli base +data-query \
  --base-token MAGObxxxxx \
  --dsl '{
    "datasource": {"type": "table", "table": {"tableId": "tblxxxxxxxx"}},
    "dimensions": [{"field_name": "도시", "alias": "dim_city"}],
    "measures": [{"field_name": "금액", "aggregation": "sum", "alias": "total_amount"}],
    "filters": {
      "type": 1,
      "conjunction": "and",
      "conditions": [{"field_name": "도시", "operator": "isNot", "value": [""]}]
    },
    "sort": [{"field_name": "total_amount", "order": "desc"}],
    "pagination": {"limit": 100},
    "shaper": {"format": "flat"}
  }'

# tableId 대신 tableName(테이블 이름) 사용
lark-cli base +data-query \
  --base-token MAGObxxxxx \
  --dsl '{
    "datasource": {"type": "table", "table": {"tableName": "매출 데이터"}},
    "measures": [{"field_name": "금액", "aggregation": "sum", "alias": "total"}],
    "shaper": {"format": "flat"}
  }'
```

## 파라미터

| 파라미터                 | 필수 | 설명 |
|------------------------|------|------|
| `--base-token <token>` | 예 | Base App Token(base_token) |
| `--dsl <json>`         | 예 | LiteQuery Protocol JSON DSL 조회문 |

## 링크에서 파라미터를 추출하는 방법

사용자는 보통 다음과 같은 URL을 제공한다:

```
https://example.feishu.cn/base/<app_token>?table=<table_id>
```

- `--base-token`: `/base/` 뒤의 문자열
- DSL의 `tableId`: `table=` 뒤의 값

## API 입력 파라미터 상세

**HTTP 메서드와 경로:**

```
POST /open-apis/base/v3/bases/:base_token/data/query
```

**Path 파라미터:**

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `base_token` | 예 | Base App Token |

**Request Body — DSL 구조:**

| 필드 | 유형 | 필수 | 설명 |
|------|------|------|------|
| `datasource` | object | 예 | 데이터 소스, `type`(`"table"` 고정)과 `table` 객체 포함 |
| `datasource.table.tableId` | string | 택일 | 대상 테이블 ID |
| `datasource.table.tableName` | string | 택일 | 대상 테이블 이름 |
| `dimensions` | Dimension[] | 아니요* | 그룹 차원 필드(GROUP BY) |
| `measures` | Measure[] | 아니요* | 집계 측정 필드 |
| `filters` | FilterGroup | 아니요 | 필터 조건(WHERE) |
| `sort` | Sort[] | 아니요 | 정렬 규칙 |
| `pagination` | object | 아니요 | 반환 행 수 제한, `{limit: N}`, 최대 5000 |
| `shaper` | object | 아니요 | 결과 형식, `{format: "flat"}` 고정 |

> \* `dimensions`와 `measures` 중 최소 하나는 채워야 한다.

**Dimension 필드:**

| 필드 | 유형 | 필수 | 설명 |
|------|------|------|------|
| `field_name` | string | 예 | 필드 이름 |
| `alias` | string | 아니요 | 출력 열 별칭, 전역에서 고유해야 함 |

**Measure 필드:**

| 필드 | 유형 | 필수 | 설명 |
|------|------|------|------|
| `field_name` | string | 예 | 필드 이름 |
| `aggregation` | string | 예 | 집계 함수: `sum`, `avg`, `min`, `max`, `count`, `count_all`, `distinct_count` |
| `alias` | string | 아니요 | 출력 열 별칭, 전역에서 고유해야 함 |

**집계 함수별 적용 필드 유형:**

| 집계 함수 | 적용 필드 유형 |
|----------|-------------|
| `sum` / `avg` | 숫자, 진행률, 통화, 평점(체크박스 제외) |
| `min` / `max` | 숫자, 진행률, 통화, 평점, 날짜 |
| `count` | 화이트리스트의 모든 유형, 비어 있지 않은 값을 셈 |
| `count_all` | 화이트리스트의 모든 유형, 모든 행을 셈 |
| `distinct_count` | 화이트리스트의 모든 유형 |

**FilterGroup：**

```json
{
  "filters": {
    "type": 1,
    "conjunction": "and",
    "conditions": [
      {"field_name": "도시", "operator": "is", "value": ["서울"]}
    ]
  }
}
```

| 필드 | 유형 | 필수 | 설명 |
|------|------|------|------|
| `type` | int | 예 | `1`로 고정 입력 |
| `conjunction` | string | 아니요 | 조건 결합 논리: `"and"` 또는 `"or"`, 기본 `"and"` |
| `conditions` | Condition[] | 아니요 | 조건 목록 |

**Condition：**

| 필드 | 유형 | 필수 | 설명 |
|------|------|------|------|
| `field_name` | string | 예 | 필드 이름(테이블의 필드 이름과 정확히 일치해야 함) |
| `operator` | string | 예 | 연산자(아래 연산자 표 참고) |
| `value` | string[] | 예 | 조건 값 배열. `isEmpty`/`isNotEmpty`일 때는 **반드시** 빈 배열 `[]` 전달 |

**연산자:**

| 연산자 | 설명 |
|--------|------|
| `is` | 같음 |
| `isNot` | 같지 않음 |
| `contains` | 포함 |
| `doesNotContain` | 포함하지 않음 |
| `isEmpty` | 비어 있음 |
| `isNotEmpty` | 비어 있지 않음 |
| `isGreater` | 초과 |
| `isGreaterEqual` | 이상 |
| `isLess` | 미만 |
| `isLessEqual` | 이하 |

> 각 연산자의 적용 필드 유형은 아래 「필드 유형별 필터 value 형식 상세」를 참고한다.

**필드 유형별 필터 value 형식 상세:**

*텍스트 / 이메일 / 바코드*

| 연산자 | value 형식 | 요소 수 | 예시 |
|--------|-----------|---------|------|
| `is` / `isNot` / `contains` / `doesNotContain` | `["텍스트 내용"]` | 1개만 | `["Hello"]` |
| `isEmpty` / `isNotEmpty` | `[]` | 0개 | `[]` |

*숫자 / 통화*

| 연산자 | value 형식 | 요소 수 | 예시 |
|--------|-----------|---------|------|
| `is` / `isNot` / `isGreater` / `isGreaterEqual` / `isLess` / `isLessEqual` | `["숫자 문자열"]` | 1개만 | `["23.4"]`, `["-100"]` |
| `isEmpty` / `isNotEmpty` | `[]` | 0개 | `[]` |

> value는 유효한 숫자의 문자열 형태여야 한다.

*진행률*

| 연산자 | value 형식 | 요소 수 | 예시 |
|--------|-----------|---------|------|
| `is` / `isNot` / `isGreater` / `isGreaterEqual` / `isLess` / `isLessEqual` | `["소수 문자열"]` | 1개만 | `["0.34"]`(= 34%) |
| `isEmpty` / `isNotEmpty` | `[]` | 0개 | `[]` |

> **백분율은 소수로 표현**: `["0.34"]`가 34%이며 `["34"]`가 아니다.

*평점*

| 연산자 | value 형식 | 요소 수 | 예시 |
|--------|-----------|---------|------|
| `is` / `isNot` / `isGreater` / `isGreaterEqual` / `isLess` / `isLessEqual` | `["숫자 문자열"]` | 1개만 | `["4"]` |
| `isEmpty` / `isNotEmpty` | `[]` | 0개 | `[]` |

*단일 선택 / 다중 선택*

| 연산자 | value 형식 | 요소 수 | 예시 |
|--------|-----------|---------|------|
| `is` / `isNot` | `["선택지 이름"]` | **1개만** | `["선택지A"]` |
| `contains` / `doesNotContain` | `["선택지A", "선택지B"]` | 여러 개 가능 | `["선택지A", "선택지B"]` |
| `isEmpty` / `isNotEmpty` | `[]` | 0개 | `[]` |

*사용자*

| 연산자 | value 형식 | 요소 수 | 예시                     |
|--------|-----------|---------|------------------------|
| `is` / `isNot` | `["사용자ID"]` | **1개만** | `["ou_aaa"]`           |
| `contains` / `doesNotContain` | `["사용자ID1", "사용자ID2"]` | 여러 개 가능 | `["ou_aaa", "ou_bbb"]` |
| `isEmpty` / `isNotEmpty` | `[]` | 0개 | `[]`                   |

> 사용자 ID는 `open_id`(`ou_` 접두사)를 사용하며, 인터페이스 계층이 ID를 자동 변환한다.

*하이퍼링크*

| 연산자 | value 형식 | 요소 수 | 예시 |
|--------|-----------|---------|------|
| `is` / `isNot` / `contains` / `doesNotContain` | `["링크 표시 이름"]` | 1개만 | `["눌러서 보기"]` |
| `isEmpty` / `isNotEmpty` | `[]` | 0개 | `[]` |

> URL 자체가 아니라 **표시 이름으로 필터**한다.

*체크박스*

| 연산자 | value 형식 | 요소 수 | 예시 |
|--------|-----------|---------|------|
| `is` | `["true"]` 또는 `["false"]` | 1개만 | `["true"]` |

> `is` 연산자만 지원하며 다른 연산자는 지원하지 않는다.

*날짜*

날짜 필드는 `is`, `isEmpty`, `isNotEmpty`, `isGreater`, `isLess` 다섯 가지 연산자만 지원한다.

value는 미리 정의된 키워드 방식을 사용하며, 첫 번째 요소는 문자열 상수 이름이다:

| 키워드 | 설명 | value 형식 | 지원 연산자 |
|--------|------|-----------|-------------|
| `ExactDate` | 정확한 날짜 | `["ExactDate", "1773187200000"]`(밀리초 타임스탬프) | `is`, `isGreater`, `isLess` |
| `Today` | 오늘 | `["Today"]` | `is`, `isGreater`, `isLess` |
| `Tomorrow` | 내일 | `["Tomorrow"]` | `is`, `isGreater`, `isLess` |
| `Yesterday` | 어제 | `["Yesterday"]` | `is`, `isGreater`, `isLess` |
| `CurrentWeek` | 이번 주 | `["CurrentWeek"]` | `is`만 |
| `LastWeek` | 지난주 | `["LastWeek"]` | `is`만 |
| `CurrentMonth` | 이번 달 | `["CurrentMonth"]` | `is`만 |
| `LastMonth` | 지난달 | `["LastMonth"]` | `is`만 |
| `TheLastWeek` | 지난 7일 | `["TheLastWeek"]` | `is`만 |
| `TheNextWeek` | 앞으로 7일 | `["TheNextWeek"]` | `is`만 |
| `TheLastMonth` | 지난 30일 | `["TheLastMonth"]` | `is`만 |
| `TheNextMonth` | 앞으로 30일 | `["TheNextMonth"]` | `is`만 |

> - **ExactDate 시간대 동작**: 밀리초 타임스탬프는 실제 필터 시 **문서 시간대의 해당일 0시**로 변환된다. 시간대를 넘나드는 상황에서는 날짜가 하루 어긋날 수 있음에 주의한다.
> - **범위형 키워드**(`CurrentWeek`, `LastWeek`, `CurrentMonth`, `LastMonth`, `TheLastWeek`, `TheNextWeek`, `TheLastMonth`, `TheNextMonth`)는 `is` 연산자만 지원한다.
> - **키워드는 대소문자 구분**: `ExactDate`, `Today`, `CurrentWeek` 등은 첫 글자가 대문자이며, 대소문자를 틀리면 검사에 실패한다.

**Sort 필드:**

| 필드 | 유형 | 필수 | 설명 |
|------|------|------|------|
| `field_name` | string | 예 | 필드 이름 또는 alias |
| `order` | string | 아니요 | `"asc"`(기본) 또는 `"desc"` |

**Pagination 필드:**

| 필드 | 유형 | 필수 | 설명 |
|------|------|------|------|
| `limit` | int | 아니요 | 반환 레코드 수 상한, 양의 정수여야 하며 최대 5000. 생략하면 시스템 기본값 사용. offset은 지원하지 않음 |

**Shaper 필드:**

| 필드 | 유형 | 필수 | 설명 |
|------|------|------|------|
| `format` | string | 예 | `"flat"`으로 고정, 평탄화된 객체 배열을 반환함을 의미 |

## API 출력 파라미터 상세

**성공 시:**

```json
{"code": 0, "data": {"main_data": [{"dim_city": {"value": "서울"}, "total_amount": {"value": 12345.00}}, ...]}, "msg": ""}
```

**실패 시:**

```json
{"code": 800004006, "data": {"error": {"code": 800004006, ...}}, "msg": "DSL validation failed"}
```

**Response 필드:**

| 필드 | 유형 | 설명 |
|------|------|------|
| `code` | int | 상태 코드, 0은 성공 |
| `msg` | string | 오류 메시지 |
| `data.main_data` | []object | 조회 결과 배열, 각 요소는 데이터 한 행 |
| `data.error` | object | 실패 시 오류 상세 |

각 행의 필드 값은 CellValue에 담긴다:

```json
{
  "dim_city": {
    "value": "서울"
  },
  "total_amount": {
    "value": 12345.00
  }
}
```

- `value`: 표시 값(사용자 이름, 선택지 이름, 서식이 적용된 날짜 등)

## 반환값

명령이 성공하면 `data` 필드의 내용을 출력한다:

```json
{
  "main_data": [
    {
      "dim_city": {"value": "직영"},
      "measure_count": {"value": 1}
    },
    {
      "dim_city": {"value": "가맹"},
      "measure_count": {"value": 2}
    }
  ]
}
```

## 워크플로

1. base-token과 table-id 확인
2. **테이블 구조를 먼저 조회**: `lark-cli base app.table.fields list --params '{"app_token":"<token>","table_id":"<id>"}'` 실행
3. 반환된 필드 목록에서:
   - field_name(DSL에서 사용하는 필드 이름) 획득
   - 화이트리스트의 필드 유형만 선택하고(「제한」 절 참고), 수식, 조회 참조, 첨부 파일 등 지원하지 않는 필드는 제외
4. 필드 정보를 바탕으로 DSL JSON 구성
5. +data-query 실행
6. 반환 결과 해석:
   - 결과는 `data.main_data` 배열에 있으며 각 요소가 한 행
   - 각 행 객체의 key는 DSL에서 지정한 `alias`. alias를 지정하지 않으면 key는 자동 생성된 열 이름
   - 각 value는 CellValue 객체이며 실제 값은 `value` 필드에 있음. 예: `{"value": "서울"}` 또는 `{"value": 12345.00}`
   - 실패하면 결과는 `data.error`에 있으며 구체적인 오류 코드와 메시지를 포함

## 함정

- ⚠️ **테이블 구조를 반드시 먼저 조회**: DSL의 `field_name`은 테이블의 필드 이름과 정확히 일치해야 하며(대소문자 구분) 추측으로 구성할 수 없다. 먼저 `base app.table.fields list`로 실제 필드 이름을 가져온다
- ⚠️ **FA 권한 필요**: 호출자는 대상 Base의 관리자여야 대상 Base의 **FA(Full Access / 전체 접근 권한)**를 가질 수 있으며, 그렇지 않으면 권한 오류가 반환된다
- ⚠️ **alias는 중국어를 지원하지 않음**: dimensions와 measures의 alias는 반드시 영문(예: `dim_city`, `total_amount`)을 사용해야 하며, 중국어 alias는 오류를 일으킨다
- ⚠️ **API 경로는 `base/v3`**: 이 인터페이스 경로는 `/open-apis/base/v3/bases/:base_token/data/query`이며 `bitable/v1`이 아니다. 둘은 완전히 다르며, 버전 번호를 잘못 쓰면 `[2200] Internal Error`가 반환된다
- ⚠️ **`dimensions`와 `measures` 중 최소 하나 입력**: 둘 다 비우면 DSL 검사 오류가 반환된다
- ⚠️ **`shaper`는 반드시 `{"format": "flat"}`**: 생략하거나 다른 값을 넣으면 결과 형식을 예측할 수 없으므로 항상 명시하는 것을 권장
- ⚠️ **테이블 식별자 `tableId` vs `tableName`**: datasource에는 `tableId`(예: `tblXXX`) 또는 `tableName`(사용자가 지정한 테이블 표시 이름) 중 하나를 사용하며 섞어 쓰지 않는다
- ⚠️ **`pagination.limit` 최대 5000**: 초과하면 오류가 나며, offset은 지원하지 않고 limit만 지원
- ⚠️ **모든 alias는 전역에서 고유해야 함**: dimensions와 measures 사이에서도 alias가 겹치면 안 된다

## 참고

- [lark-base](../SKILL.md) — Base 전체 명령
- [lark-shared](../../lark-shared/SKILL.md) — 인증과 전역 파라미터
- [lark-base-shortcut-record-value.md](lark-base-shortcut-record-value.md) — shortcut 필드 값 형식 규격
- [lark-base-shortcut-field-properties.md](lark-base-shortcut-field-properties.md) — shortcut 필드 유형과 JSON 구조

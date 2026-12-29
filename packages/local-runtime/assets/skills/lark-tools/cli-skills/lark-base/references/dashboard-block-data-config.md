# dashboard block data_config 참고

Block의 `data_config` 필드는 `type`에 따라 달라진다. 이 문서는 모든 공유 구조를 설명한다.

## 지원하는 컴포넌트 유형(`type` 열거값)

| type 값 | 설명 |
|---------|------|
| `column` | 세로 막대 차트 |
| `bar` | 가로 막대 차트 |
| `line` | 꺾은선 차트 |
| `pie` | 원형 차트 |
| `ring` | 도넛 차트 |
| `area` | 영역 차트 |
| `combo` | 혼합 차트 |
| `scatter` | 분산형 차트 |
| `funnel` | 깔때기 차트 |
| `wordCloud` | 워드 클라우드 |
| `radar` | 레이더 차트 |
| `statistics` | 지표 카드 |
| `text` | 텍스트(Markdown 지원) |

## 필드 유형과 연산자 빠른 참조(AI 판단용)

> `+field-list`가 반환하는 `type` 필드 매핑: number(숫자), text(텍스트), select(단일 선택), multi_select(다중 선택), datetime(날짜/시간), checkbox(체크박스), user(사용자)

```
텍스트/전화/URL/이메일:  is, isNot, contains, doesNotContain, isEmpty, isNotEmpty
숫자/통화/진행률:      is, isNot, isGreater, isGreaterEqual, isLess, isLessEqual, isEmpty, isNotEmpty
단일 선택:          is, isNot, isEmpty, isNotEmpty
다중 선택:          is, isNot, contains, doesNotContain, isEmpty, isNotEmpty
날짜/시간:          is, isGreater, isGreaterEqual, isLess, isLessEqual, isEmpty, isNotEmpty
체크박스:           is (value: true/false)
사용자/생성자/수정자:  is, isNot, isEmpty, isNotEmpty
```

## data_config 공통 구조

| 필드 | 유형 | 설명 |
|------|------|------|
| `table_name` | string | 연결할 테이블 이름 |
| `series` | `[{ "field_name": "xxx", "rollup": "SUM" }]` | 지표/Y축(`count_all`과 택일). rollup은 `SUM` / `MAX` / `MIN` / `AVERAGE` 지원 |
| `count_all` | boolean | COUNTA 집계, 전체 레코드 수를 셈(`series`와 택일) |
| `group_by` | `[{ "field_name": "xxx", "mode": "integrated", "sort": {...} }]` | X축 그룹 차원. `mode` 필수, `sort` 선택. 아래 설명 참고 |
| `filter` | object | 필터 조건 |
| `filter.conjunction` | `"and"` / `"or"` | 필터 논리 |
| `filter.conditions` | `[{ "field_name", "operator", "value" }]` | 필터 조건 배열. value 유형은 필드 유형에 따라 다름(아래 filter 형식 규칙 참고) |

### text 유형의 특수 구조

`text` 유형 컴포넌트는 서식 있는 텍스트를 표시하며 **데이터 소스 설정이 필요 없다**(`table_name`, `series`, `group_by`, `filter` 없음).

| 필드 | 유형 | 설명 |
|------|------|------|
| `text` | string | **필수**. Markdown 문법 지원. 아래 설명 참고 |

**지원하는 Markdown 문법:**

| 문법 | 예시 | 효과 |
|------|------|------|
| 1단계 제목 | `# 제목` | 큰 제목 |
| 2단계 제목 | `## 제목` | 중간 제목 |
| 3단계 제목 | `### 제목` | 작은 제목 |
| 굵게 | `**글자**` | **글자** |
| 기울임 | `*글자*` | *글자* |
| 취소선 | `~~글자~~` | ~~글자~~ |
| 번호 목록 | `1. 항목` | 1. 항목 |
| 글머리 목록 | `- 항목` | - 항목 |

> **주의**: 위에 없는 Markdown 문법(링크, 이미지, 코드 블록, 표 등)은 모두 지원하지 않는다.

## group_by 상세 설명

### mode 열거값

| mode | 의미 | 적용 상황 |
|------|------|----------|
| `integrated` | 집계 그룹화(기본값) | 대부분의 상황. 필드 값별로 그룹화해 통계 |
| `enumerated` | 다중 값 분리 통계 | 다중 선택, 사용자 등 다중 값 필드에서 각 선택지/사용자를 분리해 따로 통계 |

> 다중 선택, 사용자 등 다중 값 필드는 기본으로 `enumerated`를, 그 밖의 필드는 기본으로 `integrated`를 사용한다.

### sort 정렬

| sort.type | 의미 | 대표 상황 |
|-----------|------|----------|
| `group` | 가로축 값으로 정렬 | 월 오름차순, 품목 이름 가나다순 |
| `value` | 세로축 값으로 정렬 | 매출액 큰 순 |
| `view` | 데이터 소스의 레코드 순서 | 원본 테이블 행 순서 유지(드물게 사용) |

`sort.order`: `asc`(오름차순) / `desc`(내림차순)

예시 — 매출액 내림차순 세로 막대 차트:

```json
{
  "table_name": "주문 테이블",
  "series": [{ "field_name": "금액", "rollup": "SUM" }],
  "group_by": [{ "field_name": "카테고리", "mode": "integrated", "sort": {"type": "value", "order": "desc"} }]
}
```

## filter 형식 규칙

**기본 구조:**

```json
{
  "filter": {
    "conjunction": "and",
    "conditions": [
      { "field_name": "필드 이름", "operator": "연산자", "value": "값" }
    ]
  }
}
```

**다중 조건 예시(and/or):**

```json
{
  "filter": {
    "conjunction": "and",
    "conditions": [
      { "field_name": "상태", "operator": "is", "value": "완료" },
      { "field_name": "금액", "operator": "isGreater", "value": 1000 }
    ]
  }
}
```

**연산자:**

| 연산자 | 의미 | value 필요 여부 |
|--------|------|---------------|
| `is` | 같음 | 필요 |
| `isNot` | 같지 않음 | 필요 |
| `contains` | 포함 | 필요 |
| `doesNotContain` | 포함하지 않음 | 필요 |
| `isEmpty` | 비어 있음 | 불필요 |
| `isNotEmpty` | 비어 있지 않음 | 불필요 |
| `isGreater` | 초과 | 필요 |
| `isGreaterEqual` | 이상 | 필요 |
| `isLess` | 미만 | 필요 |
| `isLessEqual` | 이하 | 필요 |

**필드 유형별 value 형식:**

| 필드 유형 | value 유형 | 사용 가능한 연산자 | 예시 |
|----------|-----------|-----------|------|
| 텍스트 / 전화 / URL | string | is, isNot, contains, doesNotContain, isEmpty, isNotEmpty | `{"field_name":"이름","operator":"contains","value":"김"}` |
| 숫자 | number | is, isNot, isGreater, isGreaterEqual, isLess, isLessEqual, isEmpty, isNotEmpty | `{"field_name":"금액","operator":"isGreater","value":0}` |
| 단일 선택 | string(선택지 이름) | is, isNot, isEmpty, isNotEmpty | `{"field_name":"상태","operator":"is","value":"완료"}` |
| 다중 선택 | string[](여러 개 선택) / string(하나 선택) | is, isNot, contains, doesNotContain, isEmpty, isNotEmpty | 여러 개는 `["태그1","태그2"]`처럼 배열 전달, 하나는 문자열 하나 전달 |
| 날짜/시간 / 생성 시각 / 수정 시각 | number(Unix 밀리초 타임스탬프, 13자리) | is, isGreater, isGreaterEqual, isLess, isLessEqual, isEmpty, isNotEmpty | `{"field_name":"생성 날짜","operator":"isGreater","value":1704038400000}` |
| 체크박스 | boolean | is | `{"field_name":"검토 완료","operator":"is","value":true}` |
| 사용자 / 생성자 / 수정자 | string 또는 string[](사용자 ID, 형식 `ou_xxx`) | is, isNot, isEmpty, isNotEmpty | `{"field_name":"담당자","operator":"is","value":"ou_xxxxxxxxxxxxxxxx"}` |
| 모든 유형(비어 있음/비어 있지 않음) | value 불필요 | isEmpty, isNotEmpty | `{"field_name":"비고","operator":"isEmpty"}` |

> `value` 유형은 `string | number | boolean | string[]`이며, 필드 유형에 맞는 올바른 형식을 사용해야 한다

## 제약과 로컬 검사

- 필수와 상호 배타
  - 차트 유형 필수: `table_name`
  - text 유형 필수: `text`
  - 상호 배타: `series`와 `count_all` 중 택일하며 최소 하나는 제공해야 함(차트 유형만)
  - text 유형에서 **지원하지 않음**: `series`, `count_all`, `group_by`, `filter`
- 길이/구조
  - `group_by`는 최대 2개. 각 항목의 `field_name` 필수
  - `group_by[].sort.type` 값은 `group|value|view`, `order` 값은 `asc|desc`
- 정규화(CLI가 자동 처리)
  - `series[].rollup`은 자동으로 대문자로 변환(예: `sum` → `SUM`)
  - `group_by[].sort.type/order`는 자동으로 소문자로 변환
- 로컬 검사(`--no-validate`로 건너뛸 수 있음)
  - `+dashboard-block-create`는 기본으로 `data_config`를 가볍게 검사하며, 실패하면 오류를 모아 수정 제안을 준다
  - `+dashboard-block-update`는 강한 타입 검사를 하지 않고 백엔드가 개별 필드를 검증한다
  - 올바른 JSON만 전달하면 된다. CLI는 업무상 의미를 임의로 고쳐 쓰지 않는다

## 복사해 쓰는 템플릿

**의도별 템플릿 선택:**
- 카테고리별 수치 비교 → 세로 막대 / 가로 막대 차트
- 추세 변화 보기 → 꺾은선 / 영역 차트
- 비중 분포 보기 → 원형 / 도넛 차트 / 워드 클라우드
- 여러 지표 비교 → 혼합 차트
- 두 변수의 관계 보기 → 분산형 차트
- 단계별 전환 보기 → 깔때기 차트
- 다차원 평점 보기 → 레이더 차트
- 단일 지표 표시 → 지표 카드(숫자 통계 또는 레코드 수)

최소 세로 막대 차트:

```json
{
  "table_name": "테이블 이름",
  "series": [{ "field_name": "숫자 필드", "rollup": "SUM" }],
  "group_by": [{ "field_name": "그룹 필드", "mode": "integrated" }]
}
```

최소 원형/도넛 차트(분류 필드별 행 수 비중):

```json
{
  "table_name": "테이블 이름",
  "count_all": true,
  "group_by": [{ "field_name": "분류 필드", "mode": "integrated" }]
}
```

꺾은선 차트(월별 추세):

```json
{
  "table_name": "테이블 이름",
  "series": [{ "field_name": "금액", "rollup": "SUM" }],
  "group_by": [{ "field_name": "월", "mode": "integrated", "sort": {"type":"group","order":"asc"} }]
}
```

가로 막대 차트:

```json
{
  "table_name": "테이블 이름",
  "series": [{ "field_name": "숫자 필드", "rollup": "SUM" }],
  "group_by": [{ "field_name": "그룹 필드", "mode": "integrated" }]
}
```

영역 차트(추세 채움):

```json
{
  "table_name": "테이블 이름",
  "series": [{ "field_name": "숫자 필드", "rollup": "SUM" }],
  "group_by": [{ "field_name": "시간 필드", "mode": "integrated", "sort": {"type":"group","order":"asc"} }]
}
```

혼합 차트(막대+선 등 여러 지표 비교):

```json
{
  "table_name": "테이블 이름",
  "series": [
    { "field_name": "지표1", "rollup": "SUM" },
    { "field_name": "지표2", "rollup": "SUM" }
  ],
  "group_by": [{ "field_name": "분류 필드", "mode": "integrated" }]
}
```

분산형 차트(두 변수의 상관관계):

```json
{
  "table_name": "테이블 이름",
  "series": [{ "field_name": "Y축 필드(수치/지표)", "rollup": "SUM" }],
  "group_by": [{ "field_name": "X축 필드(분류/차원)", "mode": "integrated" }]
}
```

깔때기 차트(단계별 전환):

```json
{
  "table_name": "테이블 이름",
  "series": [{ "field_name": "숫자 필드", "rollup": "SUM" }],
  "group_by": [{ "field_name": "단계 필드", "mode": "integrated" }]
}
```

워드 클라우드(텍스트 빈도):

```json
{
  "table_name": "테이블 이름",
  "count_all": true,
  "group_by": [{ "field_name": "텍스트 필드", "mode": "integrated" }]
}
```

레이더 차트(다차원 평점):

```json
{
  "table_name": "테이블 이름",
  "series": [
    { "field_name": "차원1", "rollup": "SUM" },
    { "field_name": "차원2", "rollup": "SUM" },
    { "field_name": "차원3", "rollup": "SUM" }
  ],
  "group_by": [{ "field_name": "분류 필드", "mode": "integrated" }]
}
```

지표 카드(숫자 통계):

```json
{
  "table_name": "데이터 테이블",
  "series": [{ "field_name": "숫자", "rollup": "SUM" }]
}
```

지표 카드(레코드 수 통계):

```json
{
  "table_name": "데이터 테이블",
  "count_all": true
}
```

텍스트 컴포넌트(Markdown 서식 텍스트):

```json
{
  "text": "# 🚀 1단계 제목\n이것은 **굵게** *기울임* ~~취소선~~ 예시입니다.\n\n## 📌 2단계 제목\n1. 번호 목록 항목 1\n2. 번호 목록 항목 2\n\n### 📌 3단계 제목\n- 글머리 목록 항목 1\n- 글머리 목록 항목 2"
}
```

> **주의**: text 유형 컴포넌트는 `table_name`, `series`, `group_by`, `filter` 등 데이터 소스 관련 필드가 필요 없다.

## 흔한 오류와 수정

- `series`와 `count_all`이 동시에 존재
  - 현상: 백엔드/로컬 검사에서 상호 배타 오류 발생
  - 수정: “핵심 제약” 절의 택일 규칙 참고
- `table_name` 누락
  - 현상: 로컬 검사에서 필수 필드 누락
  - 수정: 데이터 소스 테이블 이름 지정(테이블 ID가 아니라 테이블 이름 사용)
- `series[].rollup`의 대소문자/값이 올바르지 않음
  - 현상: 로컬 검사에서 지원하지 않는 열거값이라고 안내
  - 수정: `SUM|MAX|MIN|AVERAGE` 중 하나로 변경(대소문자 구분 없음, CLI가 대문자로 통일. 개수 세기는 `count_all:true` 사용)
- `group_by`가 2개를 넘거나 필드 이름이 비어 있음
  - 수정: 앞의 2개만 남기거나 `field_name`을 채움
- 정렬 열거값이 올바르지 않음
  - 수정: `group_by.sort.type`은 `group|value|view`만 가능, `order`는 `asc|desc`
- filter 작성 방식이 규격에 맞지 않음
  - 수정: `conjunction`은 `and|or`. `conditions[].operator`는 반드시 이 페이지 표에 나열된 범위 안이어야 함. `isEmpty/isNotEmpty` 외에는 `value` 제공 필요

## 함정

- **`count_all`과 `series`는 택일** — 둘을 동시에 사용할 수 없다
- **filter의 `value` 유형은 필드에 따라 다름** — 텍스트/단일 선택은 string, 숫자는 number, 날짜는 밀리초 타임스탬프, 다중 선택/사용자는 string[] 가능, 체크박스는 boolean. `isEmpty`/`isNotEmpty`는 value가 필요 없음
- **`data_config` 구조는 `type`에 따라 달라짐** — 컴포넌트 유형마다 필드가 다르므로 생성 전에 유형에 맞는 필드를 반드시 확인
- **테이블은 ID가 아니라 name 사용** — `table_name`은 테이블 이름(예: “주문 테이블”)에 해당하며 `table_id`가 아니다

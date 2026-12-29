# Lark Base 사용 시나리오 전체 예시(base)

이 문서는 `lark-cli base ...` 기반의 전체 예시를 제공하며, unified Shortcut과 현재 `base/v3` 네이티브 API의 흔한 조합 방식을 다룬다.

> **돌아가기**: [SKILL.md](../SKILL.md) | **참고**: [shortcut 필드 JSON 규격](lark-base-shortcut-field-properties.md) · [shortcut 레코드 값 규격](lark-base-shortcut-record-value.md)

---

## 시나리오 1: unified Shortcut으로 빠르게 테이블 생성

필드 구조가 이미 명확하고 한 번에 테이블 생성을 끝내려는 상황에 적합하다.

```bash
lark-cli base +table-create \
  --base-token bascnXXXXXXXX \
  --name "고객 관리 테이블" \
  --fields '[
    {"name":"고객 이름","type":"text"},
    {"name":"담당자","type":"user","property":{"multiple":false}},
    {"name":"계약일","type":"datetime"},
    {"name":"상태","type":"single_select","property":{"options":["진행 중","완료"]}}
  ]'
```

---

## 시나리오 2: 네이티브 API로 테이블 생성 후 필드 확인

`base/v3` 요청 파라미터와 응답 구조를 정확히 관찰해야 하는 상황에 적합하다. 네이티브 API는 `base` service를 바로 사용한다.

### 단계 1: 기존 Base에 테이블 생성

```bash
lark-cli base tables create \
  --params '{"base_token":"bascnXXXXXXXX"}' \
  --data '{"name":"고객 관리 테이블"}'
```

### 단계 2: 필드 목록 조회

```bash
lark-cli base table.fields list \
  --params '{"base_token":"bascnXXXXXXXX","table_id":"tblXXXXXXXX","limit":100}'
```

> 안내: 현재 `base/v3`는 옛 `app_token` / `app.table.*` 경로를 더 이상 사용하지 않고 `base_token` + `tables` / `table.fields` / `table.records`로 통일되었다.

---

## 시나리오 3: 단일 레코드 생성, 읽기, 업데이트

### 레코드 추가

```bash
lark-cli base table.records create \
  --params '{"base_token":"bascnXXXXXXXX","table_id":"tblXXXXXXXX"}' \
  --data '{
    "고객 이름":"바이트댄스",
    "담당자":[{"id":"ou_xxx"}],
    "상태":"진행 중"
  }'
```

### 레코드 목록 조회

```bash
lark-cli base table.records list \
  --params '{"base_token":"bascnXXXXXXXX","table_id":"tblXXXXXXXX","limit":100}'
```

### 레코드 업데이트

```bash
lark-cli base table.records patch \
  --params '{"base_token":"bascnXXXXXXXX","table_id":"tblXXXXXXXX","record_id":"recXXXXXXXX"}' \
  --data '{
    "상태":"완료"
  }'
```

### 레코드 삭제

```bash
lark-cli base table.records delete \
  --params '{"base_token":"bascnXXXXXXXX","table_id":"tblXXXXXXXX","record_id":"recXXXXXXXX"}'
```

---

## 시나리오 4: 뷰 필터를 설정한 뒤 뷰 기준으로 레코드 읽기

현재 `base/v3` 네이티브 spec에는 별도의 `search` 메서드가 없다. 필터 조회가 필요하면 뷰 필터를 먼저 쓰고 `view_id`로 레코드를 읽는 방식을 권장한다.

### 뷰 필터 조건 업데이트

```bash
lark-cli base view.filter update \
  --params '{"base_token":"bascnXXXXXXXX","table_id":"tblXXXXXXXX","view_id":"vewXXXXXXXX"}' \
  --data '{
    "logic":"and",
    "conditions":[
      {
        "field_name":"상태",
        "operator":"is",
        "value":["진행 중"]
      }
    ]
  }'
```

### 뷰 기준으로 레코드 읽기

```bash
lark-cli base table.records list \
  --params '{"base_token":"bascnXXXXXXXX","table_id":"tblXXXXXXXX","view_id":"vewXXXXXXXX","limit":100}'
```

---

## 시나리오 5: Shortcut을 우선 사용하는 경우

- 필드와 뷰를 포함해 한 번에 테이블을 만들어야 하면 `lark-cli base +table-create` 우선
- 업무 필드 이름 기준으로 upsert해야 하면 `lark-cli base +record-upsert` 우선
- 필터 뷰를 설정해야 하면 `lark-cli base +view-set-filter` 우선
- 레코드 이력이 필요하면 `lark-cli base +record-history-list` 우선

네이티브 API는 다음 두 가지 상황에 더 적합하다:

- `schema base.<resource>.<method>`의 요청 파라미터를 단계별로 대조해야 할 때
- 단일 테이블 / 필드 / 레코드 / 뷰 작업을 정밀하게 제어해야 할 때

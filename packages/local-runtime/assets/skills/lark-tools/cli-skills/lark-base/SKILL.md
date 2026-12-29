---
name: lark-base
version: 1.2.0
description:
  'lark-cli로
  Lark Base를 다룰 때 호출하세요: 테이블 생성, 필드 관리, 레코드 읽기/쓰기, 뷰 설정, 이력 조회, 그리고 역할/양식/대시보드 관리/워크플로에 사용한다. 옛
  +table / +field / +record
  작성 방식을 현재 명령 작성 방식으로 바꿀 때도 적용한다. 필드 설계, 수식 필드, 조회 참조, 테이블 간 계산, 행 단위 파생 지표, 데이터 분석 요구가 있을 때도 반드시 이
  skill。'
metadata:
  requires:
    bins: ['lark-cli']
  cliHelp: 'lark-cli base --help'
---

# base

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../lark-shared/SKILL.md)를 읽으세요. **실행 전 필수:**
> 어떤 `base` 명령이든 실행하기 전에 반드시 해당 명령의 reference 문서를 먼저 읽고 나서 명령을 호출하세요. **명명 규칙:**
> Base 업무 명령은 `lark-cli base +...` 형식만 사용하세요. Wiki 링크를 먼저 해석해야 하면
> `lark-cli wiki ...`를 먼저 호출할 수 있습니다. **분기 규칙:** 사용자가 “로컬 파일을 Base /
> bitable로 가져오기”를 원하면 첫 단계는 `base`가 아니라 `lark-cli drive +import --type bitable`입니다. 가져오기가 끝난 뒤
> `lark-cli base +...`로 돌아와 테이블 내 작업을 하세요.

## 1. 이 Skill을 사용하는 경우

### 1.1 트리거 조건

다음 상황에서는 이 skill을 사용하세요:

- 사용자가 Lark Base를 조작하겠다고 명확히 말한 경우.
- 사용자가 테이블을 생성, 수정, 조회, 삭제하거나 필드, 레코드, 뷰를 관리하려는 경우.
- 사용자가 수식 필드, lookup 필드, 파생 지표, 테이블 간 계산을 하려는 경우.
- 사용자가 임시 통계, 집계 분석, 비교 정렬, 최댓값/최솟값 구하기를 하려는 경우.
- 사용자가 workflow, dashboard, 양식, 역할 권한을 관리하려는 경우.
- 사용자가 `/base/{token}` 링크를 준 경우.
- 사용자가 `/wiki/{token}` 링크를 주었고 최종 해석 결과가 `bitable`인 경우.
- 사용자가 옛 Base 통합형 작성 방식을 현재의 원자 명령 방식으로 바꾸려는 경우. 예를 들어 옛
  `+table / +field / +record / +view / +history / +workspace`를 현재 명령으로 다시 작성한다.

다음 상황에서는 이 skill을 사용하지 마세요:

- 사용자가 인증, 초기 설정, `--as user/bot` 전환, scope 처리만 하는 경우. 이때는 먼저 `../lark-shared/SKILL.md`를 읽으세요.
- 사용자가 “데이터 분석 / 필드 설계”를 일반적으로 논의할 뿐 Base 상황이 아닌 경우. “통계 / 수식 /
  lookup”이 언급되었다고 잘못 트리거하지 마세요.

### 1.2 사전 제약

1. 먼저 [`../lark-shared/SKILL.md`](../lark-shared/SKILL.md)를 읽으세요.
2. Base 업무 명령은 `lark-cli base +...` 형식의 shortcut 명령만 사용하세요. 입력이 Wiki 링크이면 먼저
   `lark-cli wiki spaces get_node`를 호출해 실제 token을 해석할 수 있습니다.
3. 명령을 찾았으면 해당 명령의 reference를 먼저 읽고 나서 명령을 실행하세요.
4. 사용자가 로컬 Excel / CSV를 Base / bitable로 가져오려 하면 첫 단계는 `base`가 아니라
   `lark-cli drive +import --type bitable`입니다. 가져오기가 끝난 뒤 `lark-cli base +...`로 돌아와 테이블 내 작업을 하세요.
5. Base 상황에서 `lark-cli api /open-apis/bitable/v1/...`로 우회하지 마세요.

## 2. 모듈과 명령 안내

이 장은 “모듈을 먼저 고르고 명령을 고르는” 방식으로 구성한다. 먼저 사용자의 목표가 어느 대모듈에 속하는지 판단한 뒤 해당 하위 모듈로 들어가, 요구대로 reference를 읽고 명령을 실행하세요.

### 2.1 모듈 지도

| 대모듈             | 다루는 문제                                    | 포함하는 소모듈 / 기능                                     |
| ------------------ | ---------------------------------------------- | ---------------------------------------------------------- |
| Base 모듈          | Base 자체 관리, 또는 링크에서 Base 상황 진입   | `base-create / base-get / base-copy`, Base / Wiki 링크 해석 |
| 테이블/데이터 모듈 | Base 내부 구조와 일상 데이터 작업 관리         | `table / field / record / view`                            |
| 수식 / Lookup 모듈 | 파생 필드, 조건 판단, 테이블 간 계산, 고정 조회 참조 처리 | `formula / lookup` 필드 생성 및 업데이트                |
| 데이터 분석 모듈   | 일회성 필터, 그룹화, 집계 분석                 | `data-query`                                               |
| Workflow 모듈      | 자동화 흐름 관리                               | `workflow-list / get / create / update / enable / disable` |
| Dashboard 모듈     | 대시보드와 차트 컴포넌트 관리                  | `dashboard-* / dashboard-block-*`                          |
| 양식 모듈          | 양식과 양식 문항 관리                          | `form-* / form-questions-*`                                |
| 권한/역할 모듈     | 고급 권한과 사용자 지정 역할 관리              | `advperm-* / role-*`                                       |

### 2.2 Base 모듈

Base 자체를 관리하거나, 사용자가 준 링크에서 이후 Base 작업으로 진입할 때 사용한다.  
모듈 색인: [`references/lark-base-workspace.md`](references/lark-base-workspace.md)

| 명령           | 용도 / 사용 시점 | 필독 reference                                                                                                                   | 라우팅 주의                                                                |
| -------------- | --------------- | -------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `+base-create` | 새 Base 생성     | [`lark-base-base-create.md`](references/lark-base-base-create.md), [`lark-base-workspace.md`](references/lark-base-workspace.md) | 쓰기 작업. 실행 전 reference를 읽으세요. `--folder-token`, `--time-zone`은 모두 선택 항목 |
| `+base-get`    | Base 정보 조회   | [`lark-base-base-get.md`](references/lark-base-base-get.md), [`lark-base-workspace.md`](references/lark-base-workspace.md)       | Base 자체 정보 확인에 적합하며, 테이블/필드 구조 읽기를 대신하지 않음      |
| `+base-copy`   | 기존 Base 복사   | [`lark-base-base-copy.md`](references/lark-base-base-copy.md), [`lark-base-workspace.md`](references/lark-base-workspace.md)     | 쓰기 작업. 실행 전 reference를 읽으세요. 복사에 성공하면 새 Base 식별 정보를 먼저 알려 주세요 |

### 2.3 테이블/데이터 모듈

가장 자주 쓰는 대모듈로, `table / field / record / view` 네 가지 하위 모듈을 포함한다.  
보충 예시: [`references/examples.md`](references/examples.md). table / record /
view의 전체 작업 흐름을 이어서 처리해야 할 때 읽으세요.

#### 2.3.1 Table 하위 모듈

하위 모듈 색인: [`references/lark-base-table.md`](references/lark-base-table.md)

| 명령                                            | 용도 / 사용 시점             | 필독 reference                                                                                                                                                                                                | 라우팅 주의                                                                        |
| ----------------------------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `+table-list / +table-get`                      | 테이블 목록 조회, 또는 단일 테이블 상세 조회 | [`lark-base-table-list.md`](references/lark-base-table-list.md), [`lark-base-table-get.md`](references/lark-base-table-get.md)                                                                | `+table-list`는 직렬 실행만 가능. `+table-get`은 삭제/수정 전 대상 확인에 적합     |
| `+table-create / +table-update / +table-delete` | 테이블 생성, 업데이트, 삭제  | [`lark-base-table-create.md`](references/lark-base-table-create.md), [`lark-base-table-update.md`](references/lark-base-table-update.md), [`lark-base-table-delete.md`](references/lark-base-table-delete.md) | 생성은 한 번에 테이블을 만들 때 적합. 업데이트 전 대상 테이블 확인. 삭제는 사용자가 대상을 명확히 했으면 `--yes`를 붙여 바로 실행 가능 |

#### 2.3.2 Field 하위 모듈

일반 필드 관리는 여기에서 한다. 필드 유형이 `formula` 또는 `lookup`이면 아래 “수식 / Lookup 모듈”로 이동하세요.  
하위 모듈 색인: [`references/lark-base-field.md`](references/lark-base-field.md)

| 명령                                            | 용도 / 사용 시점                 | 필독 reference                                                                                                                                                                                                                                                                                               | 라우팅 주의                                                                                                             |
| ----------------------------------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| `+field-list / +field-get`                      | 필드 구조 목록 조회, 또는 단일 필드 상세 조회 | [`lark-base-field-list.md`](references/lark-base-field-list.md), [`lark-base-field-get.md`](references/lark-base-field-get.md)                                                                                                                                                                  | 레코드 쓰기, 필드 쓰기, 분석 전에는 보통 `+field-list`를 먼저 읽음. `+field-list`는 직렬 실행만 가능. `+field-get`은 삭제/업데이트 전 대상 확인에 적합 |
| `+field-create / +field-update / +field-delete` | 일반 필드 생성, 업데이트, 삭제   | [`lark-base-field-create.md`](references/lark-base-field-create.md), [`lark-base-field-update.md`](references/lark-base-field-update.md), [`lark-base-field-delete.md`](references/lark-base-field-delete.md), [`lark-base-shortcut-field-properties.md`](references/lark-base-shortcut-field-properties.md) | 필드를 쓰기 전에 필드 속성 규격 확인. 유형이 `formula / lookup`이면 먼저 해당 guide를 읽으세요. 삭제는 사용자가 대상을 명확히 했으면 `--yes`를 붙여 바로 실행 가능 |
| `+field-search-options`                         | 필드 선택지 조회                 | [`lark-base-field-search-options.md`](references/lark-base-field-search-options.md)                                                                                                                                                                                                                          | 단일 선택/다중 선택 등 선택지형 필드에 적합                                                                             |

#### 2.3.3 Record 하위 모듈

하위 모듈 색인: [`references/lark-base-record.md`](references/lark-base-record.md), [`references/lark-base-history.md`](references/lark-base-history.md)

| 명령                                                           | 용도 / 사용 시점                                              | 필독 reference                                                                                                                                                                                                                                                                                                                     | 라우팅 주의                                                                                                                                                                     |
| -------------------------------------------------------------- | ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `+record-search / +record-list / +record-get`                  | 키워드로 레코드 검색, 레코드 상세 읽기 / 페이지 단위 내보내기, 또는 단일 레코드 상세 조회 | [`lark-base-record-search.md`](references/lark-base-record-search.md), [`lark-base-record-list.md`](references/lark-base-record-list.md), [`lark-base-record-get.md`](references/lark-base-record-get.md)                                                                              | 기본은 `+record-list` 우선. 사용자가 명확한 검색 키워드를 준 경우에만 `+record-search` 사용. 데이터 읽기는 집계 분석용이 아님. `--limit` 최댓값은 `200`. 사용자가 명확히 필요로 할 때만 다음 페이지 진행. `+record-list`는 직렬 실행만 가능 |
| `+record-upsert / +record-batch-create / +record-batch-update` | 레코드 생성, 업데이트, 일괄 쓰기                              | [`lark-base-record-upsert.md`](references/lark-base-record-upsert.md), [`lark-base-record-batch-create.md`](references/lark-base-record-batch-create.md), [`lark-base-record-batch-update.md`](references/lark-base-record-batch-update.md), [`lark-base-shortcut-record-value.md`](references/lark-base-shortcut-record-value.md) | 쓰기 전에 `+field-list`. 저장 필드만 쓰기. `+record-batch-update`는 동일 값 업데이트(같은 patch를 여러 레코드에 적용). 일괄 처리는 한 번에 `200`건 이하. 첨부 파일은 여기로 처리하지 않음 |
| `+record-upload-attachment`                                    | 기존 레코드에 첨부 파일 업로드                                | [`lark-base-record-upload-attachment.md`](references/lark-base-record-upload-attachment.md)                                                                                                                                                                                                                                        | 첨부 파일 업로드 전용 경로. `+record-upsert` / `+record-batch-*`로 첨부 값을 꾸며 넣지 마세요                                                                                   |
| `lark-cli docs +media-download`                                | Base 첨부 파일을 로컬로 다운로드                              | [`../lark-doc/references/lark-doc-media-download.md`](../lark-doc/references/lark-doc-media-download.md)                                                                                                                                                                                                                           | Base 첨부 파일의 `file_token`은 `+record-get`이 반환한 첨부 필드 배열에서 가져옴. **`lark-cli drive +download`를 사용하지 마세요**(Base 첨부 파일에는 403 반환) |
| `+record-delete / +record-history-list`                        | 레코드 삭제, 또는 특정 레코드의 변경 이력 조회                | [`lark-base-record-delete.md`](references/lark-base-record-delete.md), [`lark-base-record-history-list.md`](references/lark-base-record-history-list.md)                                                                                                                                                                           | 삭제는 사용자가 대상을 명확히 했으면 `--yes`를 붙여 바로 실행 가능. 이력 조회는 `table-id + record-id` 기준이며 테이블 전체 스캔은 지원하지 않음. `+record-history-list`는 직렬 실행만 가능 |

#### 2.3.4 View 하위 모듈

하위 모듈 색인: [`references/lark-base-view.md`](references/lark-base-view.md)

| 명령                                                  | 용도 / 사용 시점         | 필독 reference                                                                                                                                                                                                          | 라우팅 주의                                                                |
| ----------------------------------------------------- | ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `+view-list / +view-get`                              | 뷰 목록 조회, 또는 뷰 상세 조회 | [`lark-base-view-list.md`](references/lark-base-view-list.md), [`lark-base-view-get.md`](references/lark-base-view-get.md)                                                                                       | `+view-list`는 직렬 실행만 가능. `+view-get`은 기존 뷰 설정 확인에 적합    |
| `+view-create / +view-delete / +view-rename`          | 뷰 생성, 삭제, 이름 변경 | [`lark-base-view-create.md`](references/lark-base-view-create.md), [`lark-base-view-delete.md`](references/lark-base-view-delete.md), [`lark-base-view-rename.md`](references/lark-base-view-rename.md)                 | 생성 전 테이블과 뷰 유형 확인. 삭제 전 대상 확인. 사용자가 새 이름을 명확히 했으면 바로 이름 변경 가능 |
| `+view-get-filter / +view-set-filter`                 | 필터 조건 읽기 또는 설정 | [`lark-base-view-get-filter.md`](references/lark-base-view-get-filter.md), [`lark-base-view-set-filter.md`](references/lark-base-view-set-filter.md), [`lark-base-record-list.md`](references/lark-base-record-list.md) | 보통 `+record-list`와 조합해 뷰 필터 기준으로 읽음                         |
| `+view-get-sort / +view-set-sort`                     | 정렬 읽기 또는 설정      | [`lark-base-view-get-sort.md`](references/lark-base-view-get-sort.md), [`lark-base-view-set-sort.md`](references/lark-base-view-set-sort.md)                                                                            | 필드 이름은 반드시 실제 구조에서 가져올 것                                 |
| `+view-get-group / +view-set-group`                   | 그룹화 읽기 또는 설정    | [`lark-base-view-get-group.md`](references/lark-base-view-get-group.md), [`lark-base-view-set-group.md`](references/lark-base-view-set-group.md)                                                                        | 필드 이름은 반드시 실제 구조에서 가져올 것                                 |
| `+view-get-visible-fields / +view-set-visible-fields` | 뷰의 표시 필드 읽기 또는 설정 | [`lark-base-view-get-visible-fields.md`](references/lark-base-view-get-visible-fields.md), [`lark-base-view-set-visible-fields.md`](references/lark-base-view-set-visible-fields.md)                               | 뷰의 필드 순서와 표시 여부 제어. 필드 이름은 반드시 실제 구조에서 가져올 것 |
| `+view-get-card / +view-set-card`                     | 카드 뷰 읽기 또는 설정   | [`lark-base-view-get-card.md`](references/lark-base-view-get-card.md), [`lark-base-view-set-card.md`](references/lark-base-view-set-card.md)                                                                            | 카드 표시 상황에 적합                                                      |
| `+view-get-timebar / +view-set-timebar`               | 타임라인 뷰 읽기 또는 설정 | [`lark-base-view-get-timebar.md`](references/lark-base-view-get-timebar.md), [`lark-base-view-set-timebar.md`](references/lark-base-view-set-timebar.md)                                                              | 타임라인 표시 상황에 적합                                                  |

### 2.4 수식 / Lookup 모듈

사용자 요청이 파생 지표, 조건 판단, 텍스트 처리, 날짜 차이, 테이블 간 계산, 테이블 간 필터 후 값 가져오기와 관련되면 먼저 이 모듈에 해당하는지 판단하세요.

기본적으로
`formula`를 우선 고려하세요: 일반 계산, 조건 판단, 텍스트 처리, 날짜 차이, 테이블 간 집계, 그리고 테이블에 계속 표시해야 하는 파생 결과에 적합하다.  
사용자가 `lookup`을 명확히 요구하거나 상황이 본래 `from / select / where / aggregate`
형태의 고정 조회 모델링에 맞는 경우에만 `lookup`을 사용하세요.

| 명령                              | 용도 / 사용 시점 | 필독 reference                                                                                                                                                                                                                    | 라우팅 주의               |
| --------------------------------- | ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| `+field-create`（`type=formula`） | 수식 필드 생성   | [`formula-field-guide.md`](references/formula-field-guide.md), [`lark-base-field-create.md`](references/lark-base-field-create.md), [`lark-base-shortcut-field-properties.md`](references/lark-base-shortcut-field-properties.md) | guide를 읽기 전에는 바로 생성하지 마세요 |
| `+field-update`（`type=formula`） | 수식 필드 업데이트 | [`formula-field-guide.md`](references/formula-field-guide.md), [`lark-base-field-update.md`](references/lark-base-field-update.md), [`lark-base-shortcut-field-properties.md`](references/lark-base-shortcut-field-properties.md) | 먼저 현재 테이블 구조 확보 |
| `+field-create`（`type=lookup`）  | lookup 필드 생성 | [`lookup-field-guide.md`](references/lookup-field-guide.md), [`lark-base-field-create.md`](references/lark-base-field-create.md), [`lark-base-shortcut-field-properties.md`](references/lark-base-shortcut-field-properties.md)   | guide를 읽기 전에는 바로 생성하지 마세요 |
| `+field-update`（`type=lookup`）  | lookup 필드 업데이트 | [`lookup-field-guide.md`](references/lookup-field-guide.md), [`lark-base-field-update.md`](references/lark-base-field-update.md), [`lark-base-shortcut-field-properties.md`](references/lark-base-shortcut-field-properties.md)   | 테이블 간 작업이면 대상 테이블 구조도 확보 |

### 2.5 데이터 분석 모듈

일회성 분석과 임시 집계 조회에 사용한다. 사용자가 원하는 것이 “이번에 계산한 결과”이고 결과를 필드로 남기려는 것이 아니면 이 모듈을 우선하세요.

이 모듈에 들어가기 전에 먼저 몇 가지를 확인하세요:

- `+data-query`는 집계 조회(그룹화, 필터, 정렬, 집계 계산)만 하며, 원본 레코드나 건별 상세를 나열하는 데 쓰지 않는다.
- 호출자는 대상 Base의 관리자여야 하고 대상 Base의 FA(Full Access
  / 전체 접근 권한)를 가져야 한다. 그렇지 않으면 권한 오류가 반환된다.
- `+data-query`는 화이트리스트에 있는 필드 유형만 지원한다. `formula`, `lookup`, 첨부 파일, 시스템 필드, 연결 등의 필드는 다음에 사용할 수 없다:
  `dimensions / measures / filters / sort`。

| 명령          | 용도 / 사용 시점                                                | 필독 reference                                                  | 라우팅 주의                                                                                                                                             |
| ------------- | --------------------------------------------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `+data-query` | 그룹 통계, SUM / AVG / COUNT / MAX / MIN, 조건 필터 후 집계 분석 | [`lark-base-data-query.md`](references/lark-base-data-query.md) | 필드 이름은 실제 필드 이름과 정확히 일치해야 함. `+record-list` / `+record-search`로 전량을 가져와 직접 계산하지 마세요. `+data-query`는 원본 레코드를 반환하지 않음. 사용 전 권한과 필드 유형 지원 여부 확인 |

### 2.6 Workflow 모듈

제약이 많은 모듈이다. 어떤 workflow 명령이든 실행하기 전에 반드시 해당 명령 문서와 schema를 먼저 읽으세요.  
모듈 색인: [`references/lark-base-workflow.md`](references/lark-base-workflow.md)

| 명령                                   | 용도 / 사용 시점                        | 필독 reference                                                                                                                                                                                                                    | 라우팅 주의                                                                 |
| -------------------------------------- | --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `+workflow-list / +workflow-get`       | workflow 목록 조회, 또는 전체 workflow 구조 조회 | [`lark-base-workflow-list.md`](references/lark-base-workflow-list.md), [`lark-base-workflow-get.md`](references/lark-base-workflow-get.md), [`lark-base-workflow-schema.md`](references/lark-base-workflow-schema.md)    | `+workflow-list`는 요약만 반환하며 직렬 실행만 가능. 전체 구조가 필요하면 `+workflow-get` 사용 |
| `+workflow-create / +workflow-update`  | workflow 생성 또는 업데이트             | [`lark-base-workflow-create.md`](references/lark-base-workflow-create.md), [`lark-base-workflow-update.md`](references/lark-base-workflow-update.md), [`lark-base-workflow-schema.md`](references/lark-base-workflow-schema.md)   | schema를 먼저 읽을 것. 자연어만 보고 `type`을 추측하지 말 것. 실제 테이블 이름과 필드 이름 먼저 확인 |
| `+workflow-enable / +workflow-disable` | workflow 활성화 또는 비활성화           | [`lark-base-workflow-enable.md`](references/lark-base-workflow-enable.md), [`lark-base-workflow-disable.md`](references/lark-base-workflow-disable.md), [`lark-base-workflow-schema.md`](references/lark-base-workflow-schema.md) | 활성화/비활성화 전 대상 workflow 확인. `workflow_id`와 `table_id`는 접두사로 구분해야 함 |

### 2.7 Dashboard 모듈

사용자가 “대시보드, dashboard, 데이터 현황판, 차트, 시각화, block, 컴포넌트, 컴포넌트 추가, 차트 생성” 등의 키워드를 언급하면 이 모듈로 들어가고, 먼저 다음을 읽으세요
[`lark-base-dashboard.md`](references/lark-base-dashboard.md)。

| 명령                                                                          | 용도 / 사용 시점                    | 필독 reference                                                                                                                                                                                                                                                                                                                                                                                                          | 라우팅 주의                                                                     |
| ----------------------------------------------------------------------------- | ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `+dashboard-list / +dashboard-get`                                            | 대시보드 목록 조회, 또는 대시보드 상세 조회 | [`lark-base-dashboard-list.md`](references/lark-base-dashboard-list.md), [`lark-base-dashboard-get.md`](references/lark-base-dashboard-get.md), [`lark-base-dashboard.md`](references/lark-base-dashboard.md)                                                                                                                                                                                                   | 대시보드 맥락이면 guide를 먼저 읽을 것. `+dashboard-list`는 직렬 실행만 가능    |
| `+dashboard-create / +dashboard-update / +dashboard-delete`                   | 대시보드 생성, 업데이트, 삭제       | [`lark-base-dashboard-create.md`](references/lark-base-dashboard-create.md), [`lark-base-dashboard-update.md`](references/lark-base-dashboard-update.md), [`lark-base-dashboard-delete.md`](references/lark-base-dashboard-delete.md), [`lark-base-dashboard.md`](references/lark-base-dashboard.md)                                                                                                                    | 생성 전 현황판의 목표와 표시 상황을 명확히 할 것. 업데이트 전 현재 설정 읽기. 삭제 전 대상 확인 |
| `+dashboard-block-list / +dashboard-block-get`                                | 차트 컴포넌트 목록 조회, 또는 단일 block 상세 조회 | [`lark-base-dashboard-block-list.md`](references/lark-base-dashboard-block-list.md), [`lark-base-dashboard-block-get.md`](references/lark-base-dashboard-block-get.md), [`lark-base-dashboard.md`](references/lark-base-dashboard.md), [`dashboard-block-data-config.md`](references/dashboard-block-data-config.md)                                                                                     | `+dashboard-block-list`는 직렬 실행만 가능. 설정 세부를 볼 때 block config 문서 읽기 |
| `+dashboard-block-create / +dashboard-block-update / +dashboard-block-delete` | 차트 컴포넌트 생성, 업데이트, 삭제  | [`lark-base-dashboard-block-create.md`](references/lark-base-dashboard-block-create.md), [`lark-base-dashboard-block-update.md`](references/lark-base-dashboard-block-update.md), [`lark-base-dashboard-block-delete.md`](references/lark-base-dashboard-block-delete.md), [`lark-base-dashboard.md`](references/lark-base-dashboard.md), [`dashboard-block-data-config.md`](references/dashboard-block-data-config.md) | `data_config`, 차트 유형, filter가 관련되면 block config 문서를 읽을 것. 삭제 전 대상 확인 |

### 2.8 양식 모듈

양식 자체와 양식 문항을 관리한다.  
모듈 색인: [`references/lark-base-form.md`](references/lark-base-form.md), [`references/lark-base-form-questions.md`](references/lark-base-form-questions.md)  
양식 문항 관련 작업은 `form-id`가 필요하다. 얻는 방법은 `form-list`와 `form-create`의 reference를 참고한다.

| 명령                                                                       | 용도 / 사용 시점         | 필독 reference                                                                                                                                                                                                                                                      | 라우팅 주의                                                         |
| -------------------------------------------------------------------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `+form-list / +form-get`                                                   | 양식 목록 조회, 또는 단일 양식 조회 | [`lark-base-form-list.md`](references/lark-base-form-list.md), [`lark-base-form-get.md`](references/lark-base-form-get.md)                                                                                                                                 | `+form-list`로 `form-id`를 얻을 수 있음. `+form-get`은 기존 양식 설정 확인에 적합 |
| `+form-create / +form-update / +form-delete`                               | 양식 생성, 업데이트, 삭제 | [`lark-base-form-create.md`](references/lark-base-form-create.md), [`lark-base-form-update.md`](references/lark-base-form-update.md), [`lark-base-form-delete.md`](references/lark-base-form-delete.md)                                                            | 생성 후 양식 문항 작업으로 이어갈 수 있음. 업데이트/삭제 전 대상 양식 확인 |
| `+form-questions-list`                                                     | 양식 문항 목록 조회      | [`lark-base-form-questions-list.md`](references/lark-base-form-questions-list.md)                                                                                                                                                                                   | 기존 문항 구조 확인에 적합                                          |
| `+form-questions-create / +form-questions-update / +form-questions-delete` | 문항 생성, 업데이트, 삭제 | [`lark-base-form-questions-create.md`](references/lark-base-form-questions-create.md), [`lark-base-form-questions-update.md`](references/lark-base-form-questions-update.md), [`lark-base-form-questions-delete.md`](references/lark-base-form-questions-delete.md) | `form-id` 먼저 확인. 업데이트/삭제 전 대상 문항 확인                |

### 2.9 권한/역할 모듈

고급 권한을 활성화하고 Base 사용자 지정 역할을 관리한다.  
`+advperm-enable / +advperm-disable / +role-*`가 관련된
경우 작업 사용자는 반드시 Base 관리자여야 하며, 그렇지 않으면 권한 오류가 반환된다.

| 명령                                         | 용도 / 사용 시점         | 필독 reference                                                                                                                                                                                                                                         | 라우팅 주의                                                                                                                                    |
| -------------------------------------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `+advperm-enable / +advperm-disable`         | 고급 권한 활성화 또는 비활성화 | [`lark-base-advperm-enable.md`](references/lark-base-advperm-enable.md), [`lark-base-advperm-disable.md`](references/lark-base-advperm-disable.md)                                                                                                | 역할 관리 전에 먼저 활성화해야 함. 비활성화는 위험도가 높은 작업으로 기존 사용자 지정 역할이 무효화됨                                          |
| `+role-list / +role-get`                     | 역할 목록 조회, 또는 역할 상세 조회 | [`lark-base-role-list.md`](references/lark-base-role-list.md), [`lark-base-role-get.md`](references/lark-base-role-get.md), [`role-config.md`](references/role-config.md)                                                                         | `+role-list`는 직렬 실행만 가능. `+role-get`은 전체 권한 설정 확인에 적합                                                                      |
| `+role-create / +role-update / +role-delete` | 역할 생성, 업데이트, 삭제 | [`lark-base-role-create.md`](references/lark-base-role-create.md), [`lark-base-role-update.md`](references/lark-base-role-update.md), [`lark-base-role-delete.md`](references/lark-base-role-delete.md), [`role-config.md`](references/role-config.md) | `+role-create`는 `custom_role`만 지원. `+role-update`는 Delta Merge 방식이며 `role_name`과 `role_type`은 변경하지 않아도 현재 값을 전달해야 함. `+role-delete`는 되돌릴 수 없음 |

## 3. Base 공통 지식

Lark Base의 영문 이름은 `Base`이고 예전 이름은 `Bitable`이다. 따라서 옛 문서, 반환 필드, 파라미터 이름, 오류 메시지에 나타나는
`bitable`은 대부분 과거 호환을 위한 것이며, 다른 명령 체계를 써야 한다는 뜻이 아니다.

### 3.1 필드 분류와 쓰기 가능 여부

| 필드 유형      | 의미                 | `+record-upsert / +record-batch-create / +record-batch-update`의 쓰기 대상으로 바로 사용 가능 여부 | 설명                                                                 |
| -------------- | -------------------- | ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| 저장 필드      | 사용자 입력 데이터를 실제로 저장 | 가능                                                                     | 흔한 예: 텍스트, 숫자, 날짜, 단일 선택, 다중 선택, 사용자, 연결                     |
| 첨부 필드      | 파일 첨부를 저장     | 일반 필드처럼 직접 쓰면 안 됨                                                        | 첨부 업로드는 `+record-upload-attachment`, 첨부 다운로드는 `lark-cli docs +media-download` 사용 |
| 시스템 필드    | 플랫폼이 자동 관리   | 불가                                                                                 | 흔한 예: 생성 시각, 업데이트 시각, 생성자, 수정자, 자동 번호                       |
| `formula` 필드 | 표현식으로 계산      | 불가                                                                                 | 읽기 전용 필드                                                                     |
| `lookup` 필드  | 테이블 간 규칙으로 조회 참조 | 불가                                                                         | 읽기 전용 필드                                                                     |

### 3.2 작업 경로 선택 사고 모델

| 사용자 요청                               | 우선 방안                                                            | 잘못 가면 안 되는 길                                                                                                                                              |
| ----------------------------------------- | -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 일회성 분석 / 임시 통계                   | `+data-query`                                                        | `+record-list` / `+record-search`로 전량을 가져와 직접 계산하지 마세요                                                                                            |
| 결과를 테이블에 계속 표시해야 함          | `formula` 필드                                                       | 일회성 수작업 분석 결과만 주지 마세요                                                                                                                             |
| 사용자가 lookup을 명확히 요구하거나 본래 고정 조회 설정인 경우 | `lookup` 필드                                   | 기본으로 lookup부터 쓰지 마세요. formula가 더 적합한지 먼저 판단                                                                                                  |
| 원본 레코드 상세 읽기 / 키워드 검색 / 내보내기 | `+record-search / +record-list / +record-get`                   | `+data-query`를 데이터 읽기 명령으로 쓰지 마세요                                                                                                                  |
| 레코드에 첨부 파일 업로드                 | `+record-upload-attachment`                                          | `+record-upsert` / `+record-batch-*`로 첨부 값을 꾸며 넣지 마세요                                                                                                 |
| 레코드의 첨부 파일 다운로드               | `lark-cli docs +media-download --token <file_token> --output <path>` | `file_token`은 `+record-get`이 반환한 첨부 필드에서 가져옴. 사용법은 [`../lark-doc/references/lark-doc-media-download.md`](../lark-doc/references/lark-doc-media-download.md) 참고 |
| 뷰를 기준으로 필터해서 읽기               | `+view-set-filter` + `+record-list`                                  | 뷰 필터를 건너뛰고 조건을 바로 추측하지 마세요                                                                                                                    |
| 로컬 Excel / CSV를 Base로 가져오기        | `lark-cli drive +import --type bitable`                              | `+base-create`, `+table-create`, `+record-upsert`로 잘못 가지 마세요                                                                                              |

### 3.3 테이블 이름, 필드 이름, 표현식 참조

1. 테이블 이름과 필드 이름은 실제 반환값과 정확히 일치해야 하며, 출처는 `+table-list / +table-get / +field-list`여야 한다.
2. 자연어만 보고 이름을 추측하지 말고, 사용자가 말한 테이블 이름이나 필드 이름을 임의로 고쳐 쓰지 않는다.
3. `formula / lookup / data-query / workflow`
   에 나오는 이름도 똑같이 정확히 일치해야 한다. 표현식 참조, where 조건, DSL 필드 이름, workflow 설정 모두 같은 규칙을 따른다.
4. 테이블 간 상황에서는 대상 테이블 구조를 반드시 추가로 읽어야 하며, 현재 테이블만 보면 안 된다.

### 3.4 Token과 링크

우선순위가 높은 장이다. 사용자 입력에 링크나 token이 있거나, 오류가 `baseToken` / `wiki_token` /
`obj_token`을 언급하면 먼저 여기로 돌아와 확인한다.

| 입력 유형                      | 올바른 처리 방법                                 | 설명                                                                                                                                                                       |
| ------------------------------ | ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 직접 Base 링크 `/base/{token}` | token을 바로 추출해 `--base-token`으로 사용      | 전체 URL을 그대로 `--base-token`으로 쓰지 마세요                                                                                                                           |
| Wiki 링크 `/wiki/{token}`      | 먼저 `wiki.spaces.get_node`, 그다음 `node.obj_token` 사용 | `wiki_token`을 `--base-token`으로 바로 쓰지 마세요                                                                                                                |
| URL의 `?table={id}`            | 접두사로 객체 유형을 먼저 판단                   | `tbl`로 시작하면 테이블 `table-id`이며 `--table-id`로 사용 가능. `blk`로 시작하면 대시보드 `dashboard-ID`, `wkf`로 시작하면 `workflow-ID`, `ldx`로 시작하면 내장 문서이므로 모두 `--table-id`로 취급하지 마세요 |
| URL의 `?view={id}`             | `--view-id`로 추출                               | 뷰를 바로 찾을 때 적합                                                                                                                                                     |

| `lark-cli wiki spaces get_node`가 반환한 `obj_type` | 이후 경로                 | 설명                                                                                                              |
| ------------------------------------------------- | --------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `bitable`                                         | `lark-cli base +...` 우선   | shortcut이 지원하지 않으면 `lark-cli base <resource> <method>` 사용. `lark-cli api /open-apis/bitable/v1/...`로 우회하지 마세요 |
| `docx`                                            | 문서 / Drive 관련 skill로 전환 | 이 skill의 Base 명령을 계속 사용하지 않음                                                                      |
| `sheet`                                           | Sheets 관련 skill로 전환    | 이 skill의 Base 명령을 계속 사용하지 않음                                                                         |
| `slides`                                          | Drive 관련 skill로 전환     | 이 skill의 Base 명령을 계속 사용하지 않음                                                                         |
| `mindnote`                                        | Drive 관련 skill로 전환     | 이 skill의 Base 명령을 계속 사용하지 않음                                                                         |

### 3.5 신원 선택과 권한 강등 전략

Base는 보통 사용자의 개인 또는 팀 리소스이다. **기본적으로
`--as user`(사용자 신원)를 우선 사용해 모든 Base 작업을 실행**하고, 항상 신원을 명시하세요.

- **`--as user`(권장)**: 현재 로그인한 사용자 신원으로 접근 권한이 있는 Base를 조작한다. mavis에서 아직 승인하지 않았으면 먼저 다음을 실행해
  `lark-cli auth login --recommend`
  권장 scope 전체(base의 자주 쓰는 읽기/쓰기 scope 포함)를 받는다. 그래도 특정 base scope가 없다는 안내(예:
  `base:record:update`)가 나오면 `cli-skills/lark-shared/SKILL.md`
  §Agent가 대신 인증 시작의 canonical 템플릿에 따라 증분 승인을 실행한다.

- **`--as bot`(강등)**: user 신원의 권한이 부족하고 bot 신원이 대상 Base 접근 권한을 실제로 가진 경우에만 강등해서 사용한다. bot은 사용자의 비공개 리소스를 볼 수 없고, 동작은 앱 신원으로 실행된다.

**실행 규칙**:

1. 모든 작업은 기본적으로 먼저 `--as user`를 사용한다.
2. user 신원이 권한 오류를 반환하면 먼저 **재시도 불가 오류 코드**(예:
   `91403`)인지 판단한다. 맞으면 **즉시 중지**하고, 재시도나 강등 없이 바로 `lark-shared`의
   권한 부족 처리 절차에 따라 사용자가 해결하도록 안내한다.
3. 재시도 불가 오류 코드가 아니면 오류 응답에 `permission_violations` / `hint` 등의 권한 상승 안내 정보가 있는지 확인한다:
   - **권한 상승 안내가 있으면**: `lark-shared`의
     권한 부족 처리 절차에 따라 먼저 사용자가 user 신원의 권한 상승(`auth login --scope`)을 완료하도록 안내한다. 권한 상승 성공을 확인한 뒤
     `--as user`로 재시도한다.
   - **권한 상승 안내가 없으면**(리소스 수준의 접근 권한 없음 등 scope 부족이 아닌 경우): `--as bot`으로 바꿔 **한 번만** 재시도한다.
4. bot 신원도 권한 오류를 반환하면 **즉시 재시도를 중지**하고, 오류 응답에 따라 `lark-shared`
   절차대로 사용자가 해결하도록 안내한다(개발자 콘솔에서 scope를 켜거나 리소스 접근 권한을 확인하도록 안내).
5. 사용자가 “앱 신원 / bot 신원으로 작업”하라고 명확히 요구한 경우에만 user를 건너뛰고 바로 `--as bot`을 사용한다.

**보충 설명**:

- 사용자 필드: `user_id_type`과 실행 신원(user / bot)의 차이에 주의한다.

## 4. 실행 규칙

### 4.1 표준 실행 순서

1. 먼저 작업이 어느 모듈에 속하는지 판단해 명령 계열을 고르세요.
2. 사용자가 링크를 주면 먼저 token을 해석하고, wiki token, 전체 URL, 다른 객체 ID를 `base_token`으로 착각하지 마세요.
3. 구조를 먼저 확보한 뒤 명령을 작성해, 테이블 이름, 필드 이름, 표현식 참조를 추측하지 마세요.
4. 명령을 찾았으면 해당 reference를 먼저 읽고 나서 명령을 실행하세요.
5. 명령을 실행하고 반환 결과에 따라 다음 단계를 판단하세요.
6. 답변할 때는 핵심 결과와 이어서 할 수 있는 작업 정보를 함께 반환해 agent가 다음 단계를 연쇄 실행하기 쉽게 하세요.

### 4.2 어길 수 없는 규칙

1. 구조를 먼저 확보한 뒤 명령을 작성하세요. 최소한 현재 테이블 구조를 먼저 확보하고, 테이블 간 작업이면 대상 테이블 구조도 확보하세요.
2. 테이블 이름, 필드 이름, 표현식 참조를 추측하지 말고 모두 실제 반환값을 따르세요.
3. 원자 명령만 사용하세요. 다음의 옛 통합형으로 되돌아가지 마세요:
   `+table / +field / +record / +view / +history / +workspace`。
4. 레코드를 쓰기 전에 필드 구조를 읽으세요. 먼저 `+field-list`를 실행한 뒤 필드 유형에 맞춰 쓰기 값을 구성하세요.
5. 필드를 쓰기 전에 필드 속성 규격을 확인하세요. `lark-base-shortcut-field-properties.md`를 먼저 읽고 나서
   `+field-create / +field-update`의 JSON을 구성하세요.
6. 쓰기 가능한 필드만 쓰세요. 시스템 필드, 첨부 필드, `formula`, `lookup`은 기본적으로 일반 레코드 쓰기 대상으로 삼지 않습니다.
7. 집계 분석과 데이터 읽기를 분리하세요. 통계는 `+data-query`, 키워드 검색은 `+record-search`, 상세는 다음을 사용하세요:
   `+record-list / +record-get`。
8. 필터 조회는 뷰 기능으로 실행하세요. 먼저 `+view-set-filter`로 필터를 설정한 뒤 `+record-list`로 읽으세요.
9. Base 상황에서는 원시 API로 우회하지 말고, `lark-cli api /open-apis/bitable/v1/...`로 전환하지 마세요.
10. `--base-token`으로 통일하고, 옛 `--app-token`은 사용하지 마세요.
11. workflow 상황에서는 schema를 먼저 읽고, 자연어만 보고 `type`을 추측하지 마세요.
12. dashboard 상황에서는 guide를 먼저 읽으세요. 차트, 현황판, block이 언급되면 먼저 dashboard 모듈로 들어가세요.
13. formula / lookup 상황에서는 guide를 먼저 읽으세요. guide를 읽기 전에는 바로 생성하거나 업데이트하지 마세요.

### 4.3 동시 실행, 페이지 처리, 일괄 제한

- `+table-list / +field-list / +record-list / +view-list / +record-history-list / +role-list / +dashboard-list / +dashboard-block-list / +workflow-list`
  동시 호출은 금지이며 직렬 실행만 하세요.
- `+record-list`로 페이지를 넘길 때 `--limit` 최댓값은 `200`이다. 첫 묶음을 가져온 뒤
  `has_more`를 확인하고, 사용자가 데이터가 더 필요하다고 명확히 한 경우에만 다음 페이지를 진행하세요.
- 일괄 쓰기는 한 번에 `200`건을 넘기지 마세요.
- 같은 테이블에 연속으로 쓸 때는 반드시 직렬로 쓰고, 묶음 사이에 `0.5–1`초 지연을 두세요.

### 4.4 확인과 답변 규칙

- 뷰 이름 변경은 사용자가 “어느 뷰를 어떤 이름으로 바꿀지” 명확히 했으면 `+view-rename`을 바로 실행하면 됩니다.
- 레코드 / 필드 / 테이블 삭제는 사용자가 삭제하겠다고 명확히 말했고 대상이 분명하면 `+record-delete / +field-delete / +table-delete`를
  `--yes`를 붙여 바로 실행할 수 있습니다.
- 삭제 대상이 여전히 모호하면 먼저 `+record-get / +field-get / +table-get` 또는 해당 list 명령으로 확인하세요.
- `+base-create / +base-copy`
  성공하면 답변에서 새 Base의 식별 정보를 반드시 먼저 알려 주세요. 결과에 접근 가능한 링크가 있으면 함께 알려 주세요.
- Base가 bot 신원으로 생성되거나 복사되면 shortcut이 현재 CLI 사용자에게
  `full_access`를 자동으로 추가 부여하려 시도하고, 출력에
  `permission_grant`를 반환한다. agent가 별도로 승인 절차를 수동 구성할 필요는 없다. owner 이전은 반드시 따로 확인해야 하며 임의로 실행하지 마세요.

## 5. 흔한 오류와 복구

| 오류 / 현상                                         | 의미                                                            | 복구 동작                                                                                                                                                                        |
| --------------------------------------------------- | --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `1254064`                                           | 날짜 형식 오류                                                  | 밀리초 타임스탬프를 사용. 문자열 / 초 단위 아님                                                                                                                                  |
| `1254068`                                           | 하이퍼링크 형식 오류                                            | `{text, link}` 객체 사용                                                                                                                                                         |
| `1254066`                                           | 사용자 필드 오류                                                | `[{id:"ou_xxx"}]`를 사용하고 `user_id_type` 확인                                                                                                                                 |
| `1254045`                                           | 필드 이름이 없음                                                | 필드 이름 확인(공백, 대소문자 포함)                                                                                                                                              |
| `1254015`                                           | 필드 값 유형 불일치                                             | 먼저 `+field-list`, 그다음 유형에 맞춰 구성                                                                                                                                      |
| `param baseToken is invalid` / `base_token invalid` | wiki token, workspace token 등 다른 token을 `base_token`으로 사용 | 입력이 `/wiki/...`에서 왔으면 먼저 `lark-cli wiki spaces get_node`로 실제 `obj_token`을 가져올 것. `obj_type=bitable`이면 `node.obj_token`을 `--base-token`으로 재시도하고 `bitable/v1`로 우회하지 말 것 |
| `not found`이며 사용자가 준 것이 wiki 링크          | wiki token을 base token으로 사용한 경우에 흔함                  | `bitable/v1`로 우회하지 말고 wiki 해석을 먼저 되짚어 확인                                                                                                                        |
| formula / lookup 생성 실패                          | 가이드를 읽지 않았거나 구조가 잘못됨                            | `formula-field-guide.md` / `lookup-field-guide.md`를 먼저 읽고 guide에 따라 요청을 다시 구성                                                                                     |
| 시스템 필드 / 수식 필드 쓰기 실패                   | 읽기 전용 필드를 쓰기 가능 필드로 취급                          | 저장 필드에 쓰고, 계산 결과는 formula / lookup / 시스템 필드가 자동 산출하게 할 것                                                                                               |
| `1254104`                                           | 일괄 처리 200건 초과                                            | 나눠서 호출                                                                                                                                                                      |
| `1254291`                                           | 동시 쓰기 충돌                                                  | 직렬 쓰기 + 묶음 사이 지연                                                                                                                                                       |
| `91403`                                             | 해당 Base 접근 권한 없음                                        | **재시도하지 마세요**. `lark-shared` 권한 부족 처리 절차에 따라 사용자가 권한 문제를 해결하도록 안내하세요                                                                       |

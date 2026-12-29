# Workflow 데이터 구조 참고

이 문서는 Workflow의 전체 데이터 구조를 정의하며 다음에 적용된다:
- **조회 시나리오**: `+workflow-get`이 반환하는 `steps` 구조 이해
- **생성/수정 시나리오**: `+workflow-create` / `+workflow-update`의 `--json` body 구성
> 💡 **이 문서는 순수 필드 참고 자료이다**. 워크플로 **생성/수정**의 전체 예시가 필요하면 [workflow-guide.md](lark-base-workflow-guide.md)를 읽는다.
---
## 📖 빠른 탐색

필요에 따라 해당 장으로 이동한다:

| 필요 | 장 |
|------|------|
| Step 기본 구조 이해 | [WorkflowStep 기본 구조](#workflowstep-기본-구조) |
| Trigger 유형과 data 필드 조회 | [Trigger data](#trigger-data-상세-구조) |
| Action 유형과 data 필드 조회 | [Action data](#action-data-상세-구조) |
| Branch/Loop 구조 조회 | [Branch data](#branch-data-상세-구조) / [System data](#system-data-상세-구조) |
| ValueInfo/Condition 등 공통 타입 조회 | [공통 타입](#공통-타입) |

---

## WorkflowStep 기본 구조

각 단계(Trigger / Action / Branch / System)는 다음 필드를 공유한다:

```json
{
  "id": "step_xxx",
  "type": "AddRecordTrigger",
  "title": "새 주문 감시",
  "next": "step_yyy",
  "data": {}
}
```

| 필드 | 유형 | 필수 | 설명 |
|------|------|------|------|
| `id` | string | 예 | 단계 고유 ID(사용자 정의. `next`와 `children.links[].to`에서 참조) |
| `type` | string | 예 | 단계 유형. 아래 열거값 참고 |
| `title` | string | 아니요 | 단계 제목 |
| `children` | StepChildren | 아니요 | 하위 관계 간선. 모든 분기/반복을 담당 |
| `next` | string | null | 아니요 | 선형 후속 노드 ID. `null`은 흐름의 끝 |
| `data` | object | 예 | 단계 상세 구성. `type`에 따라 다르며 이후 각 절 참고 |

> **기본 원칙**: 연결은 `children`에, 확장 식별자는 `meta`에, 입력 파라미터는 `data`에 쓴다.

---

## StepChildren과 ChildLink

### StepChildren

```json
{
  "links": [ /* ChildLink[] */ ]
}
```

| 필드 | 유형 | 설명 |
|------|------|------|
| `links` | ChildLink[] | 하위 관계 간선 목록. 하위 관계가 없으면 빈 배열 `[]` |

### ChildLink

각 관계 간선은 현재 노드에서 대상 노드로 향하는 방향 연결을 나타낸다:

```json
{ "kind": "if_true", "to": "step_4", "label": "branch_1", "desc": "금액이 1000 초과" }
```

| 필드 | 유형 | 필수 | 설명 |
|------|------|------|------|
| `kind` | string | 예 | 관계 유형: `if_true` / `if_false` / `case` / `loop_start` / `slot` |
| `to` | string | 예 | 대상 노드 ID |
| `label` | string | 아니요 | 선택 라벨(예: `branch_1`, `tool`, `llm`, `memory`) |
| `desc` | string | 아니요 | 선택 의미 설명(예: "영업 부서", "긍정적 감정") |

`kind` 사용 시나리오:

| kind | 사용 노드 | 설명 |
|------|---------|------|
| `if_true` | IfElseBranch | 조건이 참일 때 이동 |
| `if_false` | IfElseBranch | 조건이 거짓일 때 이동 |
| `case` | SwitchBranch / AIClassificationBranch | 다중 분기. `label`은 `branch_1` 같은 중립 라벨을 권장하고 `desc`에 의미를 쓴다 |
| `loop_start` | Loop | 반복 본문 진입점 |
| `slot` | AIAgentAction | LLM / 도구 / 기억 하위 노드를 연결. `label`은 `llm` / `tool` / `memory` |

---

## StepType 열거값

### Trigger 유형

| type | 설명 |
|------|------|
| `AddRecordTrigger` | 레코드가 추가될 때 트리거 |
| `SetRecordTrigger` | 레코드가 수정될 때 트리거 |
| `ChangeRecordTrigger` | 레코드가 조건을 만족할 때 트리거 |
| `TimerTrigger` | 예약 트리거 |
| `ReminderTrigger` | 날짜 알림 트리거 |
| `LarkMessageTrigger` | Lark 메시지 수신 트리거 |

> 모든 Trigger 노드에는 `children`을 **설정하지 않으며**, `next`로 후속 노드를 연결한다.

### 트리거 선택 가이드

| 요구 사항 | 트리거 |
|---------|--------|
| 레코드가 추가될 때 | `AddRecordTrigger` |
| 필드가 특정 값으로 바뀔 때(**수정만**) | `SetRecordTrigger` |
| **추가와 수정 모두** 트리거 | `ChangeRecordTrigger` |
| 어느 것을 쓸지 확실하지 않을 때 | `ChangeRecordTrigger` |

> ⚠️ `SetRecordTrigger`는 수정만 감시하고, `ChangeRecordTrigger`는 추가 + 수정을 모두 감시한다.

### Action 유형

| type | 설명 |
|------|------|
| `AddRecordAction` | 레코드 추가 |
| `SetRecordAction` | 레코드 업데이트 |
| `FindRecordAction` | 레코드 찾기 |
| `Delay` | 지연 |
| `LarkMessageAction` | Lark 메시지 전송 |
| `GenerateAiTextAction` | AI 텍스트 생성 |

> 모든 Action 노드에는 `children`을 **설정하지 않으며**, `next`로 후속 노드를 연결한다.

### Branch 유형

| type | 설명 |
|------|------|
| `IfElseBranch` | 조건 분기. `children.links`에 `if_true`와 `if_false` 포함 |
| `SwitchBranch` | 다중 분기. `children.links`에 여러 `case` 포함 |

### System 유형

| type | 설명 |
|------|------|
| `Loop` | 반복. `children.links`에 반복 본문 진입점을 가리키는 `loop_start` 포함 |

---

## Trigger data 상세 구조


### AddRecordTrigger

```json
{
  "table_name": "주문 테이블",
  "watched_field_name": "상태",
  "trigger_control_list": ["pasteUpdate", "automationBatchUpdate"],
  "condition_list": [] /* AndCondition 배열 */ 
}
```

| 필드 | 필수 | 설명 |
|------|------|------|
| `table_name` | 예 | 감시할 테이블 이름 |
| `watched_field_name` | 예 | 감시할 필드 이름 |
| `trigger_control_list` | 아니요 | 트리거 제어. 선택 값: `pasteUpdate` / `automationBatchUpdate` / `syncUpdate` / `appendImport` / `openAPIBatchUpdate` |
| `condition_list` | 아니요 | 필터 조건 배열. 각 요소는 AndCondition 구조이며, 여러 AndCondition은 OR 관계 |

### ChangeRecordTrigger

```json
{
  "table_name": "작업 테이블",
  "trigger_control_list": [],
  "condition": null
}
```

| 필드 | 필수 | 설명 |
|------|------|------|
| `table_name` | 예 | 감시할 테이블 이름 |
| `trigger_control_list` | 아니요 | 트리거 제어. 선택 값: `pasteUpdate` / `automationBatchUpdate` / `syncUpdate` / `appendImport` |
| `condition_list` | 아니요 | 필터 조건 배열. 각 요소는 AndCondition 구조이며, 여러 AndCondition은 OR 관계 |

### SetRecordTrigger

```json
{
  "table_name": "주문 테이블",
  "record_watch_conjunction": "and",
  "record_watch_info": [ /* FieldCondition[] */ ],
  "field_watch_info": [
    { "field_name": "상태", "operator": "is", "value": [{ "value_type": "text", "value": "발송됨" }] }
  ],
  "trigger_control_list": [],
  "condition_list": null
}
```

| 필드 | 필수 | 설명 |
|------|----|------|
| `table_name` | 예  | 감시할 테이블 이름 |
| `record_watch_conjunction` | 아니요  | 레코드 필터 결합 방식: `and` / `or`, 기본값 `and` |
| `record_watch_info` | 아니요  | 레코드 수준 필터 조건(수정 전 값 매칭). 비어 있으면 전체 감시 |
| `field_watch_info` | 예  | 필드 수준 감시 조건 목록. 최소 1개 |
| `trigger_control_list` | 아니요  | 트리거 제어. 선택 값: `pasteUpdate` / `automationBatchUpdate` / `syncUpdate` / `appendImport` |
| `condition_list` | 아니요  | 필터 조건 배열. 각 요소는 AndCondition 구조이며, 여러 AndCondition은 OR 관계 |

`FieldWatchItem`：

| 필드 | 유형 | 설명 |
|------|------|------|
| `field_name` | string | 감시할 필드 이름 |
| `operator` | string | 연산자(필드가 조건을 만족해야 한다고 명시한 경우에만 작성) |
| `value` | ValueInfo[] | 트리거 값 |

### TimerTrigger

```json
{
  "rule": "WEEKLY",
  "start_time": "2025-01-01 09:00",
  "sub_unit": [1, 3, 5],
  "is_never_end": true
}
```

| 필드 | 필수 | 설명 |
|------|------|------|
| `rule` | 예 | `NO_REPEAT` / `DAILY` / `WEEKLY` / `MONTHLY` / `YEARLY` / `WORKDAY` / `CUSTOM` |
| `start_time` | 아니요 | 시작 시간. 형식 `yyyy-MM-dd HH:mm` |
| `interval` | 아니요 | 사용자 지정 간격 [1,30](CUSTOM만) |
| `unit` | 아니요 | 사용자 지정 단위: `SECOND` / `MINUTE` / `HOUR` / `DAY` / `WEEK` / `MONTH` / `YEAR` |
| `sub_unit` | 아니요 | 하위 단위(`WEEKLY`이면 요일 배열 0-6, `MONTHLY`이면 날짜 배열 1-31) |
| `end_time` | 아니요 | 종료 시간 |
| `is_never_end` | 아니요 | 종료 없이 계속할지 여부 |

### ReminderTrigger

```json
{
  "table_name": "프로젝트 테이블",
  "field_name": "마감일",
  "offset": 1,
  "unit": "DAY",
  "hour": 9,
  "minute": 0,
  "condition_list": null
}
```

| 필드 | 필수 | 설명 |
|------|------|------|
| `table_name` | 예 | 테이블 이름 |
| `field_name` | 예 | 날짜 필드 이름(반드시 DateTime / CreatedTime / Formula / Lookup 유형) |
| `unit` | 예 | 오프셋 단위: `MINUTE` / `HOUR` / `DAY` / `WEEK` / `MONTH` |
| `offset` | 예 | 앞당기거나 늦추는 오프셋(양수=앞당김, 음수=늦춤. 범위는 `unit`에 따라 다름): `MINUTE` ∈ {0, 5, 15, 30, -5, -15, -30}; `HOUR` ∈ [-6, -1] ∪ [1, 6]; `DAY` ∈ [-7, 7]; `WEEK` ∈ [-7, -1] ∪ [1, 7]; `MONTH` ∈ [-7, -1] ∪ [1, 7] |
| `hour` | 예 | 트리거 시(0-23). 기본값 9 |
| `minute` | 예 | 트리거 분(0-59). 기본값 0 |
| `condition_list` | 아니요 | 필터 조건 배열. 각 요소는 AndCondition 구조이며, 여러 AndCondition은 OR 관계  | 


### LarkMessageTrigger

```json
{
  "receive_scene": "group",
  "receiver": [{ "value_type": "group", "value": {"id": "oc_xxxx", "name": "테스트 그룹"} }],
  "scope": "all",
  "filter": {
    "conjunction": "and",
    "content_contains": ["키워드"],
    "sender_contains": [{ "value_type": "user", "value": {"id": "ou_xxxx", "name": ""} }],
    "is_new_message": true,
    "is_message_contain_attachment": false
  }
}
```

| 필드 | 필수 | 설명|
|------|------|---|
| `receive_scene` | 예 | 수신 시나리오: `group`(그룹 채팅) / `chat`(1:1 채팅)|
| `receiver` | 예 | 트리거 출처. `user` / `group` / `ref` 지원. 1:1 채팅에서는 "봇과 1:1 채팅할 수 있는 사용자", 그룹 채팅에서는 "메시지를 받는 그룹"을 뜻한다|
| `scope` | 예 | 트리거 범위: `at`(@멘션) / `all`(모든 메시지). 그룹 채팅에서만 유효하며 1:1 채팅에서는 이 파라미터를 지정하지 않는다|
| `filter` | 예 | MessageFilter 메시지 필터 조건|

`MessageFilter`：

| 필드 | 유형 | 설명 |
|------|------|----|
| `conjunction` | string | `and` 모든 조건 충족 / `or` 하나라도 충족|
| `content_contains` | string[] | 키워드 목록|
| `sender_contains` | ValueInfo[] | 발신자 필터(그룹 채팅+그룹 출처일 때만 적용되며 1:1 채팅에서는 이 파라미터를 지정하지 않는다)|
| `is_new_message` | boolean | 새 토픽 메시지만(그룹 채팅에서만 유효하며 1:1 채팅에서는 이 파라미터를 지정하지 않는다)|
| `is_message_contain_attachment` | boolean | 첨부 파일이 있는 메시지만 트리거할지 여부|

## Action data 상세 구조

### AddRecordAction

```json
{
  "table_name": "주문 테이블",
  "field_values": [
    { "field_name": "고객 이름", "value": [{ "value_type": "text", "value": "김민수" }] },
    { "field_name": "금액", "value": [{ "value_type": "number", "value": 100 }] },
    { "field_name": "생성자", "value": [{ "value_type": "ref", "value": "$.trigger_1.fieldIdxxx" }] }
  ]
}
```

| 필드 | 필수 | 설명 |
|------|------|------|
| `table_name` | 예 | 대상 테이블 이름 |
| `field_values` | 예 | RecordFieldValue[] |

### SetRecordAction

```json
{
  "table_name": "주문 테이블",
  "max_set_record_num": 10,
  "field_values": [
    { "field_name": "상태", "value": [{ "value_type": "option", "value": { "id": "opt1", "name": "완료" } }] }
  ],
  "filter_info": { /* RecordFilterInfo */ },
  "ref_info": { "step_id": "step_trigger" }
}
```

| 필드 | 필수 | 설명 |
|------|------|------|
| `table_name` | 예 | 대상 테이블 이름 |
| `max_set_record_num` | 아니요 | 최대 업데이트 레코드 수. 기본값 100, 범위 1-15000 |
| `field_values` | 예 | RecordFieldValue[] |
| `filter_info` | 아니요* | RecordFilterInfo 필터 조건(`ref_info`와 상호 배타) |
| `ref_info` | 아니요* | RefInfo. 앞 단계의 레코드를 참조(`filter_info`와 상호 배타) |

### FindRecordAction

```json
{
  "table_name": "고객 테이블",
  "field_names": ["고객 이름", "연락처", "등급"],
  "should_proceed_when_no_results": true,
  "filter_info": { /* RecordFilterInfo */ }
}
```

| 필드 | 필수 | 설명 |
|------|------|------|
| `table_name` | 예 | 대상 테이블 이름 |
| `field_names` | 예 | 조회할 필드 이름 목록. 최소 1개 |
| `should_proceed_when_no_results` | 아니요 | 결과가 없어도 후속 단계를 계속할지 여부. 기본값 `true` |
| `filter_info` | 아니요* | RecordFilterInfo(`ref_info`와 상호 배타) |
| `ref_info` | 아니요* | RefInfo(`filter_info`와 상호 배타) |

### Delay

```json
{ "duration": 30 }
```

| 필드 | 필수 | 설명 |
|------|------|------|
| `duration` | 예 | 지연 시간(분). 범위 [1, 120] |

### LarkMessageAction

```json
{
  "receiver": [{ "value_type": "user", "value": {"id": "ou_xxxx"} }],
  "send_to_everyone": false,
  "title": [{ "value_type": "text", "value": "새 주문 알림" }],
  "content": [
    { "value_type": "text", "value": "고객 " },
    { "value_type": "ref", "value": "$.trigger_1.fldCustomerName" },
    { "value_type": "text", "value": " 님이 새 주문을 생성했습니다" }
  ],
  "btn_list": [
    { "text": "상세 보기", "btn_action": "openLink", "link": [{ "value_type": "text", "value": "https://example.com" }] }
  ]
}
```

| 필드 | 필수 | 설명 |
|------|------|------|
| `receiver` | 예 | ValueInfo[] |
| `send_to_everyone` | 예 | 모두에게 보낼지 여부 |
| `title` | 아니요 | TextRefItem[] 메시지 제목 |
| `content` | 예 | TextRefItem[] 메시지 내용 |
| `btn_list` | 예 | 버튼 목록. 필요 없으면 빈 배열 |

`ButtonConfig`：

| 필드 | 유형 | 설명 |
|------|------|------|
| `text` | string | 버튼 텍스트 |
| `btn_action` | string | `addRecord` / `setRecord` / `openLink` |
| `link` | ValueInfo[] | 이동 링크(`openLink`일 때 사용) |
| `table_name` | string | 작업 대상 테이블 이름(`addRecord`일 때 사용) |
| `record_values` | RecordFieldValue[] | 레코드 값 지정(`addRecord` / `setRecord`일 때 사용) |

### GenerateAiTextAction

```json
{
  "prompt": [
    { "value_type": "text", "value": "다음 내용을 요약해 주세요: " },
    { "value_type": "ref", "value": "$.step_1.fieldxxx" }
  ]
}
```

| 필드 | 필수 | 설명 |
|------|------|------|
| `prompt` | 예 | TextRefItem[] 프롬프트. `text` / `ref` 지원 |


## Branch data 상세 구조

### IfElseBranch

`children.links`에는 `if_true`와 `if_false` 두 간선이 있고, `next`는 두 분기가 합류한 뒤의 후속 노드를 가리킨다.

**복잡한 다중 분기 시나리오(분기 수 >= 3)라면 중첩 IfElseBranch가 아니라 SwitchBranch를 사용해야 한다**

```json
{
  "condition": {
    "conjunction": "or",
    "conditions": [
      {
        "conjunction": "and",
        "conditions": [
          {
            "left_value": { "value_type": "ref", "value": "$.step_1.fieldxxx" },
            "operator": "isGreater",
            "right_value": [{ "value_type": "number", "value": 1000 }]
          }
        ]
      }
    ]
  }
}
```

| 필드 | 필수 | 설명 |
|------|------|------|
| `condition` | 예 | OrGroup 판단 조건. 구조는 `(A and B) or (C and D)` |

### SwitchBranch

`children.links`에는 여러 `case` 간선이 있다(`label`은 `branch_1`, `branch_2`를 권장하고 의미는 `desc`에 쓴다).

```json
{
  "mode": "exclusive",
  "no_match_action": "classifyToOther",
  "child_branch_list": [
    {
      "name": "높은 우선순위",
      "condition": {
        "conjunction": "or",
        "conditions": [
          {
            "conjunction": "and",
            "conditions": [
              {
                "left_value": { "value_type": "ref", "value": "$.step_1.fieldxxx" },
                "operator": "is",
                "right_value": [{ "value_type": "text", "value": "P0" }]
              }
            ]
          }
        ]
      }
    }
  ]
}
```

| 필드 | 필수 | 설명 |
|------|------|------|
| `mode` | 아니요 | 분기 모드. `exclusive`: 배타 모드로 조건을 만족하는 하위 분기 하나만 실행. `parallel`: 병렬 모드로 조건을 만족하는 모든 하위 분기 실행. 기본값 `exclusive` |
| `no_match_action` | 아니요 | `mode=exclusive`일 때 사용. 일치하는 것이 없을 때의 처리 전략. `classifyToOther`: 기타 분기로 분류. `fail`: 오류를 내고 종료. 기본값 `classifyToOther` |
| `fail_mode` | 아니요 | `mode=parallel`일 때 사용. 일부 분기에서 오류가 났을 때의 전략. `partialSuccess`: 일부만 성공해도 계속. `fail`: 하나라도 실패하면 종료. 기본값 `partialSuccess` |
| `match_mode` | 아니요 | `mode=parallel`일 때 사용. 모든 분기가 조건을 만족하지 않을 때의 전략. `noneMatchSkip`: 건너뛰고 계속. `noneMatchFail`: 오류를 내고 종료. 기본값 `noneMatchSkip` |
| `child_branch_list` | 예 | BranchItem[]. 조건 분기 1-10개 |

`BranchItem`：

| 필드 | 유형 | 설명 |
|------|------|------|
| `name` | string | 분기 이름 |
| `condition` | OrGroup | 분기 조건 |


## System data 상세 구조

### Loop

`children.links`에는 반복 본문 진입점을 가리키는 `loop_start` 간선이 있고, `next`는 반복이 끝난 뒤의 후속 노드를 가리킨다.

```json
{
  "loop_mode": "continue",
  "max_loop_times": 100,
  "data": [{ "value_type": "ref", "value": "$.find_record_stepIdxxx.fieldRecords" }]
}
```

| 필드 | 필수 | 설명 |
|------|------|------|
| `data` | 예 | ValueInfo[](`ref` 타입만 지원). 반복 데이터 소스이며 하나만 넣을 수 있다 |
| `loop_mode` | 아니요 | 한 회차에서 오류가 났을 때 계속할지 여부: `end`(종료) / `continue`(계속) |
| `max_loop_times` | 아니요 | 최대 반복 횟수 |

---


## 공통 타입

### ValueInfo

모든 값의 기본 타입이며 `value_type`으로 구분한다:

| value_type | value 타입 | 설명 | 예시 |
|------------|-----------|------|------|
| `text` | string | 텍스트 | `"김민수"` |
| `number` | number | 숫자 | `100` |
| `boolean` | boolean | 불리언 값 | `true` |
| `date` | string | 날짜. 구체적인 시간 문자열 또는 상대 시간 값 | `"2025/01/01"`, `"2025/01/01 11:00"`, `"now"`, `"now 11:00"`, `"today"`, `"today 11:00"`, `"yesterday"`, `"yesterday 11:00"`, `"lastWeek"`, `"currentMonth"`, `"lastMonth"`, `"theLastWeek"`, `"theNextWeek"`, `"theLastMonth"`, `"theNextMonth"` |
| `option` | `{ id, name }` | 옵션 | `{ "id": "opt1", "name": "완료" }` |
| `link` | `{ text, link }` | 링크(텍스트와 URL 포함). 텍스트와 URL의 형식은 ValueInfo의 text/ref 타입일 수 있다 | `{ "text": [{ "value_type": "text", "value": "상세 보기" }], "link": [{ "value_type": "text", "value": "https://example.com" }] }`, `{ "text": [{ "value_type": "text", "value": "상세 보기" }], "link": [{ "value_type": "ref", "value": "$.step_1.fldXXX" }] }` |
| `user` | `{ id, name }` | 사용자 OpenID, 이름 | `{ "id": "ou_xxxx", "name": "김민수" }` |
| `group` | `{ id, name }` | 그룹 Chat ID, 이름 | `{ "id": "oc_xxx", "name": "테스트 그룹" }` |
| `ref` | `string` | 앞 노드의 출력을 참조하는 경로 | ref 참조 변수 상세 장 참고 |

> ⚠️ **사용자를 다루는 모든 value의 id는 OpenID(`ou_xxxx` 형식)로 통일한다**. 변환은 CLI 계층이 처리한다
> ⚠️ **그룹을 다루는 모든 value의 id는 ChatID(`oc_xxxx` 형식)로 통일한다**. 변환은 CLI 계층이 처리한다

### ref 참조 변수 상세

`ref` 타입은 워크플로에서 노드 간 데이터를 전달하는 핵심 메커니즘이다. `value_type`이 `ref`이면 `value`는 앞 노드의 특정 출력 변수를 가리킨다. 이 절에서는 각 노드에서 참조할 수 있는 출력 변수 정의를 자세히 설명한다.

#### 참조 경로 형식

```
$.{stepId}
$.{stepId}.{pathId}
$.{stepId}.{pathId}.{childPathId}
$.{stepId}.{pathId}.{childPathId}.{grandChildPathId}
```

- `{stepId}`: 앞 노드의 `id`(즉 WorkflowStep의 `id` 필드)
- `{pathId}`: 노드 출력의 경로 식별자
- 여러 단계 하위 탐색 지원. 예를 들어 필드의 속성 참조: `$.step_1.fldXXX.name`

---

#### 트리거 노드 출력

##### 레코드 트리거(AddRecordTrigger / ChangeRecordTrigger / SetRecordTrigger / ReminderTrigger)

이 4가지 트리거의 출력 구조는 완전히 같다:

| pathId | 설명 | 참조 예시 |
|--------|------|----------|
| `{fieldId}` | 필드 id. 구성 테이블의 모든 필드 또는 지정한 필드 id에서 생성되며 필드 속성으로 하위 탐색 가능 | `$.{stepId}.{fieldId}` |
| `{fieldId}.fieldId` | 필드 id 속성 | `$.{stepId}.{fieldId}.fieldId}` |
| `{fieldId}.fieldName` | 필드 이름 속성 | `$.{stepId}.{fieldId}.fieldName}` |
| `startTime` | 트리거 타임스탬프 | `$.{stepId}.startTime` |
| `recordId` | 레코드 ID | `$.{stepId}.recordId` |
| `recordLink` | 레코드 링크 | `$.{stepId}.recordLink` |
| `recordCreatedUser` | 레코드 생성자 | `$.{stepId}.recordCreatedUser` |
| `recordCreatedTime` | 레코드 생성 시간 | `$.{stepId}.recordCreatedTime` |
| `recordModifiedUser` | 마지막 수정자 | `$.{stepId}.recordModifiedUser` |
| `recordModifiedTime` | 마지막 수정 시간 | `$.{stepId}.recordModifiedTime` |

**동적 필드 출력 규칙**:

- 트리거에 구성한 테이블의 모든 필드를 읽는다
- 필드마다 출력 하나를 생성한다: `pathId` = fieldId
- 필드가 연결 필드이면 children은 연결 테이블의 모든 필드이다(한 단계만 하위 탐색하며 재귀하지 않음)
- 각 필드는 특정 필드 속성으로 하위 탐색할 수 있다(「필드 속성 하위 탐색」 참고)

**recordLink의 children**: 테이블을 구성했으면 해당 테이블의 모든 뷰 목록이며, 각 뷰는 `{ pathId: viewId, pathName: viewName, pathType: 'string' }`이다. 참조 예시: `$.{stepId}.recordLink.{viewId}`.

##### TimerTrigger(예약 트리거)

| pathId | 설명 | 참조 예시 |
|--------|------|----------|
| `scheduleTime` | 예약 트리거 시간 | `$.{stepId}.scheduleTime` |

##### LarkMessageTrigger(Lark 메시지 트리거)

| pathId | 설명 | 참조 예시 |
|--------|------|----------|
| `Sender` | 메시지 발신자 | `$.{stepId}.Sender` |
| `AtUser` | 메시지에서 @된 사용자 | `$.{stepId}.AtUser` |
| `SenderGroup` | 메시지가 있는 그룹(그룹 채팅에만 해당) | `$.{stepId}.SenderGroup` |
| `MessageSendTime` | 메시지 발송 시간 | `$.{stepId}.MessageSendTime` |
| `MessageContent` | 메시지 본문 | `$.{stepId}.MessageContent` |
| `MessageType` | 메시지 유형 식별자 | `$.{stepId}.MessageType` |
| `MessageID` | 메시지 고유 식별자 | `$.{stepId}.MessageID` |
| `MessageLink` | 메시지 링크(그룹 채팅에만 해당) | `$.{stepId}.MessageLink` |
| `ParentID` | 답장 대상 메시지 ID | `$.{stepId}.ParentID` |
| `ThreadID` | 속한 토픽 메시지 ID | `$.{stepId}.ThreadID` |
| `Attachments` | 메시지의 첨부 파일 | `$.{stepId}.Attachments` |

조건 제한:

- 1:1 채팅(`receive_scene = "Chat"`)이면 `SenderGroup`과 `MessageLink`를 사용할 수 없다

---

#### 작업 노드 출력

##### FindRecordAction(레코드 찾기)

| pathId | 설명 | 참조 예시|
|--------|------|-------|
| `fieldRecords` | 찾은 모든 레코드의 참조(Loop 순회에 사용 가능) | `$.{stepId}.fieldRecords`|
| `firstfieldsRecord` | 첫 번째 일치 레코드 | `$.{stepId}.firstfieldsRecord`|
| `firstfieldsRecord.{fieldId}` | 첫 레코드의 필드 값. 필드 속성으로 하위 탐색 가능 | `$.{stepId}.firstfieldsRecord.{fieldId}`|
| `firstfieldsRecord.recordId` | 레코드 ID 배열 | `$.{stepId}.firstfieldsRecord.recordId`|
| `fields` | 찾은 모든 레코드의 특정 열 값 | 참조 미지원|
| `fields.{fieldId}` | 사용자가 선택한 필드 | `$.{stepId}.fields.{fieldId}`|
| `fields.{fieldId}.fieldId` | 사용자가 선택한 필드 id 배열 | `$.{stepId}.fields.{fieldId}.fieldId`|
| `fields.{fieldId}.fieldName` | 사용자가 선택한 필드 이름 배열 | `$.{stepId}.fields.{fieldId}.fieldName`|
| `fields.recordId` | 레코드 ID 배열 | `$.{stepId}.fields.recordId`|
| `recordNum` | 찾은 레코드 총수 | `$.{stepId}.recordNum`|

##### AddRecordAction(레코드 추가)

| pathId | 설명 | 참조 예시 |
|--------|------|----------|
| `{fieldId}` | 사용자가 구성한 필드 값. 필드 속성으로 하위 탐색 가능 | `$.{stepId}.{fieldId}` |
| `{fieldId}.fieldId` | 사용자가 구성한 필드 id | `$.{stepId}.{fieldId}.fieldId}` |
| `{fieldId}.fieldName` | 사용자가 구성한 필드 이름 | `$.{stepId}.{fieldId}.fieldName}` |
| `recordId` | 추가된 레코드 ID | `$.{stepId}.recordId` |
| `recordLink` | 추가된 레코드 URL | `$.{stepId}.recordLink` |

##### SetRecordAction(레코드 업데이트)

| pathId | 설명 | 참조 예시 |
|--------|------|----------|
| `{fieldId}` | 사용자가 구성한 필드 값. 필드 속성으로 하위 탐색 가능 | `$.{stepId}.{fieldId}` |
| `{fieldId}.fieldId` | 사용자가 구성한 필드 id | `$.{stepId}.{fieldId}.fieldId}` |
| `{fieldId}.fieldName` | 사용자가 구성한 필드 이름 | `$.{stepId}.{fieldId}.fieldName}` |
| `recordId` | 레코드 ID 배열(여러 레코드를 업데이트할 수 있으므로) | `$.{stepId}.recordId` |

##### GenerateAiTextAction(AI 텍스트 생성)

| pathId | 설명 | 참조 예시 |
|--------|------|----------|
| (전체 출력) | AI가 생성한 텍스트 내용(하위 탐색 미지원. `$.{stepId}`만 참조 가능) | `$.{stepId}` |

##### 출력이 없는 작업 노드

다음 노드는 참조할 수 있는 출력 데이터를 만들지 않는다:

- **Delay**(지연 대기)
- **LarkMessageAction**(Lark 메시지 전송)

---

#### 분기 노드 출력

다음 분기 노드는 모두 참조할 수 있는 출력 데이터를 만들지 않는다:

- **IfElseBranch**(조건 분기)
- **SwitchBranch**(다중 조건 분기)

---

#### 시스템 노드 출력

##### Loop(반복)

| pathId | 설명 | 참조 예시 |
|--------|------|----------|
| `item` | 현재 반복 요소 | `$.{stepId}.item` |
| `index` | 0부터 시작하는 반복 인덱스 | `$.{stepId}.index` |

**`item`의 타입 추론 규칙**(반복 데이터 소스에 따라 결정):

**시나리오 1: 레코드 집합 순회** — 데이터 소스가 `record` 타입(예: FindRecordAction의 `fieldRecords`)이면 `item` 타입은 `record`이며 구체적인 필드를 더 선택할 수 있다:

| 설명 | 참조 예시 |
|------|----------|
| 현재 순회 중인 레코드(record) | `$.{loopStepId}.item` |
| 레코드의 특정 필드 | `$.{loopStepId}.item.{fieldId}` |
| 0부터 시작하는 인덱스(number) | `$.{loopStepId}.index` |

**시나리오 2: 필드 순회** — 데이터 소스가 첨부 파일 필드, 사람 필드 같은 다중 값 필드이면 `item`은 해당 필드의 타입을 이어받으며 필드 속성으로 더 하위 탐색할 수 있다:

| 설명 | 참조 예시 |
|------|----------|
| 현재 순회 중인 요소(데이터 소스 필드 타입을 이어받음. 예: 사람 필드) | `$.{loopStepId}.item` |
| 사용자 이름 | `$.{loopStepId}.item.name` |
| 0부터 시작하는 인덱스(number) | `$.{loopStepId}.index` |

---

#### 필드 속성 하위 탐색

각 필드 변수는 필드의 속성까지 더 하위 탐색할 수 있다. 모든 필드는 최소한 `fieldId`와 `fieldName` 두 기본 속성을 지원하며, 일부 필드는 추가 속성도 지원한다:

| 필드 유형 | 속성 이름 | 속성 pathId | 속성 pathType | 설명 |
|----------|---------|-------------|--------------|------|
| **모든 필드(기본)** | 필드 ID | `fieldId` | `string` | 필드의 고유 식별자 |
| | 필드 이름 | `fieldName` | `string` | 필드의 표시 이름 |
| **사람 필드**(User / CreatedUser / ModifiedUser) | 이름 | `name` | `string` | 사용자 이름 |
| **날짜 필드**(DateTime / CreatedTime / ModifiedTime) | 타임스탬프 | `timestamp` | `number` | 타임스탬프 값 |
| **첨부 파일 필드**(Attachment) | 파일 이름 | `fileName` | `string` | 첨부 파일 이름 |
| | 파일 유형 | `fileType` | `string` | MIME 타입 |
| | 파일 크기 | `size` | `number` | 파일 바이트 수 |
| | 파일 Token | `fileToken` | `string` | 첨부 파일 token |
| **하이퍼링크 필드**(URL) | 텍스트 | `text` | `string` | 링크의 텍스트 부분 |
| | 링크 | `link` | `string` | 링크의 URL 부분 |
| **자동 번호 필드**(AutoNumber) | 일련번호 | `sequence` | `number` | 번호의 순수 숫자 일련번호 |
| **연결 필드**(SingleLink / DuplexLink) | 필드 하위 탐색 | `{fieldId}` | - | 연결 테이블의 필드로 하위 탐색 가능 |

> 그 밖의 필드 유형(텍스트, 숫자, 체크박스, 단일/다중 선택, 전화, 지리 위치, 진행률, 수식, 조회 참조 등)은 `fieldId`와 `fieldName` 두 기본 속성만 지원한다.

하위 탐색 참조 예시:

```
$.{stepId}.{fieldId}              → 필드 값 자체
$.{stepId}.{fieldId}.fieldId      → 필드 ID(string)
$.{stepId}.{fieldId}.fieldName    → 필드 이름(string)
$.{stepId}.{fieldId}.name         → 사람 이름 목록(array<string>, 사람 필드만)
$.{stepId}.{fieldId}.unionId      → 사람 unionId 목록(array<string>, 사람 필드만)
$.{stepId}.{fieldId}.timestamp    → 타임스탬프(array<number>, 날짜 필드만)
$.{stepId}.{fieldId}.fileName     → 파일 이름 목록(array<string>, 첨부 파일 필드만)
$.{stepId}.{fieldId}.fileToken    → 파일 Token 목록(array<string>, 첨부 파일 필드만)
```

---

#### 노드 출력 기능 총람

| 노드 | 유형 | 출력 있음 | 출력 특성 |
|------|------|--------|---------|
| AddRecordTrigger | 트리거 | ✅ | 동적(테이블 필드 + 레코드 속성) |
| ChangeRecordTrigger | 트리거 | ✅ | 동적(테이블 필드 + 레코드 속성) |
| SetRecordTrigger | 트리거 | ✅ | 동적(테이블 필드 + 레코드 속성) |
| ReminderTrigger | 트리거 | ✅ | 동적(테이블 필드 + 레코드 속성) |
| TimerTrigger | 트리거 | ✅ | 정적(scheduleTime만) |
| LarkMessageTrigger | 트리거 | ✅ | 정적(메시지 속성 목록) |
| FindRecordAction | 액션 | ✅ | 동적(사용자가 선택한 필드) |
| AddRecordAction | 액션 | ✅ | 동적(사용자가 구성한 필드) |
| SetRecordAction | 액션 | ✅ | 동적(사용자가 구성한 필드) |
| GenerateAiTextAction | 액션 | ✅ | 정적(단일 string) |
| Delay | 액션 | ❌ | 출력 없음 |
| LarkMessageAction | 액션 | ❌ | 출력 없음 |
| IfElseBranch | 분기 | ❌ | 출력 없음 |
| SwitchBranch | 분기 | ❌ | 출력 없음 |
| Loop | 시스템 | ✅ | 동적(데이터 소스에 따름) |

---

### TextRefItem

텍스트와 참조를 섞어 쓰며, 메시지 내용처럼 동적으로 이어 붙이는 시나리오에 사용한다:

```json
[
  { "value_type": "text", "value": "고객 " },
  { "value_type": "ref", "value": "$.step_1.fieldxxx" },
  { "value_type": "text", "value": " 님이 새 주문을 생성했습니다" }
]
```

### RecordFieldValue

```json
{ "field_name": "고객 이름", "value": [{ "value_type": "text", "value": "김민수" }] }
```

### AndCondition(Trigger 필터 조건)

```json
{
  "conjunction": "and",
  "conditions": [
    { "field_name": "상태", "operator": "is", "value": [{ "value_type": "text", "value": "진행 중" }] }
  ]
}
```

### OrGroup(Branch 분기 조건)

```json
{
  "conjunction": "or",
  "conditions": [
    {
      "conjunction": "and",
      "conditions": [
        {
          "left_value": { "value_type": "ref", "value": "$.step_1.fieldxxx" },
          "operator": "isGreater",
          "right_value": [{ "value_type": "number", "value": 1000 }]
        }
      ]
    }
  ]
}
```

**operator 선택 값:** `is` / `isNot` / `containsAny` / `doesNotContainAny` / /`containsAll`/ `isEmpty` / `isNotEmpty` / `isGreater` / `isGreaterEqual` / `isLess` / `isLessEqual`

### RecordFilterInfo
** conjunction은 and만 지원하므로, 필드X가 A 또는 B와 같은 조건을 구현하려면 containsAny를 사용할 수 있다
```json
{
  "conjunction": "and",
  "conditions": [
    { "field_name": "상태", "operator": "is", "value": [{ "value_type": "text", "value": "진행 중" }] }
  ]
}
```

### Select / MultiSelect 필드 다중 값 매칭

| 작업 | operator | 올바른 작성법 |
|------|---------|---------|
| 단일 값과 같음 | `is` | `[{"value_type": "option", "value": {"name": "L2"}}]` |
| 여러 값 매칭(L2 또는 L3) | `containsAny` | `[{"value_type": "option", "value": {"name": "L2"}}, {"value_type": "option", "value": {"name": "L3"}}]` |

> ⚠️ `is` 조건을 여러 개 쓰지 않는다(OR로 처리되어 AND를 구현할 수 없음). 여러 값을 매칭할 때는 `containsAny` 연산자를 권장한다.

> ⚠️ **Select 필드 조건**: `value_type`은 반드시 `option`이어야 하며, `value` 객체에는 `name`만 전달해도 된다(예: `{"name": "L2"}`). 옵션 ID는 필요 없다.

### RefInfo

```json
{ "step_id": "step_trigger" }
```

---

## 전체 예시: 조건 분기 + 메시지 전송

```json
{
  "title": "새 주문 자동 알림",
  "steps": [
    {
      "id": "step_1",
      "type": "AddRecordTrigger",
      "title": "「주문 테이블」에 레코드가 추가되면 트리거",
      "next": "step_2",
      "data": {
        "table_name": "주문 테이블",
        "watched_field_name": "주문 번호"
      }
    },
    {
      "id": "step_2",
      "type": "IfElseBranch",
      "title": "주문 금액이 1000보다 큰지 판단",
      "children": {
        "links": [
          { "kind": "if_true", "to": "step_3" },
          { "kind": "if_false", "to": "step_4" }
        ]
      },
      "next": "step_5",
      "data": {
        "condition": {
          "conjunction": "or",
          "conditions": [{
            "conjunction": "and",
            "conditions": [{
              "left_value": { "value_type": "ref", "value": "$.step_1.fieldxxx" },
              "operator": "isGreater",
              "right_value": [{ "value_type": "number", "value": 1000 }]
            }]
          }]
        }
      }
    },
    {
      "id": "step_3",
      "type": "LarkMessageAction",
      "title": "관리자에게 고액 주문 결재 알림",
      "next": null,
      "data": {
        "receiver": [{ "value_type": "ref", "value": "$.step_1.fieldxxx" }],
        "send_to_everyone": false,
        "title": [{ "value_type": "text", "value": "고액 주문 알림" }],
        "content": [
          { "value_type": "text", "value": "새 주문 금액: " },
          { "value_type": "ref", "value": "$.step_1.fieldxxx" },
          { "value_type": "text", "value": "위안입니다. 제때 결재해 주세요." },
        ],
        "btn_list": []
      }
    },
    {
      "id": "step_4",
      "type": "SetRecordAction",
      "title": "소액 주문을 승인됨으로 자동 표시",
      "next": null,
      "data": {
        "table_name": "주문 테이블",
        "ref_info": { "step_id": "step_1" },
        "field_values": [
          { "field_name": "결재 상태", "value": [{ "value_type": "text", "value": "승인됨" }] }
        ]
      }
    },
    {
      "id": "step_5",
      "type": "GenerateAiTextAction",
      "title": "AI 주문 처리 일일 보고서 생성",
      "next": null,
      "data": {
        "prompt": [
          { "value_type": "text", "value": "다음 주문 정보를 바탕으로 간단한 처리 일일 보고서를 작성해 주세요: " },
          { "value_type": "ref", "value": "$.step_1.fieldxxx" }
        ]
      }
    }
  ]
}
```

---

## 참고

- [lark-base-workflow-create](lark-base-workflow-create.md) — 워크플로 생성 명령
- [lark-base-workflow-update](lark-base-workflow-update.md) — 워크플로 업데이트 명령
- [lark-base-workflow-list](lark-base-workflow-list.md) — 워크플로 목록 명령

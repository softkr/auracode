# Workflow 구성 가이드

이 문서는 Workflow의 전체 구성 예시, 자주 쓰는 패턴, 오류 방지 가이드를 제공한다.

> **관련 문서**:
> - Workflow 데이터 구조 참고: [lark-base-workflow-schema.md](lark-base-workflow-schema.md)
> - 생성 명령: [lark-base-workflow-create.md](lark-base-workflow-create.md)
> - 업데이트 명령: [lark-base-workflow-update.md](lark-base-workflow-update.md)

---

## 빠른 시작

### 가장 간단한 Workflow

레코드가 추가되면 메시지 알림 전송:

```json
{
  "client_token": "1704067200",
  "title": "새 주문 자동 알림",
  "steps": [
    {
      "id": "trigger_1",
      "type": "AddRecordTrigger",
      "title": "새 주문 감시",
      "next": "action_1",
      "data": {
        "table_name": "주문 테이블",
        "watched_field_name": "주문 번호"
      }
    },
    {
      "id": "action_1",
      "type": "LarkMessageAction",
      "title": "알림 전송",
      "next": null,
      "data": {
        "receiver": [{ "value_type": "user", "value": {"id": "ou_xxxx", "name": "김민수"} }],
        "send_to_everyone": false,
        "title": [{ "value_type": "text", "value": "새 주문 알림" }],
        "content": [
          { "value_type": "text", "value": "새 주문이 접수되었습니다" }
        ],
        "btn_list": []
      }
    }
  ]
}
```

---

## 시나리오 빠른 참조

| 시나리오 | 단계 조합 | 예시 |
|------|---------|------|
| 추가 트리거+알림 | AddRecordTrigger → LarkMessageAction | [아래](#예시-1-레코드-추가-트리거--메시지-전송) |
| 예약+반복 | TimerTrigger → FindRecordAction → Loop → LarkMessageAction | [아래](#예시-2-예약-트리거--레코드-찾기--반복-순회--메시지-전송) |
| 조건 판단 | ... → IfElseBranch → 분기 처리 | [아래](#예시-3-조건-분기ifelsebranch) |
| 다중 분류 | ... → SwitchBranch → 다중 분기 처리 | [아래](#예시-4-다중-분기switchbranch) |
| 복합 조합 | 예약+찾기+반복+분기+메시지 | [아래](#예시-5-조합-시나리오예약찾기반복분기메시지) |

---

## 전체 예시

### 예시 1: 레코드 추가 트리거 + 메시지 전송

**시나리오**: 주문 테이블에 레코드가 추가되면 Lark 메시지를 보내 담당자에게 알린다.

```json
{
  "client_token": "1704067201",
  "title": "새 주문 자동 알림",
  "steps": [
    {
      "id": "step_trigger",
      "type": "AddRecordTrigger",
      "title": "주문 추가 시 트리거",
      "next": "step_notify",
      "data": {
        "table_name": "주문 테이블",
        "watched_field_name": "주문 번호",
        "condition_list": null
      }
    },
    {
      "id": "step_notify",
      "type": "LarkMessageAction",
      "title": "주문 알림 전송",
      "next": null,
      "data": {
        "receiver": [{ "value_type": "ref", "value": "$.step_trigger.fldManager" }],
        "send_to_everyone": false,
        "title": [{ "value_type": "text", "value": "새 주문 알림" }],
        "content": [
          { "value_type": "text", "value": "고객 " },
          { "value_type": "ref", "value": "$.step_trigger.fldCustomer" },
          { "value_type": "text", "value": " 님이 새 주문을 생성했습니다. 금액: ¥" },
          { "value_type": "ref", "value": "$.step_trigger.fldAmount" }
        ],
        "btn_list": [
          {
            "text": "주문 보기",
            "btn_action": "openLink",
            "link": [{ "value_type": "ref", "value": "$.step_trigger.recordLink" }]
          }
        ]
      }
    }
  ]
}
```

**핵심 포인트**:
- `AddRecordTrigger`는 `table_name` 테이블의 `watched_field_name` 필드를 감시한다
- `ref`로 트리거가 출력한 필드 값을 참조한다(필드 이름이 아니라 fieldId임에 주의)
- `recordLink`는 트리거의 내장 출력으로, 레코드 링크를 뜻한다

---

### 예시 2: 예약 트리거 + 레코드 찾기 + 반복 순회 + 메시지 전송

**시나리오**: 매일 오전 9시에 대기 중인 주문을 모두 찾아 각 고객에게 알림을 보낸다.

```json
{
  "client_token": "1704067202",
  "title": "일일 대기 주문 알림",
  "steps": [
    {
      "id": "step_timer",
      "type": "TimerTrigger",
      "title": "매일 오전 9시 트리거",
      "next": "step_find_orders",
      "data": {
        "rule": "DAILY",
        "start_time": "2025-01-01 09:00",
        "is_never_end": true
      }
    },
    {
      "id": "step_find_orders",
      "type": "FindRecordAction",
      "title": "대기 중인 주문 모두 찾기",
      "next": "step_loop_customers",
      "data": {
        "table_name": "주문 테이블",
        "field_names": ["고객 이름", "주문 금액", "고객 연락처"],
        "should_proceed_when_no_results": false,
        "filter_info": {
          "conjunction": "and",
          "conditions": [
            {
              "field_name": "상태",
              "operator": "is",
              "value": [{ "value_type": "option", "value": { "name": "대기 중" } }]
            }
          ]
        }
      }
    },
    {
      "id": "step_loop_customers",
      "type": "Loop",
      "title": "주문별 순회",
      "children": {
        "links": [
          { "kind": "loop_start", "to": "step_send_reminder" }
        ]
      },
      "next": null,
      "data": {
        "loop_mode": "continue",
        "max_loop_times": 100,
        "data": [{
          "value_type": "ref",
          "value": "$.step_find_orders.fieldRecords"
        }]
      }
    },
    {
      "id": "step_send_reminder",
      "type": "LarkMessageAction",
      "title": "독촉 메시지 전송",
      "next": null,
      "data": {
        "receiver": [{
          "value_type": "ref",
          "value": "$.step_loop_customers.item.fldContact"
        }],
        "send_to_everyone": false,
        "title": [{ "value_type": "text", "value": "주문 처리 알림" }],
        "content": [
          { "value_type": "text", "value": "안녕하세요. 고객님의 주문 " },
          { "value_type": "ref", "value": "$.step_loop_customers.item.fldName" },
          { "value_type": "text", "value": " 금액 ¥" },
          { "value_type": "ref", "value": "$.step_loop_customers.item.fldAmount" },
          { "value_type": "text", "value": " 건을 처리하고 있습니다." }
        ],
        "btn_list": []
      }
    }
  ]
}
```

**핵심 포인트**:
- `Loop.data`에는 반드시 `ref` 타입의 데이터 소스를 전달한다(보통 FindRecordAction의 `fieldRecords`)
- `Loop.children.links`에는 반드시 반복 본문을 가리키는 `kind: "loop_start"` 링크가 있어야 한다
- 반복 본문 안에서는 `$.{loopStepId}.item.{fieldId}`로 현재 순회 중인 레코드의 필드를 참조한다
- `$.{loopStepId}.index`로 현재 인덱스를 가져온다(0부터 시작)

---

### 예시 3: 조건 분기(IfElseBranch)

**시나리오**: 주문 금액에 따라 고액 주문은 관리자에게 결재 알림을 보내고, 소액 주문은 자동 통과시킨다.

```json
{
  "client_token": "1704067203",
  "title": "주문 금액 자동 판단",
  "steps": [
    {
      "id": "step_trigger",
      "type": "AddRecordTrigger",
      "title": "주문 추가 시 트리거",
      "next": "step_check_amount",
      "data": {
        "table_name": "주문 테이블",
        "watched_field_name": "주문 금액"
      }
    },
    {
      "id": "step_check_amount",
      "type": "IfElseBranch",
      "title": "고액 주문인지 판단",
      "children": {
        "links": [
          { "kind": "if_true", "to": "step_notify_manager", "label": "high", "desc": "금액>=10000" },
          { "kind": "if_false", "to": "step_auto_approve", "label": "normal", "desc": "금액<10000" }
        ]
      },
      "next": "step_log",
      "data": {
        "condition": {
          "conjunction": "or",
          "conditions": [
            {
              "conjunction": "and",
              "conditions": [
                {
                  "left_value": { "value_type": "ref", "value": "$.step_trigger.fldAmount" },
                  "operator": "isGreaterEqual",
                  "right_value": [{ "value_type": "number", "value": 10000 }]
                }
              ]
            }
          ]
        }
      }
    },
    {
      "id": "step_notify_manager",
      "type": "LarkMessageAction",
      "title": "관리자에게 고액 주문 결재 알림",
      "next": "step_log",
      "data": {
        "receiver": [{ "value_type": "user", "value": {"id": "ou_manager", "name": "관리자"} }],
        "send_to_everyone": false,
        "title": [{ "value_type": "text", "value": "고액 주문 결재 대기" }],
        "content": [
          { "value_type": "text", "value": "고액 주문 ¥" },
          { "value_type": "ref", "value": "$.step_trigger.fldAmount" },
          { "value_type": "text", "value": " 건의 결재가 필요합니다" }
        ],
        "btn_list": []
      }
    },
    {
      "id": "step_auto_approve",
      "type": "SetRecordAction",
      "title": "소액 주문을 심사 완료로 자동 표시",
      "next": "step_log",
      "data": {
        "table_name": "주문 테이블",
        "ref_info": { "step_id": "step_trigger" },
        "field_values": [
          {
            "field_name": "결재 상태",
            "value": [{ "value_type": "option", "value": { "name": "자동 심사 완료" } }]
          }
        ]
      }
    },
    {
      "id": "step_log",
      "type": "GenerateAiTextAction",
      "title": "주문 처리 로그 생성",
      "next": null,
      "data": {
        "prompt": [
          { "value_type": "text", "value": "주문 처리 로그를 생성해 주세요. 금액: " },
          { "value_type": "ref", "value": "$.step_trigger.fldAmount" }
        ]
      }
    }
  ]
}
```

**핵심 포인트**:
- `IfElseBranch.children.links`에는 반드시 `if_true`와 `if_false` 두 분기가 있어야 한다
- `next`는 두 분기가 합류한 뒤의 단계를 가리킨다(선택. null이면 분기에서 종료)
- `condition`은 OrGroup 구조를 사용하며 `(A and B) or (C and D)` 형태의 복합 조건을 지원한다
- 분기 안에서는 `ref_info`로 트리거 레코드를 참조하고, `filter_info`로 레코드를 일괄 필터링할 수 있다

---

### 예시 4: 다중 분기(SwitchBranch)

**시나리오**: 주문 우선순위(P0/P1/P2)에 따라 서로 다른 처리 흐름을 실행한다.

```json
{
  "client_token": "1704067204",
  "title": "우선순위별 주문 분류 처리",
  "steps": [
    {
      "id": "step_trigger",
      "type": "AddRecordTrigger",
      "title": "주문 추가 시 트리거",
      "next": "step_classify",
      "data": {
        "table_name": "주문 테이블",
        "watched_field_name": "우선순위"
      }
    },
    {
      "id": "step_classify",
      "type": "SwitchBranch",
      "title": "우선순위별 분류",
      "children": {
        "links": [
          { "kind": "case", "to": "step_p0_handler", "label": "p0", "desc": "P0-긴급" },
          { "kind": "case", "to": "step_p1_handler", "label": "p1", "desc": "P1-높음" },
          { "kind": "case", "to": "step_p2_handler", "label": "p2", "desc": "P2-보통" },
          { "kind": "case", "to": "step_other_handler", "label": "other", "desc": "기타" }
        ]
      },
      "next": null,
      "data": {
        "mode": "exclusive",
        "no_match_action": "classifyToOther",
        "child_branch_list": [
          {
            "name": "P0-긴급",
            "condition": {
              "conjunction": "or",
              "conditions": [
                {
                  "conjunction": "and",
                  "conditions": [
                    {
                      "left_value": { "value_type": "ref", "value": "$.step_trigger.fldPriority" },
                      "operator": "is",
                      "right_value": [{ "value_type": "option", "value": { "name": "P0" } }]
                    }
                  ]
                }
              ]
            }
          },
          {
            "name": "P1-높음",
            "condition": {
              "conjunction": "or",
              "conditions": [
                {
                  "conjunction": "and",
                  "conditions": [
                    {
                      "left_value": { "value_type": "ref", "value": "$.step_trigger.fldPriority" },
                      "operator": "is",
                      "right_value": [{ "value_type": "option", "value": { "name": "P1" } }]
                    }
                  ]
                }
              ]
            }
          },
          {
            "name": "P2-보통",
            "condition": {
              "conjunction": "or",
              "conditions": [
                {
                  "conjunction": "and",
                  "conditions": [
                    {
                      "left_value": { "value_type": "ref", "value": "$.step_trigger.fldPriority" },
                      "operator": "is",
                      "right_value": [{ "value_type": "option", "value": { "name": "P2" } }]
                    }
                  ]
                }
              ]
            }
          }
        ]
      }
    },
    {
      "id": "step_p0_handler",
      "type": "LarkMessageAction",
      "title": "P0 긴급 처리",
      "next": null,
      "data": {
        "receiver": [{ "value_type": "user", "value": {"id": "ou_director", "name": "본부장"} }],
        "send_to_everyone": false,
        "title": [{ "value_type": "text", "value": "🚨 P0 긴급 주문" }],
        "content": [{ "value_type": "text", "value": "즉시 처리해야 하는 새 P0 긴급 주문이 있습니다" }],
        "btn_list": []
      }
    },
    {
      "id": "step_p1_handler",
      "type": "SetRecordAction",
      "title": "높은 우선순위로 표시",
      "next": null,
      "data": {
        "table_name": "주문 테이블",
        "ref_info": { "step_id": "step_trigger" },
        "field_values": [
          { "field_name": "처리 상태", "value": [{ "value_type": "text", "value": "높은 우선순위 대기" }] }
        ]
      }
    },
    {
      "id": "step_p2_handler",
      "type": "Delay",
      "title": "일반 주문 지연 처리",
      "next": null,
      "data": { "duration": 60 }
    },
    {
      "id": "step_other_handler",
      "type": "SetRecordAction",
      "title": "기타 주문 표시",
      "next": null,
      "data": {
        "table_name": "주문 테이블",
        "ref_info": { "step_id": "step_trigger" },
        "field_values": [
          { "field_name": "처리 상태", "value": [{ "value_type": "text", "value": "분류 대기" }] }
        ]
      }
    }
  ]
}
```

**핵심 포인트**:
- `SwitchBranch`는 3갈래 이상의 분기에 적합하다(3갈래 미만이면 `IfElseBranch`가 더 간결하다)
- `children.links`에서 `kind: "case"`의 `label`은 `child_branch_list`의 조건에 대응한다
- `mode: "exclusive"`는 배타 실행을 뜻한다(처음 일치한 분기를 실행한 뒤 중단)
- `no_match_action: "classifyToOther"`는 일치하는 것이 없으면 마지막 `case`(폴백 분기)로 간다는 뜻이다

---

### 예시 5: 조합 시나리오(예약+찾기+반복+분기+메시지)

**시나리오**: 매일 오전 9시에 어제 주문을 찾아 금액별로 등급을 나누고, 등급별 영업 담당자에게 서로 다른 알림을 보낸다.

```json
{
  "client_token": "1704067205",
  "title": "일일 주문 등급별 알림",
  "steps": [
    {
      "id": "step_timer",
      "type": "TimerTrigger",
      "title": "매일 오전 9시 트리거",
      "next": "step_find_orders",
      "data": {
        "rule": "DAILY",
        "start_time": "2025-01-01 09:00",
        "is_never_end": true
      }
    },
    {
      "id": "step_find_orders",
      "type": "FindRecordAction",
      "title": "어제 주문 모두 찾기",
      "next": "step_loop",
      "data": {
        "table_name": "주문 테이블",
        "field_names": ["주문 번호", "고객 이름", "금액", "영업 담당자"],
        "should_proceed_when_no_results": false,
        "filter_info": {
          "conjunction": "and",
          "conditions": [
            { "field_name": "생성 시간", "operator": "isGreaterEqual", "value": [{ "value_type": "date", "value": "yesterday" }] }
          ]
        }
      }
    },
    {
      "id": "step_loop",
      "type": "Loop",
      "title": "주문별 순회",
      "children": {
        "links": [
          { "kind": "loop_start", "to": "step_classify" }
        ]
      },
      "next": "step_summary",
      "data": {
        "loop_mode": "continue",
        "max_loop_times": 500,
        "data": [{ "value_type": "ref", "value": "$.step_find_orders.fieldRecords" }]
      }
    },
    {
      "id": "step_classify",
      "type": "SwitchBranch",
      "title": "금액별 분류",
      "children": {
        "links": [
          { "kind": "case", "to": "step_vip_notify", "label": "vip", "desc": "VIP >= 10만" },
          { "kind": "case", "to": "step_normal_notify", "label": "normal", "desc": "일반 < 10만" }
        ]
      },
      "next": null,
      "data": {
        "mode": "exclusive",
        "no_match_action": "fail",
        "child_branch_list": [
          {
            "name": "VIP 주문",
            "condition": {
              "conjunction": "or",
              "conditions": [
                {
                  "conjunction": "and",
                  "conditions": [
                    {
                      "left_value": { "value_type": "ref", "value": "$.step_loop.item.fldAmount" },
                      "operator": "isGreaterEqual",
                      "right_value": [{ "value_type": "number", "value": 100000 }]
                    }
                  ]
                }
              ]
            }
          },
          {
            "name": "일반 주문",
            "condition": {
              "conjunction": "or",
              "conditions": [
                {
                  "conjunction": "and",
                  "conditions": [
                    {
                      "left_value": { "value_type": "ref", "value": "$.step_loop.item.fldAmount" },
                      "operator": "isLess",
                      "right_value": [{ "value_type": "number", "value": 100000 }]
                    }
                  ]
                }
              ]
            }
          }
        ]
      }
    },
    {
      "id": "step_vip_notify",
      "type": "LarkMessageAction",
      "title": "VIP 주문 알림",
      "next": null,
      "data": {
        "receiver": [{ "value_type": "ref", "value": "$.step_loop.item.fldSales" }],
        "send_to_everyone": false,
        "title": [{ "value_type": "text", "value": "🌟 VIP 고액 주문" }],
        "content": [
          { "value_type": "text", "value": "축하합니다! VIP 주문이 접수되었습니다 ¥" },
          { "value_type": "ref", "value": "$.step_loop.item.fldAmount" },
          { "value_type": "text", "value": ", 고객: " },
          { "value_type": "ref", "value": "$.step_loop.item.fldCustomer" }
        ],
        "btn_list": []
      }
    },
    {
      "id": "step_normal_notify",
      "type": "LarkMessageAction",
      "title": "일반 주문 알림",
      "next": null,
      "data": {
        "receiver": [{ "value_type": "ref", "value": "$.step_loop.item.fldSales" }],
        "send_to_everyone": false,
        "title": [{ "value_type": "text", "value": "새 주문 알림" }],
        "content": [
          { "value_type": "text", "value": "새 주문이 접수되었습니다 ¥" },
          { "value_type": "ref", "value": "$.step_loop.item.fldAmount" }
        ],
        "btn_list": []
      }
    },
    {
      "id": "step_summary",
      "type": "GenerateAiTextAction",
      "title": "일일 보고서 생성",
      "next": null,
      "data": {
        "prompt": [
          { "value_type": "text", "value": "어제의 주문 처리 일일 보고서를 생성해 주세요" }
        ]
      }
    }
  ]
}
```

---

## 구성 요령

### Loop 구성 요점

1. **데이터 소스**: `Loop.data`에는 반드시 `ref` 타입을 전달한다. 보통 `FindRecordAction`의 `fieldRecords`이다
2. **반복 본문**: `children.links`에는 반드시 반복 본문 진입점을 가리키는 `kind: "loop_start"`가 있어야 한다
3. **참조**: 반복 본문 안에서는 `$.{loopStepId}.item.{fieldId}`로 현재 요소를 참조한다
4. **인덱스**: `$.{loopStepId}.index`로 현재 인덱스를 가져온다(0부터 시작)

### 분기 구성 요점

1. **IfElseBranch**:
   - 이분 판단(예/아니요, 초과/미만)에 적합
   - `children.links`에는 반드시 `if_true`와 `if_false`가 있어야 한다
   - `next`로 합류 지점을 가리킬 수 있다

2. **SwitchBranch**:
   - 다중 분류(3갈래 이상)에 적합
   - `label`은 `child_branch_list`의 조건 순서에 대응한다
   - 폴백 분기(기타)를 하나 추가하는 것을 권장한다

### 필드 값 구성

| 필드 유형 | value_type | 예시 |
|---------|------------|------|
| 텍스트 | `text` | `{"value_type": "text", "value": "김민수"}` |
| 숫자 | `number` | `{"value_type": "number", "value": 100}` |
| 단일 선택 | `option` | `{"value_type": "option", "value": {"name": "완료"}}` |
| 사람 | `user` | `{"value_type": "user", "value": {"id": "ou_xxxx"}}` |
| 참조 | `ref` | `{"value_type": "ref", "value": "$.step_1.fldxxx"}` |

---

## 흔한 오류 방지

### 빈도 높은 오류 Top 10

| # | 오류 메시지 | 원인 | 해결 방법 |
|---|---------|------|---------|
| 1 | `path "xxx" does not exist in the output path tree` | ref 참조 경로가 잘못되었거나 stepId가 없음 | stepId가 steps 배열에 있는지 확인한다. 필드 이름이 아니라 fieldId를 사용한다. 경로가 `$.`로 시작하는지 확인한다 |
| 2 | `recordInfo.conditions must be non-empty` | `condition_list`가 빈 배열 `[]` | `null`을 사용하거나 해당 필드를 생략한다 |
| 3 | `At least one of filter info and ref info is required` | SetRecordAction/FindRecordAction에 대상 지정 조건이 없음 | `filter_info` 또는 `ref_info` 중 하나를 반드시 제공한다 |
| 4 | `client token is empty` | `client_token` 누락 | 요청마다 고유한 값(타임스탬프 또는 임의 문자열)을 전달한다 |
| 5 | `valueType 'text' not allowed for fieldType '3'` | select 유형 필드 값 형식 오류 | `option` 타입을 사용한다 |
| 6 | `Undefined Step Type` | 지원하지 않는 StepType 사용 | `CreateRecordTrigger`가 아니라 `AddRecordTrigger`를 사용한다 |
| 7 | `prompt references an unknown reference from step` | 참조한 stepId가 없음 | 참조하는 step이 같은 workflow의 steps 배열에 있는지 확인한다 |
| 8 | `[2200] Internal Error` | 1. steps[].id 중복 2. next/children.links가 없는 step을 참조 | 모든 step id가 고유한지 확인하고 참조 관계를 점검한다 |
| 9 | 워크플로 구조가 불완전 | Branch/Loop 노드에 `children`이 없음 | Branch(IfElseBranch/SwitchBranch)와 Loop 노드만 `children`이 필요하며, Trigger/Action 노드에는 설정하지 않는다 |
| 10 | 중첩 분기가 지나치게 복잡 | 여러 단계의 IfElseBranch 중첩 | 3갈래 이상은 중첩 IfElseBranch 대신 SwitchBranch 사용 |

### 기타 흔한 오류

**1. condition_list가 빈 배열**
```json
// ❌ 잘못됨
{ "condition_list": [] }

// ✅ 올바름
{ "condition_list": null }
// 또는 해당 필드를 생략
```

**2. filter_info와 ref_info를 동시에 제공**
```json
// ❌ 잘못됨
{ "filter_info": {...}, "ref_info": {...} }

// ✅ 올바름(둘 중 하나)
{ "filter_info": {...}, "ref_info": null }
{ "filter_info": null, "ref_info": {...} }
```

**3. fieldId 대신 필드 이름 사용**
```json
// ❌ 잘못됨
{ "value": "$.step_1.고객 이름" }

// ✅ 올바름
{ "value": "$.step_1.fldXXXXXXXX" }
```

---

## 참고

- [lark-base-workflow-schema.md](lark-base-workflow-schema.md) — 필드 정의 참고
- [lark-base-workflow-create.md](lark-base-workflow-create.md) — 생성 명령
- [lark-base-workflow-update.md](lark-base-workflow-update.md) — 업데이트 명령

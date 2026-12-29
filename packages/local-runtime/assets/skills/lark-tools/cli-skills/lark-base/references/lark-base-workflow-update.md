# base +workflow-update

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

Base의 기존 워크플로 정의(`title` 및/또는 `steps`)를 전체 교체한다. PUT 의미를 사용하므로 전달한 내용이 원래 정의를 완전히 덮어쓴다.

## ⚠️ 실행 전 필독

워크플로를 업데이트하기 전에 다음 순서대로 완료하세요:

1. **이 문서를 먼저 읽고** `--json` 파라미터 형식과 PUT 전체 덮어쓰기 의미를 파악한다
2. **[workflow-guide.md](lark-base-workflow-guide.md)를 읽고** Loop, IfElseBranch, SwitchBranch 등의 **전체 예시**를 확인한다(생성 시나리오와 동일한 단계 구조를 사용)
3. **[workflow-schema.md](lark-base-workflow-schema.md)를 참고해** 구체적인 필드 정의를 조회한다
4. **필요에 따라 `+workflow-list`를 호출해** 워크플로 ID(`wkf`로 시작)를 가져온다
5. **기존 워크플로를 바탕으로 수정해야 하면**, 먼저 `+workflow-get`을 호출해 현재 정의를 내보낸 뒤 그것을 바탕으로 수정한다

## 권장 명령

```bash
lark-cli base +workflow-update \
  --base-token BascXxxxxx \
  --workflow-id wkfosaYTS1V6rhjF \
  --json '{"title":"새 제목","steps":[{"id":"trigger_1","type":"AddRecordTrigger","title":"새 주문 감시","next":"action_1","data":{"table_name":"주문 테이블","watched_field_name":"주문 번호"}},{"id":"action_1","type":"LarkMessageAction","title":"알림 전송","next":null,"data":{"receiver":[{"value_type":"user","value":{"id":"ou_xxxx"}}],"send_to_everyone":false,"title":[{"value_type":"text","value":"새 주문 알림"}],"content":[{"value_type":"text","value":"새 주문이 접수되었습니다"}],"btn_list":[]}}]}'
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base의 Base Token(`Basc`로 시작) |
| `--workflow-id <id>` | 예 | 워크플로 ID(`wkf`로 시작). `+workflow-list`에서 가져올 수 있다 |
| `--json <body>` | 예 | 워크플로 body JSON. `title` 및/또는 `steps`를 담는다|

## 링크에서 파라미터를 추출하는 방법

사용자는 보통 다음과 같은 URL을 제공한다:

```
https://example.feishu.cn/base/<base_token>?table=<table_or_workflow_id>
```

- `--base-token`: `/base/` 뒤의 문자열(`Basc`로 시작)
- `--workflow-id`: `?table=` 뒤의 값을 사용한다. `wkf`로 시작하면 workflow_id이다

> ⚠️ **ID 접두사 구분에 주의**: table_id는 `tbl`, workflow_id는 `wkf`로 시작한다.

## API 입력 파라미터 상세

**HTTP 메서드와 경로:**

```
PUT /open-apis/base/v3/bases/:base_token/workflows/:workflow_id
```

**Path 파라미터:**

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `base_token` | 예 | Base의 Base Token |
| `workflow_id` | 예 | 워크플로 고유 식별자(`wkf`로 시작) |

**Request Body（JSON）：**

| 필드 | 유형 | 필수 | 설명 |
|------|------|------|------|
| `title` | string | 아니요 | 워크플로 제목 |
| `steps` | WorkflowStep[] | 아니요 | 단계 목록(PUT 의미, 전체 교체) |
| `user_id_type` | string | 아니요 | 사용자 ID 유형: `open_id` / `union_id` / `user_id`, 기본값 `open_id` |

> **단계 데이터 구조는 매우 복잡하다. [lark-base-workflow-schema.md](lark-base-workflow-schema.md) 참고**

**Request Body 예시:**

```json
{
  "title": "새 주문 자동 알림(업데이트판)",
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
        "receiver": [{ "value_type": "user", "value": {"id": "ou_xxxx"} }],
        "send_to_everyone": false,
        "title": [{ "value_type": "text", "value": "새 주문 알림" }],
        "content": [
          { "value_type": "text", "value": "새 주문이 접수되었습니다. 고객: " },
          { "value_type": "ref", "value": "$.trigger_1.fldCustomerName" }
        ],
        "btn_list": []
      }
    }
  ]
}
```

> **주의**: Trigger와 Action 노드에는 `children` 필드를 설정하지 않는다. Branch(IfElseBranch, SwitchBranch 등)와 System(Loop 등) 노드만 분기나 반복 구조를 표현하기 위해 `children`이 필요하다.

## API 출력 파라미터 상세

**Response `data` 필드:**

| 필드 | 유형 | 설명 |
|------|------|------|
| `workflow_id` | string | 워크플로 고유 ID(`wkf`로 시작) |
| `title` | string | 업데이트된 워크플로 제목 |
| `status` | string | 현재 상태: `enabled` / `disabled` |
| `steps` | WorkflowStep[] | 전체 단계 목록(업데이트 후) |
| `creator_id` | string | 생성자 OpenID |
| `updater_id` | string | 마지막 수정자 OpenID |
| `create_time` | number | 생성 시간(Unix 초 단위 타임스탬프) |
| `update_time` | number | 업데이트 시간(Unix 초 단위 타임스탬프) |

## 반환값

```json
{
  "ok": true,
  "data": {
    "workflow_id": "wkfosaYTS1V6rhjF",
    "title": "새 주문 자동 알림(업데이트판)",
    "status": "disabled",
    "steps": [...],
    "creator_id": "ou_xxxx",
    "updater_id": "ou_yyyy",
    "create_time": 1704067200,
    "update_time": 1704153600
  }
}
```

## 워크플로

> [!CAUTION]
> 이는 **쓰기 작업**이다. 실행 전에 반드시 사용자에게 확인받아야 한다. PUT 의미이므로 기존 워크플로 정의를 **완전히 덮어쓴다**.

1. `--base-token`과 `--workflow-id`를 확인한다(먼저 `+workflow-list`로 ID를 조회하는 것을 권장)
2. `--json`의 전체 내용을 확인한다. PUT은 전체를 덮어쓰므로 `steps`를 빠뜨리면 모든 단계가 지워진다
3. 명령을 실행하고 반환된 `workflow_id`와 `update_time`을 보고한다

## 함정

- ⚠️ **PUT은 전체 덮어쓰기**: 전달한 것이 그대로 기록된다. `title`만 전달하고 `steps`를 전달하지 않으면 기존 steps가 지워진다. 제목만 바꾸려면 PATCH API를 사용한다(현재 대응하는 shortcut이 없으므로 API 문서를 참고해 직접 호출할 수 있다)
- ⚠️ **workflow_id 접두사**: `wkf`로 시작하며 URL의 `?table=wkf...`에서 추출한다. table_id(`tbl`로 시작)와 혼동하면 `[2200] Internal Error`가 난다
- ⚠️ **steps의 id 필드는 고유해야 함**: 각 단계의 `id`는 같은 워크플로 안에서 고유해야 한다. `next`와 `children.links[].to`가 참조하는 ID는 steps 배열에 있어야 한다
- ⚠️ **업데이트는 enabled 상태에 영향 없음**: `+workflow-update`는 워크플로의 `enabled/disabled` 상태를 바꾸지 않는다. `+workflow-enable` / `+workflow-disable`을 따로 호출해야 한다

## 참고

- [lark-base-workflow-schema.md](lark-base-workflow-schema.md) — Workflow 데이터 구조 참고
- [lark-base-workflow-guide.md](lark-base-workflow-guide.md) — **전체 예시, 구성 요령, 흔한 오류**
- [lark-base-workflow-create](lark-base-workflow-create.md) — 워크플로 생성
- [lark-base-workflow-enable](lark-base-workflow-enable.md) — 워크플로 활성화
- [lark-base-workflow-list](lark-base-workflow-list.md) — 전체 워크플로 나열
- [lark-base](../SKILL.md) — Base 전체 명령
- [lark-shared](../../lark-shared/SKILL.md) — 인증과 전역 파라미터

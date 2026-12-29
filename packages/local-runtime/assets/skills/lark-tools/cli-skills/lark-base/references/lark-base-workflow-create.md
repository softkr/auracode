# base +workflow-create

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

Base에 새 자동화 워크플로를 만든다. 생성 직후 상태는 `disabled`이며, 활성화하려면 `+workflow-enable`을 호출해야 한다.

## ⚠️ 실행 전 필독

워크플로를 만들기 전에 다음 순서대로 완료하세요:

1. **이 문서를 먼저 읽고** `--json` 파라미터 형식과 `client_token` 필수 요건을 파악한다
2. **[workflow-guide.md](lark-base-workflow-guide.md)를 읽고** Loop, IfElseBranch, SwitchBranch 등의 **전체 예시**를 확인한다
3. **[workflow-schema.md](lark-base-workflow-schema.md)를 참고해** 구체적인 필드 정의를 조회한다
4. **`+workflow-list`를 먼저 호출할 필요는 없다**. 생성 작업은 기존 워크플로 목록에 의존하지 않는다
5. **필요에 따라 `+table-list`와 `+field-list`를 호출해** 테이블 이름과 필드 이름을 가져온다(필요할 때만 호출)
6. **단일/다중 선택 필드가 있으면 `+field-get` 명령을 호출해** 옵션 상세를 가져올 수 있다
7. **명령을 호출할 때 body 데이터는 --json으로 직접 전달한다. 임시 파일을 만드는 것은 금지이다. 즉 --json @filename 사용 금지**

**흔한 오류**:
- ❌ `client_token` 누락 → 오류: `client token is empty`
- ❌ StepType 추측 → 오류: `unknown step type 'CreateTrigger'`(`AddRecordTrigger`여야 함)
- ❌ 필드 참조 경로 오류 → 오류: `prompt references an unknown reference`

> 💡 **팁**: 복잡한 시나리오(반복, 분기, 다단계 조합)의 전체 예시는 [workflow-guide.md](lark-base-workflow-guide.md)를 바로 읽는다. 이 문서에는 기본 사용법만 있다.

## 권장 명령

```bash
lark-cli base +workflow-create \
  --base-token BascXxxxxx \
  --json '{"client_token":"1704067200","title":"새 주문 자동 알림","steps":[{"id":"trigger_1","type":"AddRecordTrigger","title":"새 주문 감시","next":"action_1","data":{"table_name":"주문 테이블","watched_field_name":"주문 번호"}},{"id":"action_1","type":"LarkMessageAction","title":"알림 전송","next":null,"data":{"receiver":[{"value_type":"user","value":{"id":"ou_xxxx"}}],"send_to_everyone":false,"title":[{"value_type":"text","value":"새 주문 알림"}],"content":[{"value_type":"text","value":"새 주문이 접수되었습니다"}],"btn_list":[]}}]}'
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base의 Base Token(`Basc`로 시작) |
| `--json <body>` | 예 | 워크플로 body JSON. `title`과 `steps`를 담는다 |

## 링크에서 파라미터를 추출하는 방법

사용자는 보통 다음과 같은 URL을 제공한다:

```
https://example.feishu.cn/base/<base_token>
```

- `--base-token`: `/base/` 뒤의 문자열(`Basc`로 시작)

## API 입력 파라미터 상세

**HTTP 메서드와 경로:**

```
POST /open-apis/base/v3/bases/:base_token/workflows
```

**Path 파라미터:**

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `base_token` | 예 | Base의 Base Token |

**Request Body（JSON）：**

| 필드 | 유형 | 필수 | 설명 |
|------|------|------|------|
| `client_token` | string | **예** | 멱등 키. 생성할 때마다 고유한 임의 값(예: 타임스탬프 `"1704067200"`)을 전달해 중복 제출을 막는다. 없으면 오류가 난다 |
| `title` | string | 아니요 | 워크플로 제목 |
| `steps` | WorkflowStep[] | 아니요 | 단계 목록 |
| `user_id_type` | string | 아니요 | 사용자 ID 유형: `open_id` / `union_id` / `user_id`, 기본값 `open_id` |

> **단계 데이터 구조는 매우 복잡하다. [lark-base-workflow-schema.md](lark-base-workflow-schema.md) 참고**

**Request Body 예시:**
```json
{
  "client_token": "124131231421312312",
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

## API 출력 파라미터 상세

**Response `data` 필드:**

| 필드 | 유형 | 설명 |
|------|------|------|
| `workflow_id` | string | 새 워크플로의 고유 ID(`wkf`로 시작) |
| `title` | string | 워크플로 제목 |
| `status` | string | 워크플로 상태. 새로 만들면 항상 `disabled` |
| `steps` | WorkflowStep[] | 전체 단계 목록 |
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
    "title": "새 주문 자동 알림",
    "status": "disabled",
    "steps": [...],
    "creator_id": "ou_xxxx",
    "updater_id": "ou_xxxx",
    "create_time": 1704067200,
    "update_time": 1704067200
  }
}
```

## 워크플로

> [!CAUTION]
> 이는 **쓰기 작업**이다 — 실행 전에 반드시 사용자에게 확인해야 한다.

1. 사용자에게 `--base-token`과 워크플로 정의(`--json` 내용)를 확인받는다
2. 명령을 실행하고 반환된 `workflow_id`(`wkf`로 시작)를 보고한다
3. 사용자에게 안내한다: 새 워크플로의 초기 상태는 `disabled`이며, `+workflow-enable --workflow-id <반환된 workflow_id>`를 호출해야 동작한다

## 함정

> ⚠️ **【중요】client_token 필수 전달**: 없으면 `[code=800004006] client token is empty`가 반환된다. 이는 **권한 문제가 아니라** **JSON body의 필드 누락**이다. 요청마다 고유한 값을 전달하면 된다(예: `"$(date +%s)"` 또는 `"1743078000"`)

- ⚠️ **생성 직후 기본 비활성**: `status`는 항상 `disabled`로 반환되며, 워크플로가 동작하려면 `+workflow-enable`을 추가로 호출해야 한다. "생성 성공 즉시 활성화"라고 잘못 보고하지 않는다
- ⚠️ **steps의 id 필드는 고유해야 함**: 각 단계의 `id`는 호출자가 지정하며 워크플로 안에서 고유해야 한다. `next`와 `children.links[].to`가 참조하는 ID는 같은 steps 배열에 있어야 하며, 없으면 서버가 `[2200] Internal Error`를 반환한다
- ⚠️ **필드 유형 검증**: 필드 값을 설정할 때 `value_type`은 필드의 실제 유형과 일치해야 한다:
   - **select 유형 필드**(단일 선택/다중 선택/단계): 반드시 `option`을 사용하며 `text`는 사용할 수 없다
     ```json
     // ✅ 올바름
     { "field_name": "지역", "value": [{"value_type": "option", "value": {"name": "수도권"}}] }
     // ❌ 잘못됨 - valueType 'text' not allowed for fieldType '3' 오류가 난다
     { "field_name": "지역", "value": [{"value_type": "text", "value": "수도권"}] }
     ```
   - **SetRecordTrigger의 field_watch_info**도 같은 제한을 받는다. select 유형 필드의 value는 반드시 `option`을 사용한다
     자주 쓰는 action 출력: `FindRecordAction` → `$.step_id.recordNum`(레코드 수), `$.step_id.fieldRecords`(찾은 레코드 목록); `AddRecordAction` → `$.step_id.recordId`
- ⚠️ **권한 부족**: `permission denied`가 나면 먼저 현재 신원(bot 또는 user)에 해당 Base 편집 권한이 있는지 확인하고, scope가 활성화되었는지 점검한다. [lark-shared](../../lark-shared/SKILL.md)의 권한 부족 처리 절차 참고
- ⚠️ **user_id_type**: 사용자를 다루는 `value_type: "user"`의 value 필드에는 OpenID를 전달하며, 서버는 `user_id_type`(기본값 `open_id`)에 따라 해석한다. `user_id` 형식을 전달하려면 body에 `"user_id_type": "user_id"`를 명시해야 한다

## 참고

- [lark-base-workflow-schema.md](lark-base-workflow-schema.md) — 전체 Workflow 데이터 구조
- [lark-base-workflow-update](lark-base-workflow-update.md) — 워크플로 전체 업데이트
- [lark-base-workflow-enable](lark-base-workflow-enable.md) — 워크플로 활성화
- [lark-base-workflow-list](lark-base-workflow-list.md) — 전체 워크플로 나열
- [lark-base](../SKILL.md) — Base 전체 명령
- [lark-shared](../../lark-shared/SKILL.md) — 인증과 전역 파라미터

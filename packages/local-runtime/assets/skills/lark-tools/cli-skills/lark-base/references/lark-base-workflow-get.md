# base +workflow-get

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.
> 💡 **필요할 때 참고:** 반환되는 `steps` 노드 구조를 깊이 이해해야 하면 [workflow-schema.md](lark-base-workflow-schema.md)를 참고한다. 노드 수 같은 간단한 통계에는 schema를 읽을 필요가 없다.

workflow 하나의 전체 정의(제목, 상태, 모든 단계(steps)와 그 구성)를 가져온다.

## 권장 명령

```bash
# 기본 사용법
lark-cli base +workflow-get \
  --base-token BascXxxxxx \
  --workflow-id wkfxxxxxx

# 사용자 ID 유형 지정(creator_id / updater_id 필드의 형식)
lark-cli base +workflow-get \
  --base-token BascXxxxxx \
  --workflow-id wkfxxxxxx \
  --user-id-type open_id
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base의 Base Token. `Basc`로 시작 |
| `--workflow-id <id>` | 예 | Workflow ID. `wkf`로 시작 |
| `--user-id-type <type>` | 아니요 | `creator_id` / `updater_id` 필드로 반환되는 사용자 ID 형식을 제어한다. 열거값: `open_id`(기본값), `union_id`, `user_id` |

## 링크에서 파라미터를 추출하는 방법

사용자는 보통 다음과 같은 URL을 제공한다(Base의 자동화 관리 페이지에서 복사):

```
https://xxx.feishu.cn/base/<base_token>?table=<table_id>&view=<view_id>
```

- `--base-token`: `/base/` 뒤의 문자열(`Basc`로 시작)
- `--workflow-id`: `wkf`로 시작하며 `+workflow-list` 출력에서 가져올 수 있다. URL에는 보통 직접 노출되지 않는다

## API 입력 파라미터 상세

**HTTP 메서드와 경로:**

```
GET /open-apis/base/v3/bases/:base_token/workflows/:workflow_id
```

**Path 파라미터:**

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `base_token` | 예 | Base의 Base Token |
| `workflow_id` | 예 | Workflow ID(`wkf`로 시작) |

**Query 파라미터:**

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `user_id_type` | 아니요 | 사용자 ID 유형: `open_id` / `union_id` / `user_id` |

**Request Body:** 없음

## API 출력 파라미터 상세

**Response `data` 필드:**

| 필드 | 유형 | 설명 |
|------|------|------|
| `workflow_id` | string | Workflow 고유 식별자. `wkf`로 시작 |
| `title` | string | Workflow 제목 |
| `status` | string | 상태: `enabled`(활성화됨) / `disabled`(비활성화됨) |
| `creator_id` | string | 생성자 ID(형식은 `user_id_type`에 따름) |
| `updater_id` | string | 마지막 수정자 ID |
| `create_time` | string | 생성 시간(Unix 타임스탬프, 초) |
| `update_time` | string | 마지막 업데이트 시간(Unix 타임스탬프, 초) |
| `steps` | []step | 단계 목록. 아래 참고 |

**steps 요소 필드:**

| 필드 | 유형 | 설명 |
|------|------|------|
| `id` | string | 단계 고유 ID |
| `type` | string | 단계 유형. [workflow-schema.md](lark-base-workflow-schema.md) 참고 |
| `title` | string | 단계 제목 |
| `children` | object | 하위 관계 간선. `children.links[]`가 분기/반복/slot 연결을 담당한다. 구조는 schema 참고 |
| `children.links[].kind` | string | 관계 유형: `if_true` / `if_false` / `case` / `loop_start` / `slot` |
| `children.links[].to` | string | 대상 노드 ID |
| `children.links[].label` | string | 선택 라벨(예: `branch_1`, `tool`) |
| `children.links[].desc` | string | 선택 의미 설명 |
| `next` | string \| null | 선형 후속 노드 ID. `null`은 흐름의 끝 |
| `data` | object | 단계 상세 구성. 구조는 `type`에 따라 다르다. [workflow-schema.md](lark-base-workflow-schema.md) 참고 |
| `meta` | object | 확장 메타 정보. `APIHubAction` / `AIAgentLLMAction` / `AIAgentMCPAction` 등의 하위 노드에만 값이 있다 |

> 단계 유형(`type`)의 전체 열거값과 유형별 `data` 필드 구조는 [lark-base-workflow-schema.md](lark-base-workflow-schema.md) 참고.

## 반환값

명령이 성공하면 JSON을 출력한다:

```json
{
  "ok": true,
  "data": {
    "workflow_id": "wkfxxxxxx",
    "title": "새 주문 자동 알림",
    "status": "enabled",
    "creator_id": "ou_xxxx",
    "updater_id": "ou_xxxx",
    "create_time": "1704067200",
    "update_time": "1704153600",
    "steps": [
      {
        "id": "trigger_1",
        "type": "AddRecordTrigger",
        "title": "새 주문 감시",
        "next": "action_1",
        "data": { "table_name": "주문 테이블", "watched_field_name": "주문 번호" }
      },
      {
        "id": "action_1",
        "type": "LarkMessageAction",
        "title": "알림 전송",
        "next": null,
        "data": { "..." : "..." }
      }
    ]
  }
}
```

## 함정

- ⚠️ **workflow_id 출처**: `workflow_id`는 `wkf`로 시작하며 `+workflow-list` 명령 출력에서 가져온다. URL에서는 보통 얻을 수 없으며, `table_id`(`tbl`로 시작)를 `workflow_id`로 착각하지 않는다
- ⚠️ **steps가 비어 있을 수 있음**: 단계를 하나도 구성하지 않은 workflow는 `steps`가 빈 배열로 반환되며, API 이상이 아니다
- ⚠️ **문서에 `title` 필드 타입이 int로 표기됨**: 문서 오기이며 실제로는 string이다
- ⚠️ **API 경로 버전**: 이 API는 `base/v3`를 사용한다. 경로는 반드시 원본 문서에서 추출해야 하며 WebSearch로 보완하는 것은 금지이다. 그렇지 않으면 잘못된 경로를 얻어 `[2200] Internal Error`가 난다
- ⚠️ **읽기 전용 API, GET 요청 body는 nil**: `baseV3Call`의 body 파라미터에 `nil`을 전달하는 것이 맞다. PATCH/POST 쓰기 API와 다르다

## 참고

- [lark-base](../SKILL.md) — Base 전체 명령
- [lark-base-workflow-schema.md](lark-base-workflow-schema.md) — Workflow 단계 데이터 구조 전체 참고
- [lark-base-workflow-list.md](lark-base-workflow-list.md) — 모든 workflow 나열(workflow_id를 가져오는 데 사용 가능)
- [lark-base-workflow-create.md](lark-base-workflow-create.md) — workflow 생성
- [lark-base-workflow-update.md](lark-base-workflow-update.md) — workflow 업데이트

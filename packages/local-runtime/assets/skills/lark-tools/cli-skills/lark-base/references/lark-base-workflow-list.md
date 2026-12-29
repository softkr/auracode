# base +workflow-list

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

Base의 모든 자동화 워크플로를 나열하며, 자동 페이지네이션으로 전체 데이터를 가져온다.

## 권장 명령

```bash
# 전체 워크플로 나열
lark-cli base +workflow-list \
  --base-token BascXxxxxx

# 활성화된 워크플로만 보기
lark-cli base +workflow-list \
  --base-token BascXxxxxx \
  --status enabled

# 비활성화된 워크플로만 보기
lark-cli base +workflow-list \
  --base-token BascXxxxxx \
  --status disabled
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base의 Base Token(`Basc`로 시작) |
| `--status <value>` | 아니요 | 상태 필터: `enabled` 또는 `disabled`. 전달하지 않으면 전체 반환 |
| `--page-size <n>` | 아니요 | 페이지 크기. 기본값 100, 최대 100 |

## API 입력 파라미터 상세

**HTTP 메서드와 경로:**

```
POST /open-apis/base/v3/bases/:base_token/workflows/list
```

> ⚠️ **주의: 목록 API는 POST를 사용한다**. GET이 아니다.

**Path 파라미터:**

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `base_token` | 예 | Base의 Base Token |

**Request Body（JSON）：**

| 필드 | 유형 | 필수 | 설명 |
|------|------|------|------|
| `page_size` | int | 아니요 | 페이지 크기. 기본값 20, 최대 100 |
| `page_token` | string | 아니요 | 페이지 마커. 첫 요청에는 비우고, 다음 페이지를 가져올 때 이전 페이지가 반환한 `page_token`을 전달 |
| `status` | string | 아니요 | 상태 필터: `enabled` / `disabled` |

## API 출력 파라미터 상세

**Response `data` 필드:**

| 필드 | 유형 | 설명 |
|------|------|------|
| `has_more` | boolean | 데이터가 더 있는지 여부 |
| `page_token` | string | 다음 페이지 token(`has_more`가 true일 때 반환) |
| `total` | int | 조건에 맞는 워크플로 총수 |
| `items` | []object | 워크플로 목록 |
| `items[].workflow_id` | string | 워크플로 고유 식별자(`wkf`로 시작) |
| `items[].title` | string | 워크플로 제목 |
| `items[].status` | string | 현재 상태: `enabled` / `disabled` |
| `items[].trigger_type` | string | 트리거 유형. 예: `AddRecordTrigger` |
| `items[].creator_id` | string | 생성자의 open_id |
| `items[].updater_id` | string | 마지막 수정자의 open_id |
| `items[].create_time` | int | 생성 시간. Unix 초 단위 타임스탬프 |
| `items[].update_time` | int | 마지막 업데이트 시간. Unix 초 단위 타임스탬프 |

## 반환값

명령이 성공하면 JSON을 출력한다(모든 페이지 병합됨):

```json
{
  "ok": true,
  "data": {
    "items": [
      {
        "workflow_id": "wkfxxxxxx",
        "title": "자동 알림 전송",
        "status": "enabled",
        "trigger_type": "AddRecordTrigger",
        "creator_id": "ou_xxxxx",
        "updater_id": "ou_yyyyy",
        "create_time": 1704067200,
        "update_time": 1704153600
      }
    ],
    "total": 1
  }
}
```

## ⚡ 성능 팁
### 시나리오별 적용 여부
**✅ 먼저 list가 필요한 시나리오**:
- 일괄 작업: 여러 워크플로 활성화/비활성화(먼저 list 후 일괄 enable/disable)
- 조회 통계: 예약 트리거 워크플로 수 집계(먼저 list 후 필터링)
- 수정 작업: 지정한 이름의 워크플로 수정(먼저 list 후 목록에서 해당 이름의 workflow_id를 찾아 get/update)
  **❌ 먼저 list가 필요 없는 시나리오**:
- **워크플로 생성**: `+workflow-create`를 바로 호출하며 먼저 list할 필요 없음
- 지정한 워크플로 상세 보기: workflow_id를 알고 있으면 바로 `+workflow-get`
### 캐시 전략
같은 세션에서 여러 워크플로를 처리할 때는 `+workflow-list`를 한 번만 호출해 전체 결과를 가져온 뒤 필요한 워크플로를 골라내어 중복 조회를 피한다.

## 함정

- ⚠️ **목록은 GET이 아니라 POST**: `/workflows/list`는 POST API이며 `page_token`은 Query 파라미터가 아니라 Request Body에 넣는다. 흔히 헷갈리는 부분이다
- ⚠️ **workflow_id 접두사 `wkf`**: 반환된 `workflow_id`는 `wkf`로 시작하며, `+workflow-enable` / `+workflow-disable`에 그대로 전달하면 된다. table_id(`tbl`로 시작)와 혼동하지 않는다
- ⚠️ **scope 확인 필요**: 내부 문서에 권한 이름이 없다. 코드는 `base:workflow:read`를 사용하므로 `[230013] permission denied`가 나면 실제 scope를 확인해야 한다

## 참고

- [lark-base](../SKILL.md) — Base 전체 명령
- [lark-base-workflow-enable-disable](lark-base-workflow-enable-disable.md) — 워크플로 활성화/비활성화
- [lark-shared](../../lark-shared/SKILL.md) — 인증과 전역 파라미터

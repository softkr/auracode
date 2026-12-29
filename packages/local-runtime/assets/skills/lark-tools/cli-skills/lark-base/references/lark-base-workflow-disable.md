# base +workflow-disable

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

Base의 자동화 워크플로 하나를 비활성화한다.

## 권장 명령

```bash
lark-cli base +workflow-disable \
  --base-token BascXxxxxx \
  --workflow-id wkfxxxxxx
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base의 Base Token(`Basc`로 시작) |
| `--workflow-id <id>` | 예 | 워크플로 ID(`wkf`로 시작) |

## 링크에서 파라미터를 추출하는 방법

사용자는 보통 다음과 같은 URL을 제공한다:

```
https://example.feishu.cn/base/<base_token>?table=<table_or_workflow_id>
```

- `--base-token`: `/base/` 뒤의 문자열(`Basc`로 시작)
- `--workflow-id`: `?table=` 뒤의 값을 사용한다. `wkf`로 시작하면 workflow_id이다

> ⚠️ **ID 접두사 구분에 주의**: table_id는 `tbl`, workflow_id는 `wkf`로 시작하며 둘 다 URL의 `?table=` 파라미터에 나타나므로 접두사로 판단해야 한다.

## API 입력 파라미터 상세

**HTTP 메서드와 경로:**

```
PATCH /open-apis/base/v3/bases/:base_token/workflows/:workflow_id/disable
```

**Path 파라미터:**

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `base_token` | 예 | Base의 Base Token |
| `workflow_id` | 예 | 워크플로 고유 식별자 |

**Request Body:** 없음

## API 출력 파라미터 상세

**Response `data` 필드:**

| 필드 | 유형 | 설명 |
|------|------|------|
| `workflow_id` | string | 워크플로 고유 식별자 |
| `status` | string | 작업 후 최신 상태. 항상 `disabled` |

## 반환값

```json
{
  "ok": true,
  "data": {
    "workflow_id": "wkfxxxxxx",
    "status": "disabled"
  }
}
```

## 워크플로

> [!CAUTION]
> 이는 **쓰기 작업**이다 — 실행 전에 반드시 사용자에게 확인해야 한다.

1. 사용자에게 `--base-token`과 `--workflow-id`를 확인받는다
2. 명령 실행
3. 반환된 `status` 필드를 보고하고 값이 `disabled`인지 확인한다

## 함정

- ⚠️ **workflow_id 출처**: workflow_id는 `wkf`로 시작하며 URL의 `?table=wkf...` 파라미터에서 추출한다. 테이블의 table_id(`tbl`로 시작)가 아니며, 혼동하면 `[2200] Internal Error`가 난다
- ⚠️ **API 경로 끝의 동사**: `/disable`은 경로의 마지막 구간이며 body 필드가 아니다. 이 접미사를 빠뜨리면 잘못된 API가 호출된다
- ⚠️ **PATCH body는 nil 불가**: API에 요청 본문은 없지만 빈 객체 `{}`를 전달해야 한다. 그렇지 않으면 서버가 `server time out error`를 반환할 수 있다
- ⚠️ **scope 확인 필요**: 내부 문서에 권한 이름이 없다. 코드는 `base:workflow:update`를 사용하므로 `[230013] permission denied`가 나면 실제 scope를 확인해야 한다

## 참고

- [lark-base](../SKILL.md) — Base 전체 명령
- [lark-base-workflow-enable](lark-base-workflow-enable.md) — 워크플로 활성화
- [lark-base-workflow-list](lark-base-workflow-list.md) — 전체 워크플로 나열
- [lark-shared](../../lark-shared/SKILL.md) — 인증과 전역 파라미터

# base +role-get

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.
>
> **전제 조건:** base에 고급 권한이 켜져 있어야 한다. 이 API를 호출했을 때 고급 권한이 켜져 있지 않다는 응답이 오면 [`lark-base-advperm-enable.md`](lark-base-advperm-enable.md)에서 고급 권한 활성화 규칙을 확인한다.

지정한 역할의 전체 구성 상세(AdvPermBaseRole)를 가져온다. 테이블 권한, 필드 권한, 레코드 필터 등 모든 구성을 포함한다.

## 권장 명령

```bash
lark-cli base +role-get \
  --base-token VwGhb**************fMnod \
  --role-id rolxxxxxx4
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base Token, 27자 영숫자 문자열 |
| `--role-id <id>` | 예 | 역할 ID. 형식은 `rol` + 영문·숫자 8자리 |
| `--format <fmt>` | 아니요 | 출력 형식: json / pretty / table / csv / ndjson |

## API 입력 파라미터 상세

**HTTP 메서드와 경로:**

```
GET /open-apis/base/v3/bases/:base_token/roles/:role_id
```

**Path 파라미터:**

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `base_token` | 예 | Base의 고유 식별자 |
| `role_id` | 예 | 역할 ID |

Query 파라미터와 Request Body는 없다.

## API 출력 파라미터 상세

**Response `data` 필드(JSON 문자열, 두 번 파싱해야 함):**

완전한 AdvPermBaseRole 객체(구조는 [role-config.md](role-config.md) 참고):

| 필드 | 유형 | 설명 |
|------|------|------|
| `role_id` | string | 역할 ID |
| `role_name` | string | 역할 이름 |
| `role_type` | string | 역할 유형 |
| `base_rule_map` | map\<string, bool\> | Base 수준 권한(copy/download) |
| `table_rule_map` | map\<string, TableRule\> | 테이블 권한 구성 |
| `dashboard_rule_map` | map\<string, DashboardRule\> | 대시보드 권한 구성 |
| `docx_rule_map` | map\<string, DocxRule\> | 문서 권한 구성 |

## 반환값

명령이 성공하면 전체 역할 구성 JSON을 출력한다:

```json
{
  "ok": true,
  "data": {
    "role_id": "rolxxxxxx4",
    "role_name": "재무 심사자",
    "role_type": "custom_role",
    "base_rule_map": {"copy": false, "download": false},
    "table_rule_map": {
      "주문 테이블": {"perm": "edit", "record_rule": {...}, "field_rule": {...}},
      "사용자 테이블": {"perm": "read_only"}
    }
  }
}
```

## 함정

- ⚠️ **+role-list와(과)의 차이**: `+role-list`은(는) 요약(role_id/name/type)만 반환하고, `+role-get`은(는) 전체 권한 구성을 반환한다
- ⚠️ **data는 JSON 문자열**: 응답 `data`는 string 타입이므로 두 번 파싱해야 한다
- ⚠️ **역할이 없을 때**: data는 빈 문자열이며 오류가 나지 않는다

## 참고

- [lark-base](../SKILL.md) — Base 전체 명령
- [lark-shared](../../lark-shared/SKILL.md) — 인증과 전역 파라미터

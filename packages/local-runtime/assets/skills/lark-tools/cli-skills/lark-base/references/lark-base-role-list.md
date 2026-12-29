# base +role-list

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.
>
> **전제 조건:** base에 고급 권한이 켜져 있어야 한다. 이 API를 호출했을 때 고급 권한이 켜져 있지 않다는 응답이 오면 [`lark-base-advperm-enable.md`](lark-base-advperm-enable.md)에서 고급 권한 활성화 규칙을 확인한다..

지정한 Base의 모든 역할(시스템 역할과 커스텀 역할 포함) 요약 목록을 가져오며 role_id / role_name / role_type을 반환한다.

## 권장 명령

```bash
lark-cli base +role-list --base-token VwGhb**************fMnod
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base Token, 27자 영숫자 문자열 |
| `--format <fmt>` | 아니요 | 출력 형식: json / pretty / table / csv / ndjson |

## API 입력 파라미터 상세

**HTTP 메서드와 경로:**

```
GET /open-apis/base/v3/bases/:base_token/roles
```

**Path 파라미터:**

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `base_token` | 예 | Base의 고유 식별자 |

Query 파라미터와 Request Body는 없다.

## API 출력 파라미터 상세

**Response `data` 필드(JSON 문자열, 두 번 파싱해야 함):**

| 필드 | 유형 | 설명 |
|------|------|------|
| `base_roles` | []string | AIBaseRoleRef의 JSON 문자열 배열 |
| `total` | int32 | 역할 총수 |

**AIBaseRoleRef 구조:**

| 필드 | 유형 | 설명 |
|------|------|------|
| `role_id` | string | 역할 ID. 예: `rolxxxxxx1` |
| `role_name` | string | 역할 이름 |
| `role_type` | string | 역할 유형: `editor` / `reader` / `custom_role` |

## 반환값

명령이 성공하면 JSON을 출력한다:

```json
{
  "ok": true,
  "data": {
    "base_roles": [
      "{\"role_id\":\"rolxxxxxx1\",\"role_name\":\"기술 관리자\",\"role_type\":\"custom_role\"}",
      "{\"role_id\":\"rolxxxxxx2\",\"role_name\":\"编辑者\",\"role_type\":\"editor\"}"
    ],
    "total": 4
  }
}
```

## 함정

- ⚠️ **data는 JSON 문자열**: 응답 `data`는 string 타입이며, 내부 `base_roles` 배열의 각 요소도 JSON 문자열이므로 여러 단계로 파싱해야 한다
- ⚠️ **요약 정보 반환**: 이 API는 role_id / role_name / role_type만 반환하며 전체 권한 구성은 포함하지 않는다. 전체 구성은 `+role-get`(으)로 가져온다
- ⚠️ **시스템 역할 포함**: 반환 결과에 editor / reader 두 시스템 역할이 포함된다

## 참고

- [lark-base](../SKILL.md) — Base 전체 명령
- [lark-shared](../../lark-shared/SKILL.md) — 인증과 전역 파라미터

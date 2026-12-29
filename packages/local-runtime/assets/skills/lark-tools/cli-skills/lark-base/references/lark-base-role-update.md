# base +role-update

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.
>
> **전제 조건:** base에 고급 권한이 켜져 있어야 한다. 이 API를 호출했을 때 고급 권한이 켜져 있지 않다는 응답이 오면 [`lark-base-advperm-enable.md`](lark-base-advperm-enable.md)에서 고급 권한 활성화 규칙을 확인한다.

지정한 역할의 권한 구성을 업데이트한다.

## 권장 명령

```bash
# 역할 이름만 수정
lark-cli base +role-update \
  --base-token VwGhb**************fMnod \
  --role-id rolxxxxxx4 \
  --json '{"role_name":"수석 심사자","role_type":"custom_role"}'

# 특정 테이블의 권한 수정(다른 테이블에는 영향 없음)
lark-cli base +role-update \
  --base-token VwGhb**************fMnod \
  --role-id rolxxxxxx4 \
  --json '{"role_name":"재무 심사자","role_type":"custom_role","table_rule_map":{"주문 테이블":{"perm":"read_only"}}}'
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base Token, 27자 영숫자 문자열 |
| `--role-id <id>` | 예 | 역할 ID. 형식은 `rol` + 영문·숫자 8자리 |
| `--json <body>` | 예 | 증분 AdvPermBaseRoleConfig JSON. 변경할 필드만 담는다 |

## API 입력 파라미터 상세

**HTTP 메서드와 경로:**

```
PUT /open-apis/base/v3/bases/:base_token/roles/:role_id
```

**Path 파라미터:**

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `base_token` | 예 | Base의 고유 식별자 |
| `role_id` | 예 | 역할 ID |

**Request Body(JSON — 증분 AdvPermBaseRoleConfig):**

> 전체 권한 구성 구조는 [role-config.md](role-config.md) 참고. **업데이트할 때는 원래 구성을 바탕으로 수정하고, 전달하는 role 구성 정보는 가능한 한 완전해야 한다**.

## API 출력 파라미터 상세

**Response：**

| 필드 | 유형 | 설명 |
|------|------|------|
| `code` | int32 | 오류 코드, 0은 성공 |
| `message` | string | 오류 메시지 |
| `data` | string | 업데이트에 성공하면 비어 있음 |

## 반환값

명령이 성공하면 JSON을 출력한다:

```json
{
  "ok": true,
  "data": {
    "success": true
  }
}
```

## 워크플로

> [!CAUTION]
> 이는 **고위험 쓰기 작업**이다. 실행 전에 반드시 사용자에게 확인받아야 하며 `--yes` 플래그가 필요하다.

1. 먼저 `+role-get`(으)로 현재 구성을 가져와 변경 범위를 확인하는 것을 권장한다
2. 사용자에게 `--base-token`, `--role-id`, 변경 JSON을 확인받는다. 바뀌는 부분은 강조해서 알려도 된다
3. 명령 실행
4. `code: 0` 반환을 확인한다

## 함정

- ⚠️ **Delta Merge 의미**: 변경할 필드만 전달하면 되며 전달하지 않은 것은 그대로 유지된다. 예를 들어 `table_rule_map`에서 특정 테이블의 perm만 전달하면 다른 테이블에는 영향이 없다
- ⚠️ **role_name과 role_type 필수**: 수정하지 않더라도 현재 값을 반드시 전달해야 한다
- ⚠️ **body는 nil 불가**: PUT 요청에는 반드시 body를 전달해야 하며, 없으면 서버가 오류를 반환한다

## 참고

- [lark-base](../SKILL.md) — Base 전체 명령
- [lark-shared](../../lark-shared/SKILL.md) — 인증과 전역 파라미터

# base +role-delete

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.
>
> **전제 조건:** base에 고급 권한이 켜져 있어야 한다. 이 API를 호출했을 때 고급 권한이 켜져 있지 않다는 응답이 오면 [`lark-base-advperm-enable.md`](lark-base-advperm-enable.md)에서 고급 권한 활성화 규칙을 확인한다.

지정한 커스텀 역할을 삭제한다. 시스템 역할(editor / reader)은 삭제할 수 없다.

## 권장 명령

```bash
lark-cli base +role-delete \
  --base-token VwGhb**************fMnod \
  --role-id rolxxxxxx4
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base Token, 27자 영숫자 문자열 |
| `--role-id <id>` | 예 | 역할 ID. 형식은 `rol` + 영문·숫자 8자리 |

## API 입력 파라미터 상세

**HTTP 메서드와 경로:**

```
DELETE /open-apis/base/v3/bases/:base_token/roles/:role_id
```

**Path 파라미터:**

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `base_token` | 예 | Base의 고유 식별자 |
| `role_id` | 예 | 역할 ID |

Query 파라미터와 Request Body는 없다.

## API 출력 파라미터 상세

**Response：**

| 필드 | 유형 | 설명 |
|------|------|------|
| `code` | int32 | 오류 코드, 0은 성공 |
| `message` | string | 오류 메시지 |
| `data` | string | 삭제에 성공하면 비어 있음 |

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
> 이는 **되돌릴 수 없는 고위험 작업**이다. 삭제 후에는 복구할 수 없으므로 실행 전에 반드시 사용자에게 재확인받는다.

1. 먼저 `+role-list`(으)로 역할이 있는지 확인하는 것을 권장한다
2. 사용자에게 `--base-token`과(와) `--role-id`을(를) 확인받는다
3. 명령 실행
4. `code: 0` 반환을 확인한다

## 함정

- ⚠️ **커스텀 역할만 삭제 가능**: 시스템 역할(editor / reader)은 삭제할 수 없으며 비즈니스 오류가 난다
- ⚠️ **되돌릴 수 없는 작업**: 삭제하면 역할과 연결된 멤버 구성을 복구할 수 없다
- ⚠️ **role_id 출처**: `+role-list`(으)로 가져올 수 있으며 형식은 `rol` + 영문·숫자 8자리이다

## 참고

- [lark-base](../SKILL.md) — Base 전체 명령
- [lark-shared](../../lark-shared/SKILL.md) — 인증과 전역 파라미터

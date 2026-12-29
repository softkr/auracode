# base +role-create

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.
> 
> **전제 조건:** base에 고급 권한이 켜져 있어야 한다. 이 API를 호출했을 때 고급 권한이 켜져 있지 않다는 응답이 오면 [`lark-base-advperm-enable.md`](lark-base-advperm-enable.md)에서 고급 권한 활성화 규칙을 확인한다.

지정한 Base에 커스텀 역할을 만든다. 역할 구성으로 완전한 AdvPermBaseRoleConfig를 전달해야 한다.

## 권장 명령

```bash
# 간단한 역할 만들기(이름과 유형만 설정)
lark-cli base +role-create \
  --base-token VwGhb**************fMnod \
  --json '{"role_name":"재무 심사자","role_type":"custom_role"}'

# 역할을 만들고 테이블 권한, 필드 권한, 레코드 필터 구성
lark-cli base +role-create \
  --base-token VwGhb**************fMnod \
  --json '{"role_name":"재무 심사자","role_type":"custom_role","base_rule_map":{"copy":false,"download":false},"table_rule_map":{"주문 테이블":{"perm":"edit","record_rule":{"record_operations":["add"],"edit_filter_rule_group":{"conjunction":"and","filter_rules":[{"conjunction":"and","filters":[{"field_name":"부서","operator":"is","filter_values":["재무팀"]}]}]},"other_record_all_read":true},"field_rule":{"field_perm_mode":"specify","field_perms":{"금액":"edit","비고":"read","비밀번호":"no_perm"}}},"사용자 테이블":{"perm":"read_only"}},"dashboard_rule_map":{"영업 현황판":{"perm":"read_only"}}}'
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base Token, 27자 영숫자 문자열 |
| `--json <body>` | 예 | AdvPermBaseRoleConfig JSON. 역할 이름, 유형, 권한 구성을 담는다 |

## API 입력 파라미터 상세

**HTTP 메서드와 경로:**

```
POST /open-apis/base/v3/bases/:base_token/roles
```

**Path 파라미터:**

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `base_token` | 예 | Base의 고유 식별자, 27자 영숫자 문자열 |

**Request Body（JSON — AdvPermBaseRoleConfig）：**

> 전체 권한 구성 구조는 [role-config.md](role-config.md) 참고

## API 출력 파라미터 상세

**Response：**

| 필드 | 유형 | 설명 |
|------|------|------|
| `code` | int32 | 오류 코드, 0은 성공 |
| `message` | string | 오류 메시지 |
| `data` | string | 생성에 성공하면 비어 있음 |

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


1. 사용자에게 `--base-token`과(와) 역할 구성 JSON을 확인받는다
2. 명령 실행
3. `code: 0`이 반환되면 생성에 성공한 것이다

## 함정

- ⚠️ **role_type은 반드시 custom_role**: 생성 API는 `custom_role`만 지원한다. 다른 값을 전달하면 비즈니스 오류가 난다
- ⚠️ **API 경로 버전**: 이 인터페이스는 `base/v3`를 사용한다. 경로는 반드시 원본 문서에서 추출하고 WebSearch로 채우지 마세요
- ⚠️ **data 필드는 JSON 문자열**: 응답의 `data`는 string 유형(object 아님)이므로 이중 파싱이 필요하다
- ⚠️ **Filter 필드**: `field_name`, `operator`, `filter_values`는 클라이언트가 전달하고, `field_type`, `field_ui_type`, `reference_type`은 서버의 filterFiller가 자동으로 채운다
- ⚠️ **전제 조건**: Base에 고급 권한이 켜져 있어야 하며, 작업 사용자는 Base 관리자여야 한다

## 참고

- [lark-base](../SKILL.md) — Base 전체 명령
- [lark-shared](../../lark-shared/SKILL.md) — 인증과 전역 파라미터

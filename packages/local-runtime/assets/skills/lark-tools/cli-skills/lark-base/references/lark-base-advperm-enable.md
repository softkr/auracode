# base +advperm-enable

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

지정한 Base의 고급 권한을 활성화한다. 활성화하면 사용자 지정 역할 등 고급 권한 기능을 사용할 수 있다.

## 권장 명령

```bash
# 고급 권한 활성화
lark-cli base +advperm-enable \
  --base-token VwGh**************Mnod
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base Token, 27자 영숫자 문자열 |

## API 입력 파라미터 상세

**HTTP 메서드와 경로:**

```
PUT /open-apis/base/v3/bases/:base_token/advperm/enable?enable=true
```

**Path 파라미터:**

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `base_token` | 예 | Base의 고유 식별자, 27자 영숫자 문자열 |

**Query 파라미터:**

| 파라미터 | 필수 | 유형 | 설명 |
|------|------|------|------|
| `enable` | 예 | bool | `true`로 고정. 고급 권한 활성화를 의미 |

## API 출력 파라미터 상세

**Response：**

| 필드 | 유형 | 설명 |
|------|------|------|
| `code` | int32 | 오류 코드, 0은 성공 |
| `message` | string | 오류 메시지 |
| `data` | string | 성공 시 비어 있음 |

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

1. 사용자에게 `--base-token` 확인
2. 명령 실행
3. `code: 0`이 반환되면 활성화 성공으로 확인

## 함정

- ⚠️ **작업 사용자는 반드시 Base 관리자여야 함**: 관리자가 아니면 권한 오류가 반환된다
- ⚠️ **API 경로 버전**: 이 인터페이스는 `base/v3`를 사용한다. 경로는 반드시 원본 문서에서 추출하고 WebSearch로 채우지 마세요
- ⚠️ **data 필드는 JSON 문자열**: 응답의 `data`는 string 유형(object 아님)이므로 이중 파싱이 필요하다
- ⚠️ **활성화해야 역할을 관리할 수 있음**: `+role-create / +role-update / +role-delete` 등 역할 작업은 먼저 고급 권한을 활성화해야 한다

## 참고

- [lark-base](../SKILL.md) — Base 전체 명령
- [lark-shared](../../lark-shared/SKILL.md) — 인증과 전역 파라미터

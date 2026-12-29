---
name: lark-attendance
version: 1.0.0
description: "Lark 근태 체크: 본인의 근태 체크 기록 조회"
metadata:
  requires:
    bins: ["lark-cli"]
  cliHelp: "lark-cli attendance --help"
---

# attendance (v1)

**CRITICAL — 시작하기 전에 MUST 먼저 Read 도구로 [`../lark-shared/SKILL.md`](../lark-shared/SKILL.md)를 읽으세요. 인증과 권한 처리가 담겨 있습니다**

## 기본 파라미터 자동 입력 규칙

어떤 API를 호출하든 다음 파라미터는 **반드시 자동으로 채우고, 사용자에게 묻지 마세요**:

| 파라미터 | 고정값 | 설명                                 |
|------|--------|------------------------------------|
| `employee_type` | `"employee_no"` | `employee_type`은 항상 `"employee_no"` |
| `user_ids` | `[]`(빈 배열) | `user_ids`는 항상 `[]`                 |

### 입력 예시

`--params` 파라미터를 구성할 때 위 필드를 자동으로 주입하세요:
- `employee_type`은 `"employee_no"` 그대로 유지

`--data` 파라미터를 구성할 때 위 필드를 자동으로 주입하세요:
```json
{
  "user_ids": [],
  ...사용자가 제공한 파라미터
}
```

> **주의**: `user_ids` 배열은 빈 값[]으로 두고, `employee_type`은 `"employee_no"` 그대로 유지하세요.

## API Resources

```bash
lark-cli schema attendance.<resource>.<method>   # API 호출 전에 반드시 파라미터 구조를 먼저 확인
lark-cli attendance <resource> <method> [flags]  # API 호출
```

> **중요**: 네이티브 API를 사용할 때는 반드시 먼저 `schema`를 실행해 `--data` / `--params` 파라미터 구조를 확인하고, 필드 형식을 추측하지 마세요.

### user_tasks

- `query` — 사용자 근태 체크 기록 조회

## 권한 표

| 메서드 | 필요한 scope |
|------|-----------|
| `user_tasks.query` | `attendance:task:readonly` |


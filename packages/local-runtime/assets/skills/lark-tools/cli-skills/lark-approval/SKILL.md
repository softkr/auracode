---
name: lark-approval
version: 1.0.0
description: "Lark 결재 API: 결재 인스턴스, 결재 작업 관리."
metadata:
  requires:
    bins: ["lark-cli"]
  cliHelp: "lark-cli approval --help"
---

# approval (v4)

**CRITICAL — 시작하기 전에 MUST 먼저 Read 도구로 [`../lark-shared/SKILL.md`](../lark-shared/SKILL.md)를 읽으세요. 인증과 권한 처리가 담겨 있습니다**

## API Resources

```bash
lark-cli schema approval.<resource>.<method>   # API 호출 전에 반드시 파라미터 구조를 먼저 확인
lark-cli approval <resource> <method> [flags] # API 호출
```

> **중요**: 네이티브 API를 사용할 때는 반드시 먼저 `schema`를 실행해 `--data` / `--params` 파라미터 구조를 확인하고, 필드 형식을 추측하지 마세요.

### instances

  - `get` — 결재 인스턴스 한 건의 상세 조회
  - `cancel` — 결재 인스턴스 회수
  - `cc` — 결재 인스턴스 참조 발송

### tasks

  - `approve` — 결재 작업 승인
  - `reject` — 결재 작업 반려
  - `transfer` — 결재 작업 이관
  - `query` — 사용자의 작업 목록 조회

## 권한 표

| 메서드 | 필요한 scope |
|------|-----------|
| `instances.get` | `approval:instance:read` |
| `instances.cancel` | `approval:instance:write` |
| `instances.cc` | `approval:instance:write` |
| `tasks.approve` | `approval:task:write` |
| `tasks.reject` | `approval:task:write` |
| `tasks.transfer` | `approval:task:write` |
| `tasks.query` | `approval:task:read` |


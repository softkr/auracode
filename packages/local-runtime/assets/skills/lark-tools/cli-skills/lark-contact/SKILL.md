---
name: lark-contact
version: 1.0.0
description: "Lark 연락처: 조직 구조, 구성원 정보 조회와 직원 검색. 현재 사용자 또는 지정 사용자의 상세 정보 조회, 키워드로 직원 검색(이름/이메일/휴대폰 번호). 사용자가 개인 정보 확인, 동료의 open_id나 연락처 찾기, 이름으로 직원 검색, 부서 구조 조회를 해야 할 때 사용한다."
metadata:
  requires:
    bins: ["lark-cli"]
  cliHelp: "lark-cli contact --help"
---

# contact (v1)

**CRITICAL — 시작하기 전에 MUST 먼저 Read 도구로 [`../lark-shared/SKILL.md`](../lark-shared/SKILL.md)를 읽으세요. 인증과 권한 처리가 담겨 있습니다**

## Shortcuts(우선 사용 권장)

Shortcut은 자주 쓰는 작업을 상위 수준으로 감싼 것이다(`lark-cli contact +<verb> [flags]`). Shortcut이 있는 작업은 Shortcut을 우선 사용한다.

| Shortcut | 설명 |
|----------|------|
| [`+search-user`](references/lark-contact-search-user.md) | Search users (results sorted by relevance) |
| [`+get-user`](references/lark-contact-get-user.md) | Get user info (omit user_id for self; provide user_id for specific user) |


---
name: lark-wiki
version: 1.0.0
description: "Lark 위키: 지식 공간, 공간 멤버, 문서 노드를 관리합니다. 지식 공간 생성과 조회, 공간 멤버 확인과 관리, 노드 계층 구조 관리, 위키 안의 문서와 바로 가기 정리를 지원합니다. 사용자가 위키에서 문서를 찾거나 만들 때, 지식 공간 구조를 둘러볼 때, 공간 멤버를 확인하거나 관리할 때, 노드를 이동하거나 복사할 때 사용하세요."
metadata:
  requires:
    bins: ["lark-cli"]
  cliHelp: "lark-cli wiki --help"
---

# wiki (v2)

**CRITICAL — 시작하기 전에 MUST 먼저 Read 도구로 [`../lark-shared/SKILL.md`](../lark-shared/SKILL.md)를 읽으세요. 인증과 권한 처리가 담겨 있습니다**

> **멤버 관리의 강제 제한:**
> - 대상이 "부서"라면 먼저 신원을 판단한 뒤 계속할지 결정하세요.
> - `--as bot`은 `tenant_access_token`에 해당합니다. 공식 제한: 이 신원에서는 부서 ID(`opendepartmentid`)로 지식 공간 멤버를 추가할 수 없습니다.
> - "부서 + --as bot"인 경우 `lark-cli wiki members create`를 먼저 호출해 시행착오하는 것은 금지입니다. 이 경로는 불가능하다고 바로 설명하세요.
> - 사용자가 "bot 신원으로 실행"을 명확히 요구했고 대상이 부서라면, bot 경로로는 완료할 수 없다고 반드시 알리고 멈추세요. 몰래 `--as user`로 바꾸지 마세요.

## 빠른 판단

- 사용자가 준 것이 위키 URL(`.../wiki/<token>`)이고 이후 멤버 조회/추가/삭제가 필요하면: 먼저 `lark-cli wiki spaces get_node --params '{"token":"<wiki_token>"}'`로 `space_id`를 가져오고, 이후 멤버 API에는 일관되게 `space_id`를 사용하세요.
- 사용자가 위키에 새 노드를 만들려 하면 `lark-cli wiki +node-create`를 우선 사용하세요.
- 사용자가 "위키에 멤버/관리자 추가"라고 하면: 먼저 대상을 "사용자 / 그룹 / 부서" 중 하나로 파악한 뒤 `member_type`을 정하세요. `wiki members create`를 먼저 호출하고 오류로 유형을 역추론하지 마세요.
- 사용자가 "부서 + bot"이라고 하면: 이는 알려진 미지원 경로입니다. `wiki members create --as bot`을 계속 시도하지 말고, `--as user`로 바꿔야 한다고 바로 안내하거나 현재 요구는 완료할 수 없다고 명확히 알리세요.
- 사용자가 "사용자 / 그룹 + 멤버 추가"라고 하면: 먼저 해당 ID를 확인한 뒤 `wiki members create`를 실행하세요.

## 멤버 추가 절차

- `lark-cli wiki members create`를 호출하기 전에, 자연어의 "사람 / 그룹 / 부서"를 올바른 `member_id`로 먼저 해석하세요. 형식을 추측하지 마세요.
- 사용자 대상은 기본적으로 `member_type=openid`를 우선합니다: `lark-cli contact +search-user --query "<이름/이메일/휴대폰 번호>" --format json`으로 `open_id`를 가져오세요.
- 그룹 대상은 `member_type=openchat`을 사용합니다: `lark-cli im +chat-search --query "<그룹 이름 키워드>" --format json`으로 `chat_id`를 가져오세요.
- `userid` / `unionid`는 하위 단계가 명확히 요구할 때만 사용합니다. 먼저 `open_id`를 얻은 뒤 `lark-cli api GET /open-apis/contact/v3/users/<open_id> --params '{"user_id_type":"open_id"}' --format json`을 호출해 `user_id` / `union_id`를 읽으세요.
- 부서 대상은 `member_type=opendepartmentid`를 사용합니다: 현재 CLI에는 shortcut이 없으므로 `lark-cli api POST /open-apis/contact/v3/departments/search --as user --params '{"department_id_type":"open_department_id"}' --data '{"query":"<부서명>"}'`를 호출해 `open_department_id`를 가져오세요.
- 대상 유형과 신원이 모두 가능하다고 확인된 뒤에만 `lark-cli wiki members create`를 호출하세요. 부서 대상이라면 반드시 `--as user`여야 합니다.

## Shortcuts(우선 사용 권장)

Shortcut은 자주 쓰는 작업을 고수준으로 감싼 것입니다(`lark-cli wiki +<verb> [flags]`). Shortcut이 있는 작업은 우선 사용하세요.

| Shortcut | 설명 |
|----------|------|
| [`+move`](references/lark-wiki-move.md) | Move a wiki node, or move a Drive document into Wiki |
| [`+node-create`](references/lark-wiki-node-create.md) | Create a wiki node with automatic space resolution |

## 대상 의미 제약

- `내 문서 라이브러리` / `My Document Library` / `내 위키` / `개인 위키` / `my_library`는 모두 Drive 루트 디렉터리가 아니라 **Wiki personal library**로 간주해야 합니다
- 이런 대상을 처리할 때는 먼저 `my_library`에 해당하는 실제 `space_id`를 확인한 뒤 `wiki +move`, `wiki +node-create` 또는 기타 Wiki 쓰기 작업을 실행하세요
- 명시적인 `space_id`가 없다고 해서 `drive +move`로 후퇴하지 마세요
- 사용자가 Drive 폴더, 클라우드 공간 루트 디렉터리, `내 공간`이라고 명확히 말한 경우에만 Drive 영역 처리로 들어가세요

## API Resources

```bash
lark-cli schema wiki.<resource>.<method>   # API를 호출하기 전에 반드시 매개변수 구조를 확인
lark-cli wiki <resource> <method> [flags] # API 호출
```

> **중요**: 네이티브 API를 사용할 때는 반드시 먼저 `schema`를 실행해 `--data` / `--params` 파라미터 구조를 확인하고, 필드 형식을 추측하지 마세요.

### spaces

- `get` — 지식 공간 정보 가져오기
- `get_node` — 지식 공간 노드 정보 가져오기
- `list` — 지식 공간 목록 가져오기

### members

- `create` — 지식 공간 멤버 추가
- `delete` — 지식 공간 멤버 삭제
- `list` — 지식 공간 멤버 목록 가져오기

### nodes

- `copy` — 지식 공간 노드 사본 만들기
- `create` — 지식 공간 노드 만들기
- `list` — 지식 공간 하위 노드 목록 가져오기

## 권한 표

| 메서드 | 필요한 scope |
|------|-----------|
| `spaces.get` | `wiki:space:read` |
| `spaces.get_node` | `wiki:node:read` |
| `spaces.list` | `wiki:space:retrieve` |
| `members.create` | `wiki:member:create` |
| `members.delete` | `wiki:member:update` |
| `members.list` | `wiki:member:retrieve` |
| `nodes.copy` | `wiki:node:copy` |
| `nodes.create` | `wiki:node:create` |
| `nodes.list` | `wiki:node:retrieve` |

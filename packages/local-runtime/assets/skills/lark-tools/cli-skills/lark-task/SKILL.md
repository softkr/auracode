---
name: lark-task
version: 1.0.0
description: "Lark 작업: 작업과 작업 목록 관리. 할 일 작업 생성, 작업 상태 조회와 업데이트, 하위 작업 분리, 작업 목록 정리, 협업 멤버 배정. 사용자가 할 일 생성, 작업 목록 조회, 작업 진행 추적, 프로젝트 목록 관리, 다른 사람에게 작업 배정을 원할 때 사용한다."
metadata:
  requires:
    bins: ["lark-cli"]
  cliHelp: "lark-cli task --help"
---

# task (v2)

**CRITICAL — 시작하기 전에 MUST 먼저 Read 도구로 [`../lark-shared/SKILL.md`](../lark-shared/SKILL.md)를 읽으세요. 인증과 권한 처리가 담겨 있습니다**

> **작업 검색 요령**: 먼저 사용자가 **검색 skill 사용을 특별히 지정했는지**, 그리고 실제로 **조회 키워드**(예: 작업 이름, 키워드, 설명 일부)를 제공했는지 구분하세요. 사용자가 검색 skill 사용을 특별히 지정했거나 작업 조회 키워드를 분명히 준 경우, 대상이 **작업**이면 `+search`를 우선 사용하세요. 검색 skill을 지정하지 않았고 의도에 조회 키워드 없이 범위 조건(예: "올해 들어", "완료된", "내가 만든", "내가 팔로우하는")만 있으며 `+search`와 `+get-related-tasks` / `+get-my-tasks` 모두로 목적을 달성할 수 있다면, 검색형 기능보다 목록형 기능을 우선 사용해야 합니다. 이때 "나와 관련된 / 내가 팔로우하는 / 내가 만든" 등은 `+get-related-tasks`를, "내가 담당하는 / 나에게 배정된" 목록은 `+get-my-tasks`를 우선 고려하세요. 기간 표현(예: "올해 들어") 자체를 `query`로 오인해 검색하지 마세요.
> **작업 목록 검색 요령**: 작업 목록도 같은 판단 로직을 따릅니다. 먼저 사용자가 **검색 skill 사용을 특별히 지정했는지**, 그리고 실제로 **목록 조회 키워드**(예: 목록 이름, 키워드, 설명 일부)를 제공했는지 구분하세요. 검색 skill 사용을 특별히 지정했거나 목록 조회 키워드를 분명히 준 경우 `+tasklist-search`를 우선 사용하세요. 검색 skill을 지정하지 않았고 의도에 조회 키워드 없이 범위 조건(예: "내가 만든 작업 목록", "올해 들어 만든 목록")만 있으며 검색과 네이티브 목록 조회 모두로 목적을 달성할 수 있다면, 네이티브 `tasklists.list` API로 목록을 가져온 뒤(먼저 `schema task.tasklists.list`, 그다음 `lark-cli task tasklists list --as user ...`) `creator`, `created_at` 등의 필드로 로컬에서 필터링하고 페이지를 제어하는 방식을 우선하세요.
> **의도 구분 보충**: "Lark에서 올해 들어 내가 팔로우하는 작업 검색해 줘" 같은 표현은 글자로는 "검색"이 있지만, 실제 조회 키워드가 없고 본질적으로 "나와 관련 + 기간"을 한정하는 것이라면 `+get-related-tasks`를 우선하세요. "Lark에서 내가 만든 작업 목록 검색해 줘" 같은 표현도 목록 키워드가 없고 본질적으로 "목록 범위 + 생성자"를 한정하는 것이라면, 검색형 shortcut으로 바로 가지 말고 네이티브 `tasklists.list` 후 필터링을 우선하세요.
> **사용자 신원 식별**: 사용자 신원(user identity) 상황에서 사용자가 "나"를 언급하면(예: "나에게 배정", "내가 만든") 기본적으로 현재 로그인한 사용자의 `open_id`를 해당 파라미터 값으로 가져오세요.
> **용어 이해**: 사용자가 “todo”(할 일)를 언급하면 “task”(작업)를 뜻하는지 생각해 보고, 이 Skill이 제공하는 명령으로 먼저 처리해 보세요.
> **친절한 출력**: 작업(또는 목록) 실행 결과를 사용자에게 출력할 때는 사용자가 클릭해 바로 상세를 볼 수 있도록 명령 반환 결과의 `url` 필드(작업 링크)도 함께 추출해 출력하는 것을 권장합니다.

> **생성/업데이트 주의**:
> 1. `due`(마감 시각)를 설정한 경우에만 `repeat_rule`(반복 규칙)과 `reminder`(알림 시각)를 설정할 수 있습니다.
> 2. `start`(시작 시각)와 `due`(마감 시각)를 함께 설정하면 시작 시각은 마감 시각보다 이르거나 같아야 합니다.
> 3. tenant_access_token(앱 신원)을 사용할 때는 테넌트를 넘어 작업 멤버를 추가할 수 없습니다.

> **조회 주의**:
> 1. 작업 상세를 출력할 때 담당자, 생성자 등 사람 필드를 표시해야 하면 `id`(예: open_id)뿐 아니라 다른 방법(예: 연락처 skill 호출)으로 그 사람의 실제 이름을 가져와 함께 보여 주어 사용자가 쉽게 알아볼 수 있게 하세요.
> 2. 목록 상세를 출력할 때 owner, member, 역할 멤버 등 사람 필드를 표시해야 하면, 작업 멤버 표시와 마찬가지로 `id` 외에 해당 사람의 실제 이름도 가능한 한 해석해 보여 주세요.
> 3. 작업이나 목록 상세를 출력할 때 생성 시각, 마감 시각 등의 필드를 표시해야 하면 로컬 시간대로 렌더링하세요(형식: 2006-01-02 15:04:05).

> **Task GUID 정의**:
> Task OpenAPI에서 작업 업데이트/조작에 쓰는 `guid`는 작업의 전역 고유 식별자(GUID)이며, 클라이언트에 표시되는 작업 번호(예: `t104121` / `suite_entity_num`)가 아닙니다.
> Feishu의 작업 applink(예: `.../client/todo/task?guid=...`)는 URL query의 `guid` 파라미터를 task guid로 사용해야 합니다.

## Shortcuts

- [`+create`](./references/lark-task-create.md) — Create a task
- [`+update`](./references/lark-task-update.md) — Update a task
- [`+comment`](./references/lark-task-comment.md) — Add a comment to a task
- [`+complete`](./references/lark-task-complete.md) — Complete a task
- [`+reopen`](./references/lark-task-reopen.md) — Reopen a task
- [`+assign`](./references/lark-task-assign.md) — Assign or remove members from a task
- [`+followers`](./references/lark-task-followers.md) — Manage task followers
- [`+reminder`](./references/lark-task-reminder.md) — Manage task reminders
- [`+get-my-tasks`](./references/lark-task-get-my-tasks.md) — List tasks assigned to me
- [`+get-related-tasks`](./references/lark-task-get-related-tasks.md) — List tasks related to me
- [`+search`](./references/lark-task-search.md) — Search tasks
- [`+subscribe-event`](./references/lark-task-subscribe-event.md) — Subscribe to task events
- [`+set-ancestor`](./references/lark-task-set-ancestor.md) — Set or clear a task ancestor
- [`+tasklist-create`](./references/lark-task-tasklist-create.md) — Create a tasklist and batch add tasks
- [`+tasklist-search`](./references/lark-task-tasklist-search.md) — Search tasklists
- [`+tasklist-task-add`](./references/lark-task-tasklist-task-add.md) — Add existing tasks to a tasklist
- [`+tasklist-members`](./references/lark-task-tasklist-members.md) — Manage tasklist members

## API Resources

```bash
lark-cli schema task.<resource>.<method>   # API를 호출하기 전에 반드시 파라미터 구조부터 확인
lark-cli task <resource> <method> [flags] # API 호출
```

> **중요**: 네이티브 API를 사용할 때는 반드시 먼저 `schema`를 실행해 `--data` / `--params` 파라미터 구조를 확인하고, 필드 형식을 추측하지 마세요.

### tasks

  - `create` — 작업 생성
  - `delete` — 작업 삭제
  - `get` — 작업 상세 조회
  - `list` — 작업 목록 조회
  - `patch` — 작업 업데이트

### tasklists

  - `add_members` — 작업 목록 멤버 추가
  - `create` — 작업 목록 생성
  - `delete` — 작업 목록 삭제
  - `get` — 작업 목록 상세 조회
  - `list` — 작업 목록들 조회
  - `patch` — 작업 목록 업데이트
  - `remove_members` — 작업 목록 멤버 제거
  - `tasks` — 작업 목록의 작업 조회

### subtasks

  - `create` — 하위 작업 생성
  - `list` — 작업의 하위 작업 목록 조회

### members

  - `add` — 작업 멤버 추가
  - `remove` — 작업 멤버 제거

### sections

  - `create` — 사용자 지정 섹션 생성
  - `delete` — 사용자 지정 섹션 삭제
  - `get` — 사용자 지정 섹션 상세 조회
  - `list` — 사용자 지정 섹션 목록 조회
  - `patch` — 사용자 지정 섹션 업데이트
  - `tasks` — 사용자 지정 섹션의 작업 목록 조회

### custom_fields

  - `create` — 사용자 지정 필드 생성
  - `get` — 사용자 지정 필드 상세 조회
  - `patch` — 사용자 지정 필드 업데이트
  - `list` — 사용자 지정 필드 목록 조회
  - `add` — 사용자 지정 필드를 리소스에 추가
  - `remove` — 사용자 지정 필드를 리소스에서 제거

### custom_field_options

  - `create` — 사용자 지정 필드 옵션 생성
  - `patch` — 사용자 지정 필드 옵션 업데이트

## 권한 표

| 메서드 | 필요한 scope |
|------|-----------|
| `tasks.create` | `task:task:write` |
| `tasks.delete` | `task:task:write` |
| `tasks.get` | `task:task:read` |
| `tasks.list` | `task:task:read` |
| `tasks.patch` | `task:task:write` |
| `tasklists.add_members` | `task:tasklist:write` |
| `tasklists.create` | `task:tasklist:write` |
| `tasklists.delete` | `task:tasklist:write` |
| `tasklists.get` | `task:tasklist:read` |
| `tasklists.list` | `task:tasklist:read` |
| `tasklists.patch` | `task:tasklist:write` |
| `tasklists.remove_members` | `task:tasklist:write` |
| `tasklists.tasks` | `task:tasklist:read` |
| `subtasks.create` | `task:task:write` |
| `subtasks.list` | `task:task:read` |
| `members.add` | `task:task:write` |
| `members.remove` | `task:task:write` |
| `sections.create` | `task:section:write` |
| `sections.delete` | `task:section:write` |
| `sections.get` | `task:section:read` |
| `sections.list` | `task:section:read` |
| `sections.patch` | `task:section:write` |
| `sections.tasks` | `task:section:read` |
| `custom_fields.create` | `task:custom_field:write` |
| `custom_fields.get` | `task:custom_field:read` |
| `custom_fields.patch` | `task:custom_field:write` |
| `custom_fields.list` | `task:custom_field:read` |
| `custom_fields.add` | `task:custom_field:write` |
| `custom_fields.remove` | `task:custom_field:write` |
| `custom_field_options.create` | `task:custom_field:write` |
| `custom_field_options.patch` | `task:custom_field:write` |

---
name: lark-task
version: 1.0.0
description: "Lark Task: manage tasks and tasklists. Create to-do tasks, view and update task status, split into subtasks, organize tasklists, assign collaborating members. Use when the user wants to create to-dos, view task lists, track task progress, manage project lists, or assign tasks to others."
metadata:
  requires:
    bins: ["lark-cli"]
  cliHelp: "lark-cli task --help"
---

# task (v2)

**CRITICAL — before you start, you MUST first use the Read tool to read [`../lark-shared/SKILL.md`](../lark-shared/SKILL.md). It covers authentication and permission handling**

> **Task search tips**: first distinguish whether the user **specifically asked to use the search skill**, and whether they actually provided **query keywords** (e.g. task name, keyword, partial description). If the user specifically asked to use the search skill, or clearly gave task query keywords, then when the target is a **task**, prefer `+search`. If the user did not specify the search skill, the intent has no query keywords and only scope conditions (e.g. "since the start of this year", "completed", "created by me", "that I follow"), and both `+search` and `+get-related-tasks` / `+get-my-tasks` can achieve the goal, you should prefer the list-type capability over the search-type capability. In that case, for "related to me / that I follow / created by me" and the like, consider `+get-related-tasks` first; for lists of "tasks I am responsible for / assigned to me", consider `+get-my-tasks` first. Do not mistake a time-range expression itself (e.g. "since the start of this year") for a `query` and run a search with it.
> **Tasklist search tips**: tasklists follow the same decision logic. First distinguish whether the user **specifically asked to use the search skill**, and whether they actually provided **tasklist query keywords** (e.g. list name, keyword, partial description). If the user specifically asked to use the search skill, or clearly gave tasklist query keywords, prefer `+tasklist-search`. If the user did not specify the search skill, the intent has no query keywords and only scope conditions (e.g. "tasklists created by me", "lists created since the start of this year"), and both search and native list retrieval can achieve the goal, prefer retrieving the lists with the native `tasklists.list` API (first `schema task.tasklists.list`, then `lark-cli task tasklists list --as user ...`), then filtering locally by fields such as `creator`, `created_at` and controlling pagination.
> **Additional intent distinction**: an expression such as "search Lark for the tasks I have followed since the start of this year" literally says "search", but if there are no real query keywords and it essentially limits "related to me + time range", prefer `+get-related-tasks`. Likewise, for an expression such as "search Lark for the tasklists I created", if there are no list keywords and it essentially limits "list scope + creator", prefer the native `tasklists.list` followed by filtering, rather than going straight to a search-type shortcut.
> **User identity recognition**: in user identity scenarios, when the user mentions "me" (e.g. "assign to me", "created by me"), by default get the `open_id` of the currently logged-in user as the value of the corresponding parameter.
> **Terminology**: when the user mentions “todo” (a to-do), consider whether they mean “task”, and try handling it first with the commands this Skill provides.
> **Friendly output**: when outputting the result of a task (or tasklist) operation to the user, it is recommended to also extract and output the `url` field (task link) from the command result, so that the user can click it and see the details directly.

> **Create/update notes**:
> 1. `repeat_rule` (repeat rule) and `reminder` (reminder time) can be set only when `due` (deadline) is set.
> 2. When both `start` (start time) and `due` (deadline) are set, the start time must be earlier than or equal to the deadline.
> 3. When using tenant_access_token (app identity), task members cannot be added across tenants.

> **Query notes**:
> 1. When outputting task details, if person fields such as assignee and creator need to be shown, do not show only the `id` (e.g. open_id); you must also obtain the real name of the person by another method (e.g. calling the contacts skill) and show it, so the user can easily recognize them.
> 2. When outputting tasklist details, if person fields such as owner, member, and role members need to be shown, then, just as when displaying task members, besides the `id`, resolve and show the real names of those people as far as possible.
> 3. When outputting task or tasklist details, if fields such as creation time and deadline need to be shown, render them in the local time zone (format: 2006-01-02 15:04:05).

> **Task GUID definition**:
> The `guid` used to update/operate on a task in the Task OpenAPI is the globally unique identifier (GUID) of the task, not the task number shown in the client (e.g. `t104121` / `suite_entity_num`).
> For a Feishu task applink (e.g. `.../client/todo/task?guid=...`), you must use the `guid` parameter in the URL query as the task guid.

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
lark-cli schema task.<resource>.<method>   # Always check the parameter structure before calling the API
lark-cli task <resource> <method> [flags] # Call the API
```

> **Important**: when using the native API, you must first run `schema` to check the `--data` / `--params` parameter structure. Do not guess field formats.

### tasks

  - `create` — Create a task
  - `delete` — Delete a task
  - `get` — Get task details
  - `list` — List tasks
  - `patch` — Update a task

### tasklists

  - `add_members` — Add tasklist members
  - `create` — Create a tasklist
  - `delete` — Delete a tasklist
  - `get` — Get tasklist details
  - `list` — List tasklists
  - `patch` — Update a tasklist
  - `remove_members` — Remove tasklist members
  - `tasks` — Get the tasks in a tasklist

### subtasks

  - `create` — Create a subtask
  - `list` — List the subtasks of a task

### members

  - `add` — Add task members
  - `remove` — Remove task members

### sections

  - `create` — Create a custom section
  - `delete` — Delete a custom section
  - `get` — Get custom section details
  - `list` — List custom sections
  - `patch` — Update a custom section
  - `tasks` — List the tasks in a custom section

### custom_fields

  - `create` — Create a custom field
  - `get` — Get custom field details
  - `patch` — Update a custom field
  - `list` — List custom fields
  - `add` — Add a custom field to a resource
  - `remove` — Remove a custom field from a resource

### custom_field_options

  - `create` — Create a custom field option
  - `patch` — Update a custom field option

## Permission table

| Method | Required scope |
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

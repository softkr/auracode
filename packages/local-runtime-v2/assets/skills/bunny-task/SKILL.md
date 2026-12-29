---
name: bunny-task
description: >-
  The coordinator's own task spaces and task model: list, read, create and update
  a space, read and write its context.md brief, and list or set the model tasks
  run on. Use when work has to be grouped under a matter, when its brief or goal
  changed, or when tasks are stuck on a model that is out of capacity.
descriptions:
  ko: 코디네이터 자신의 업무와 작업 모델을 다룹니다. 업무 목록 조회, 보기, 생성, 수정, 업무 브리프 context.md 읽기와 쓰기, 작업 모델 목록 조회와 설정을 할 수 있습니다.
---

# Task spaces and the task model

## A matter and a task are not the same thing

- A **matter (task space, 업무 in the Korean interface)** is a body of work that
  outlives any single task: it has a name, a goal, the projects it touches and a `context.md` brief. Work is
  grouped under one so its progress survives the tasks that moved it.
- A **task (assignment, 작업 in the Korean interface)** is one dispatched session, created with
  `assignment_create` and closed with `assignment_summary`. Every task belongs
  to a space; a space holds many tasks over time.

So `bunny_task_space_*` manages the spaces, and the `assignment_*` tools manage
the tasks inside them. Creating a space never dispatches anything.

## The tools

All eight are top-level calls and are always loaded — no Skill has to be read
first, and they are never called through `mcp_invoke` or from inside
`run_code`.

| Tool | What it does |
| --- | --- |
| `bunny_task_space_list` | List the spaces, with their status and open task counts. |
| `bunny_task_space_get` | Read one space: its name, goal, projects and state. |
| `bunny_task_space_create` | Create a space from a name, a goal and the projects it covers. |
| `bunny_task_space_update` | Change a space's name, goal or projects — these three only. |
| `bunny_task_space_context_read` | Read the space's `context.md` brief and its current revision. |
| `bunny_task_space_context_write` | Write the brief: a whole new `<summary>`, or only the sections given. |
| `bunny_task_model_list` | List the task models a task can run on. |
| `bunny_task_model_set` | Set the task model, from the name the user chose. |

## Writing the brief

`bunny_task_space_context_write` needs the `revision` from the most recent
`bunny_task_space_context_read`. A stale one is refused with
`SPACE_CONTEXT_CONFLICT`, which also returns what the brief looks like now: merge
the user's edits into what you were writing and send it again with the current
revision. Do that from what the refusal returned, without re-reading — unless it
says the returned content was cut off at the limit, in which case read the whole
brief with `bunny_task_space_context_read` first. The goal itself is not part of
the brief — change it with `bunny_task_space_update`.

Writing the brief with `end_turn: true` ends the turn once the write lands, so
nothing that must still happen may be scheduled after it.

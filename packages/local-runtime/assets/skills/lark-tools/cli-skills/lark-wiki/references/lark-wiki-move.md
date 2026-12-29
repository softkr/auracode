# wiki +move

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

Lark 위키에서 기존 Wiki 노드를 이동하거나 Drive 문서를 Wiki로 옮긴다. 이 shortcut은 두 가지 흐름을 하나로 감싼다:

- `node` 모드: 기존 Wiki 노드를 이동하며, 같은 공간 안에서도 공간 간에도 이동 가능
- `docs_to_wiki` 모드: Drive 문서를 대상 지식 공간으로 옮긴다. 필요하면 이동 신청을 제출할 수 있고, 비동기 작업인 경우 자동으로 제한 폴링한다

`docs_to_wiki`가 `task_id`를 반환하면 shortcut은 먼저 잠시 폴링한다. 폴링 시간 안에 완료되지 않으면 `next_command`를 반환해 호출자가 `lark-cli drive +task_result --scenario wiki_move --task-id <TASK_ID>`를 이어서 실행하게 한다.

## `drive +move`와의 차이

- `wiki +move`의 대상은 **지식 공간 또는 Wiki 부모 노드**이며 `--target-space-id` / `--target-parent-token`을 사용
- `drive +move`의 대상은 **Drive 폴더**이며 `--folder-token`을 사용
- 원본 객체가 이미 Wiki 노드라면 `drive +move`가 아니라 반드시 `wiki +move`를 사용
- 원본 객체가 아직 Drive 문서여도 사용자가 "위키로 옮기기", "어떤 Wiki 페이지 아래에 붙이기"를 원하면 `wiki +move`를 사용
- 사용자가 단지 클라우드 공간 폴더를 정리해 파일/폴더를 다른 Drive 폴더로 옮기려는 것이라면 `drive +move`를 사용

## 구어체 대상 식별

- 사용자가 "어떤 위키로 이동해 줘", "어떤 페이지 아래에 붙여 줘", "Wiki로 옮겨 줘"라고 하면 **Wiki 대상**으로 처리해 `wiki +move`를 우선 사용
- 사용자가 "어떤 폴더로 이동해 줘", "클라우드 공간 루트 디렉터리로 이동해 줘"라고 하면 **Drive 폴더 대상**으로 처리해 `drive +move`를 우선 사용
- 사용자가 "내 문서 라이브러리로 이동해 줘", "내 위키로 이동해 줘", "개인 위키에 넣어 줘"라고 하면 바로 `drive +move`로 후퇴하지 말고 먼저 **Wiki 개인 위키 대상**으로 이해해야 함
- "내 문서 라이브러리" 같은 표현은 먼저 `my_library`로 사용자의 개인 위키를 조회한 뒤 실제 `space_id`를 얻는 것으로 이해하면 됨
- 권장 방법은 먼저 `lark-cli wiki spaces get --params '{"space_id":"my_library"}'`를 실행해 실제 위키 `space_id`를 가져온 다음, 그 `space_id`를 `wiki +move`에 사용하는 것
- 현재 `wiki +move` 문서의 주요 예시는 명시적인 `--target-space-id` / `--target-parent-token` 위주다. 호출자에게 자연어 대상만 있다면, 대상이 아직 불명확하다는 이유로 `drive +move`로 바꾸지 않는다

## 명령

```bash
# 기존 wiki 노드를 다른 부모 노드 아래로 이동
lark-cli wiki +move \
  --node-token <NODE_TOKEN> \
  --target-parent-token <TARGET_PARENT_TOKEN>

# 기존 wiki 노드를 다른 지식 공간 루트 디렉터리로 이동
lark-cli wiki +move \
  --node-token <NODE_TOKEN> \
  --target-space-id <TARGET_SPACE_ID>

# Drive 문서를 지식 공간 루트 디렉터리로 옮기기
lark-cli wiki +move \
  --obj-type docx \
  --obj-token <DOC_TOKEN> \
  --target-space-id <TARGET_SPACE_ID>

# Drive 문서를 부모 노드 아래로 옮기기; 지금 직접 이동할 권한이 없으면 신청 제출
lark-cli wiki +move \
  --obj-type sheet \
  --obj-token <SHEET_TOKEN> \
  --target-space-id <TARGET_SPACE_ID> \
  --target-parent-token <TARGET_PARENT_TOKEN> \
  --apply

# 내부 호출 체인 미리 보기
lark-cli wiki +move \
  --obj-type docx \
  --obj-token <DOC_TOKEN> \
  --target-space-id <TARGET_SPACE_ID> \
  --dry-run
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--node-token` | 조건부 필수 | 이동할 Wiki 노드 token. 전달하면 명령이 `node` 모드로 동작 |
| `--source-space-id` | 아니요 | 원본 지식 공간 ID, `node` 모드에서만 사용 가능. 전달하지 않으면 `--node-token`으로 자동 해석 |
| `--target-space-id` | 조건부 필수 | 대상 지식 공간 ID. `docs_to_wiki` 모드에서는 필수. `node` 모드에서 전달하지 않으면 `--target-parent-token`을 반드시 전달 |
| `--target-parent-token` | 아니요 | 대상 부모 노드 token. `docs_to_wiki`에서 전달하지 않으면 대상 지식 공간 루트 디렉터리로 옮김 |
| `--obj-type` | 조건부 필수 | Drive 문서 유형, `docs_to_wiki` 모드에서만 사용 가능. 선택 가능한 값: `doc`, `sheet`, `bitable`, `mindnote`, `docx`, `file`, `slides` |
| `--obj-token` | 조건부 필수 | Drive 문서 token, `docs_to_wiki` 모드에서만 사용 가능 |
| `--apply` | 아니요 | `docs_to_wiki` 모드에서만 사용 가능. 현재 호출자가 문서를 직접 이동할 수 없을 때 move request를 제출 |

## 모드 선택과 검증 규칙

- **`node` 모드**: `--node-token`을 전달하면 "기존 Wiki 노드 이동"으로 실행
- **`docs_to_wiki` 모드**: `--node-token`을 전달하지 않으면 "Drive 문서를 Wiki로 옮기기"로 실행
- `node` 모드에서는 `--node-token`을 `--obj-type`, `--obj-token`, `--apply`와 함께 사용할 수 없음
- `node` 모드에서는 `--target-parent-token`과 `--target-space-id`를 둘 다 비울 수 없음
- `docs_to_wiki` 모드에서는 `--obj-type`, `--obj-token`, `--target-space-id`를 모두 제공해야 함
- `docs_to_wiki` 모드에서 `--source-space-id`는 허용되지 않으며 `node` 모드에서만 사용 가능

## 공간 해석과 일관성 검증

### `node` 모드

- **원본 공간 해석**: `--source-space-id`를 전달하지 않으면 shortcut이 먼저 `GET /open-apis/wiki/v2/spaces/get_node`로 `--node-token`을 조회한 뒤 `space_id`를 읽음
- **대상 부모 노드 해석**: `--target-parent-token`을 전달하면 shortcut이 먼저 해당 부모 노드가 속한 `space_id`를 해석
- **일관성 검증**: `--target-space-id`와 `--target-parent-token`을 함께 전달하면 shortcut이 둘이 같은 지식 공간에 속하는지 검증. 일치하지 않으면 바로 검증 오류 반환
- **공간 루트 디렉터리로 이동**: `--target-space-id`만 전달하면 해당 지식 공간 루트 디렉터리로 이동한다는 뜻

### `docs_to_wiki` 모드

- `--target-space-id`는 항상 필수
- `--target-parent-token`은 선택. 전달하지 않으면 대상 지식 공간 루트 디렉터리로 이동
- 요청 본문은 `obj_type`, `obj_token`, `parent_wiki_token`, `apply`로 자동 매핑

## 동작 설명

- **`node` 모드는 동기 작업**: 요청이 성공하면 이동한 노드 정보를 바로 반환
- **`docs_to_wiki`는 동기일 수도 비동기일 수도 있음**:
  - API가 `wiki_token`을 바로 반환하면 shortcut은 즉시 `ready=true`를 반환
  - API가 `applied=true`를 반환하면 shortcut은 `ready=false`, `failed=false`, `applied=true`, `status_msg="move request submitted for approval"`을 반환
  - API가 `task_id`를 반환하면 shortcut은 먼저 제한 폴링에 들어감
- **제한 폴링 시간**: 최대 `30`회, 매회 `2`초 간격으로 고정
- **폴링 시간 초과는 실패가 아님**: 폴링 시간이 끝나도 작업이 처리 중이면 `task_id`, `status`, `status_msg`, `ready=false`, `timed_out=true`, `next_command`를 반환
- **이어서 조회**: `next_command`를 확인하면 `lark-cli drive +task_result --scenario wiki_move --task-id <TASK_ID>`로 바꿔 계속 조회
- **작업 실패는 바로 오류**: 폴링 중 작업이 실패 상태가 되면 shortcut은 바로 오류를 반환하며 `ready=false` 결과를 출력하지 않음
- **폴링 요청이 모두 실패해도 바로 오류**: 작업은 생성됐지만 이후 상태 조회가 매번 실패하면, shortcut은 hint가 담긴 오류를 반환하고 이어서 조회할 명령을 제시

## 반환 결과

### `node` 모드의 일반적인 반환

```json
{
  "mode": "node",
  "source_space_id": "space_src",
  "target_space_id": "space_dst",
  "space_id": "space_dst",
  "node_token": "wikcnode_xxx",
  "obj_token": "doccn_xxx",
  "obj_type": "docx",
  "parent_node_token": "wikcparent_xxx",
  "node_type": "origin",
  "origin_node_token": "",
  "title": "프로젝트 계획",
  "has_child": false
}
```

### `docs_to_wiki` 비동기 시간 초과 반환

```json
{
  "mode": "docs_to_wiki",
  "obj_type": "docx",
  "obj_token": "doccn_xxx",
  "target_space_id": "space_xxx",
  "target_parent_token": "wikcparent_xxx",
  "task_id": "7500000000000000001",
  "ready": false,
  "failed": false,
  "status": 1,
  "status_msg": "processing",
  "timed_out": true,
  "next_command": "lark-cli drive +task_result --scenario wiki_move --task-id 7500000000000000001"
}
```

**출력 필드 설명:**

- `mode`: 현재 실행 모드, 값은 `node` 또는 `docs_to_wiki`
- `ready`: 작업이 완료되어 결과를 바로 계속 사용할 수 있는지 여부
- `failed`: 작업이 실패했는지 여부
- `task_id`: 비동기 작업 ID, 비동기인 경우에만 반환
- `status` / `status_msg`: 비동기 작업의 주 상태 코드와 읽을 수 있는 상태
- `wiki_token`: docs-to-wiki 성공 후 반환되는 Wiki 노드 token. `node_token`에도 동일하게 복제됨
- `space_id`, `node_token`, `obj_token`, `obj_type`, `parent_node_token`, `title` 등: 노드 정보를 성공적으로 가져오면 반환되며, 후속 호출에 편리

## dry-run 구성

- `node` 모드에서 dry-run은 원본 노드 / 대상 부모 노드 해석 필요 여부에 따라 1~3단계의 호출 체인을 표시
- `docs_to_wiki` 모드에서 dry-run은 두 단계를 표시:
  1. `POST /open-apis/wiki/v2/spaces/{target_space_id}/nodes/move_docs_to_wiki`
  2. `GET /open-apis/wiki/v2/tasks/{task_id}?task_type=move`

## 권한 설명

CLI는 실행 전에 로컬 scope 사전 검사를 한다. 현재 shortcut이 선언한 권한은 `wiki:node:move`, `wiki:node:read`, `wiki:space:read`다(각각 move 쓰기, 노드 해석 읽기, 비동기 작업 폴링 읽기를 담당). 로컬 token에 scopes가 기록되어 있고 권한이 하나라도 없으면, 명령은 `lark-cli auth login --scope ...`를 다시 실행하라고 바로 안내한다.

비동기 작업이 시간 초과된 뒤의 `lark-cli drive +task_result --scenario wiki_move --task-id <TASK_ID>`에는 `wiki:space:read` 권한만 필요하다.

> [!CAUTION]
> `wiki +move`는 **쓰기 작업**이다. 실행 전에 사용자 의도와 대상 노드 / 대상 지식 공간이 명확한지 반드시 확인한다.

## 참고

- [lark-wiki](../SKILL.md) -- 위키 전체 명령
- [lark-shared](../../lark-shared/SKILL.md) -- 인증과 전역 파라미터
- [drive +task_result](../../lark-drive/references/lark-drive-task-result.md) -- docs-to-wiki 비동기 작업의 이어 조회 명령

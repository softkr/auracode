
# drive +task_result

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

비동기 작업 결과를 조회한다. 이 shortcut은 가져오기, 내보내기, 폴더 이동/삭제, Wiki 노드 / 문서의 Wiki 이전 등 여러 비동기 작업의 결과 조회를 모아 하나의 인터페이스로 호출하기 쉽게 한 것이다.

> [!IMPORTANT]
> `import` 상황에서 `--as bot`을 쓰고 이번 조회가 **이미 최종 온라인 문서 대상을 받았으면**(`ready=true`이고 최종 `token` / `url`을 반환), CLI는 **현재 CLI 사용자에게 해당 리소스의 `full_access`(관리 가능 권한)를 다시 자동 부여하려고 시도한다**.
>
> 이때 결과에 `permission_grant` 필드가 추가로 반환되어 승인 결과를 명확히 알려 준다:
> - `status = granted`: 현재 CLI 사용자가 해당 가져오기 결과의 관리 가능 권한을 받았다
> - `status = skipped`: 로컬에 사용할 수 있는 현재 사용자 `open_id`가 없거나 최종 결과에 승인할 온라인 문서 대상이 없어 자동 승인하지 않는다. 사용자에게 먼저 `lark-cli auth login`을 완료하게 한 뒤, AI / agent가 앱 신원(bot)으로 현재 사용자에게 권한을 부여하도록 안내할 수 있다
> - `status = failed`: 가져오기 결과는 준비됐지만 사용자 자동 승인에 실패했다. 실패 원인이 함께 오며, 나중에 다시 시도하거나 bot 신원으로 해당 문서를 계속 처리하라고 안내한다
>
> `permission_grant.perm = full_access`는 해당 리소스에 "관리 권한"이 부여되었음을 뜻한다.
>
> **owner 이전을 임의로 실행하지 마세요.** 사용자가 owner를 자신에게 이전해야 한다면 반드시 별도로 확인하세요.

## 명령

```bash
# 가져오기 작업 결과 조회
lark-cli drive +task_result \
  --scenario import \
  --ticket <IMPORT_TICKET>

# 내보내기 작업 결과 조회
lark-cli drive +task_result \
  --scenario export \
  --ticket <EXPORT_TICKET> \
  --file-token <SOURCE_DOC_TOKEN>

# 폴더 이동/삭제 작업 상태 조회
lark-cli drive +task_result \
  --scenario task_check \
  --task-id <TASK_ID>

# Wiki 이동 작업 결과 조회(wiki +move 비동기 시간 초과 후 이어서 실행)
lark-cli drive +task_result \
  --scenario wiki_move \
  --task-id <TASK_ID>
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--scenario` | 예 | 작업 시나리오. 선택 값: `import` (가져오기 작업), `export` (내보내기 작업), `task_check` (폴더 이동/삭제 작업), `wiki_move` (Wiki 이동 작업) |
| `--ticket` | 조건부 필수 | 비동기 작업 ticket. **import/export 시나리오에서 필수** |
| `--task-id` | 조건부 필수 | 비동기 작업 ID. **task_check / wiki_move 시나리오에서 필수** |
| `--file-token` | 조건부 필수 | 내보내기 작업에 해당하는 원본 문서 token. **export 시나리오에서 필수** |

## 시나리오 설명

| 시나리오 | 설명 | 필요한 파라미터 |
|------|------|----------|
| `import` | 문서 가져오기 작업(예: 로컬 파일을 클라우드 문서로 가져오기) | `--ticket` |
| `export` | 문서 내보내기 작업(예: 클라우드 문서를 PDF/Word로 내보내기) | `--ticket`, `--file-token` |
| `task_check` | 폴더 이동/삭제 작업 | `--task-id` |
| `wiki_move` | Wiki 이동 작업(`wiki +move`의 docs-to-wiki 비동기 절차. 시간 초과 후 이어서 실행용) | `--task-id` |

## 반환 결과

### Import 시나리오 반환

```json
{
  "scenario": "import",
  "ticket": "<IMPORT_TICKET>",
  "type": "sheet",
  "ready": true,
  "failed": false,
  "job_status": 0,
  "job_status_label": "success",
  "job_error_msg": "success",
  "token": "<IMPORTED_DOC_TOKEN>",
  "url": "https://example.feishu.cn/sheets/<IMPORTED_DOC_TOKEN>",
  "extra": ["2000"],
  "permission_grant": {
    "status": "granted",
    "perm": "full_access",
    "member_type": "openid",
    "user_open_id": "<CURRENT_USER_OPEN_ID>",
    "message": "Granted the current CLI user full_access (可管理权限) on the new spreadsheet."
  }
}
```

**필드 설명:**
- `ready`: 가져오기가 완료되어 `token` / `url`을 바로 쓸 수 있는지 여부
- `failed`: 이미 실패했는지 여부
- `job_status`: 서버가 반환한 원본 상태 코드
- `job_status_label`: 읽기 쉬운 상태 레이블. 예: `success` / `processing`
- `token`: 가져온 뒤의 문서 token
- `url`: 가져온 뒤의 문서 링크
- `permission_grant`: `--as bot`이고 이번 조회가 이미 최종 온라인 문서 대상을 받았을 때만 반환하며, 현재 CLI 사용자에게 관리 가능 권한을 자동 부여했는지 알려 준다. 아직 `ready=false`이면 이 필드는 반환하지 않는다

### Export 시나리오 반환

```json
{
  "scenario": "export",
  "ticket": "<EXPORT_TICKET>",
  "ready": true,
  "failed": false,
  "file_extension": "pdf",
  "type": "doc",
  "file_name": "docName",
  "file_token": "<EXPORTED_FILE_TOKEN>",
  "file_size": 34356,
  "job_error_msg": "success",
  "job_status": 0,
  "job_status_label": "success"
}
```

**필드 설명:**
- `ready`: 내보내기가 완료되어 `file_token`을 바로 쓸 수 있는지 여부
- `failed`: 이미 실패했는지 여부
- `job_status`: 서버가 반환한 원본 상태 코드
- `job_status_label`: 읽기 쉬운 상태 레이블. 예: `success` / `processing`
- `file_token`: 내보낸 파일의 token. 다운로드에 사용
- `file_extension`: 내보낸 파일 확장자
- `file_size`: 내보낸 파일 크기(바이트)

### Task_check 시나리오 반환

```json
{
  "scenario": "task_check",
  "task_id": "<TASK_ID>",
  "status": "success",
  "ready": true,
  "failed": false
}
```

**필드 설명:**
- `status`: 작업 상태. `success`=성공, `failed`=실패, `pending`=처리 중
- `ready`: 완료 여부
- `failed`: 이미 실패했는지 여부

### Wiki_move 시나리오 반환

```json
{
  "scenario": "wiki_move",
  "task_id": "<TASK_ID>",
  "ready": true,
  "failed": false,
  "status": 0,
  "status_msg": "success",
  "wiki_token": "wikcnXXX",
  "node_token": "wikcnXXX",
  "space_id": "<TARGET_SPACE_ID>",
  "obj_token": "<OBJ_TOKEN>",
  "obj_type": "docx",
  "parent_node_token": "",
  "node_type": "origin",
  "origin_node_token": "",
  "title": "프로젝트 계획",
  "has_child": false,
  "node": {
    "space_id": "<TARGET_SPACE_ID>",
    "node_token": "wikcnXXX",
    "obj_token": "<OBJ_TOKEN>",
    "obj_type": "docx",
    "parent_node_token": "",
    "node_type": "origin",
    "origin_node_token": "",
    "title": "프로젝트 계획",
    "has_child": false
  },
  "move_results": [
    {
      "status": 0,
      "status_msg": "success",
      "node": { "...": "위와 동일" }
    }
  ]
}
```

**필드 설명:**
- `ready`: 모든 `move_results[].status`가 `0`이면 `true`
- `failed`: `move_results[].status` 중 하나라도 `0`보다 작으면 `true`
- `status` / `status_msg`: 첫 번째 move_result의 상태 코드 / 레이블(결과가 없으면 `1` / `processing`으로 폴백)
- `wiki_token` / `node_token`: Wiki로 옮긴 뒤의 대상 노드 token(첫 결과에 `node.node_token`이 있으면 후속 스크립트가 쓰기 쉽도록 최상위에 복제)
- `space_id`, `obj_token`, `obj_type`, `title` 등: 바로 참조할 수 있도록 첫 `move_results[0].node`를 최상위에 펼친다
- `move_results`: 전체 목록 유지(작업 하나로 문서 여러 개를 옮기는 상황에 해당)

## 사용 시나리오

### +import와 함께 사용

```bash
# 1. 가져오기 작업 생성
lark-cli drive +import --file ./data.xlsx --type sheet
# 작업이 빨리 끝나면: token / url을 바로 반환
# 내장 폴링이 시간 초과되면: ready=false, ticket, next_command 반환

# 2. 가져오기 결과 폴링
lark-cli drive +task_result --scenario import --ticket <IMPORT_TICKET>
# 여기서 ready=true가 반환되고 --as bot을 썼다면 결과에 permission_grant도 포함
```

### +move와 함께 사용

```bash
# 1. 폴더 이동(비동기 작업)
lark-cli drive +move --file-token <FOLDER_TOKEN> --type folder --folder-token <TARGET_FOLDER_TOKEN>
# 폴링 시간 안에 완료되면: ready=true를 바로 반환
# 내장 폴링이 끝나도 완료되지 않으면: ready=false, task_id, next_command 반환

# 2. 이동 결과 폴링
lark-cli drive +task_result --scenario task_check --task-id <TASK_ID>
```

### wiki +move와 함께 사용

```bash
# 1. Drive 문서를 Wiki로 옮기기(비동기 작업은 task_id를 반환할 수 있음)
lark-cli wiki +move --obj-type docx --obj-token <DOC_TOKEN> --target-space-id <TARGET_SPACE_ID>
# 내장 폴링 시간 안에 완료되면: ready=true와 wiki_token을 바로 반환
# 폴링 시간이 끝나도 완료되지 않으면: ready=false, task_id, timed_out=true, next_command 반환

# 2. Wiki 이동 결과 이어서 조회(next_command가 바로 아래 명령)
lark-cli drive +task_result --scenario wiki_move --task-id <TASK_ID> --as user
```

> **신원을 일치시킬 것**: 이어서 실행하는 명령의 `--as`는 원래 `wiki +move` 호출과 같아야 한다. `wiki +move`의 `next_command`에는 올바른 `--as`가 이미 자동으로 들어 있다.

### +export와 함께 사용

```bash
# 1. 내보내기 시작
lark-cli drive +export --token <SOURCE_DOC_TOKEN> --doc-type docx --file-extension pdf
# 폴링 시간 안에 완료되면: 로컬 파일을 바로 다운로드
# 내장 폴링이 끝나도 완료되지 않으면: ready=false, ticket, next_command 반환

# 2. 내보내기 결과 계속 조회
lark-cli drive +task_result --scenario export --ticket <EXPORT_TICKET> --file-token <SOURCE_DOC_TOKEN>

# 3. file_token을 얻은 뒤 다운로드
lark-cli drive +export-download --file-token <EXPORTED_FILE_TOKEN>
```

## 권한 요건

| 시나리오 | 필요한 scope |
|------|-----------|
| import | `drive:drive.metadata:readonly` |
| export | `drive:drive.metadata:readonly` |
| task_check | `drive:drive.metadata:readonly` |
| wiki_move | `wiki:space:read` |

> [!NOTE]
> `import` 시나리오에서 `--as bot`이고 작업이 최종 준비되면 협업자 승인을 한 번 더 시도할 수 있다. `permission_grant.status = failed`이면 실패 정보를 바탕으로 앱에 해당 문서 협업자 승인 권한이 있는지 확인한다.

## 참고

- [lark-drive](../SKILL.md) -- Drive 전체 명령
- [lark-shared](../../lark-shared/SKILL.md) -- 인증과 전역 파라미터

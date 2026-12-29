---
name: lark-drive
version: 1.0.0
description: "Lark Drive: Drive의 파일과 폴더를 관리한다. 파일 업로드와 다운로드, 폴더 생성, 파일 복사/이동/삭제, 파일 메타데이터 확인, 문서 댓글 관리, 문서 권한 관리, 사용자 댓글 변경 이벤트 구독, 파일 제목 수정(docx, sheet, bitable, file, folder, wiki). 로컬 Word/Markdown/Excel/CSV를 Lark 온라인 클라우드 문서(docx, sheet, bitable)로 가져오는 것도 담당한다. 사용자가 파일 업로드나 다운로드, Drive 디렉터리 정리, 파일 상세 확인, 댓글 관리, 문서 권한 관리, 파일 제목 수정, 사용자 댓글 변경 이벤트 구독, 또는 로컬 파일을 새 버전 문서, 스프레드시트, Base로 가져와야 할 때 사용한다."
metadata:
  requires:
    bins: ["lark-cli"]
  cliHelp: "lark-cli drive --help"
---

# drive (v1)

**CRITICAL — 시작하기 전에 MUST 먼저 Read 도구로 [`../lark-shared/SKILL.md`](../lark-shared/SKILL.md)를 읽으세요. 인증과 권한 처리가 담겨 있습니다**

> **가져오기 분기 규칙:** 사용자가 로컬 Excel / CSV를 Base / bitable로 가져오려 하면 반드시 `lark-cli drive +import --type bitable`을 우선 사용해야 한다. 먼저 `lark-base`로 전환하지 않는다. `lark-base`는 가져오기가 끝난 뒤의 테이블 내부 작업만 담당한다.

## 빠른 판단

- 사용자가 로컬 `.xlsx` / `.csv`를 Base / bitable로 가져오려 하면 첫 단계에서 반드시 `lark-cli drive +import --type bitable`을 사용해야 한다.
- 사용자가 로컬 `.md` / `.docx` / `.doc` / `.txt` / `.html`을 온라인 문서로 가져오려 하면 `lark-cli drive +import --type docx`를 사용한다.
- 사용자가 로컬 `.xlsx` / `.xls` / `.csv`를 스프레드시트로 가져오려 하면 `lark-cli drive +import --type sheet`를 사용한다.
- 사용자가 Drive에 새 폴더를 만들려 하면 `lark-cli drive +create-folder`를 우선 사용한다.
- `lark-base`는 가져오기가 끝난 뒤의 Base 내부 작업(테이블, 필드, 레코드, 뷰)만 담당하므로, "로컬 파일 -> Base" 단계에서 미리 `lark-base`로 전환하지 않는다.

## 제목 수정
- `drive files patch` 명령을 사용하며, new_title 필드로 제목을 수정할 수 있다. docx, sheet, bitable, file, wiki, folder 유형을 지원한다

## 핵심 개념

### 문서 유형과 Token

Lark 오픈 플랫폼에서는 문서 유형마다 URL 형식과 Token 처리 방식이 다릅니다. 문서 작업(댓글 추가, 파일 다운로드 등)을 할 때는 반드시 먼저 올바른 `file_token`을 가져와야 합니다.

### 문서 URL 형식과 Token 처리

| URL 형식 | 예시                                                      | Token 유형 | 처리 방식 |
|----------|---------------------------------------------------------|-----------|----------|
| `/docx/` | `https://example.larksuite.com/docx/doxcnxxxxxxxxx`    | `file_token` | URL 경로의 token을 그대로 `file_token`(으)로 사용 |
| `/doc/` | `https://example.larksuite.com/doc/doccnxxxxxxxxx`     | `file_token` | URL 경로의 token을 그대로 `file_token`(으)로 사용 |
| `/wiki/` | `https://example.larksuite.com/wiki/wikcnxxxxxxxxx`    | `wiki_token` | ⚠️ **바로 사용할 수 없음**, 먼저 조회해 실제 `obj_token`을 가져와야 함 |
| `/sheets/` | `https://example.larksuite.com/sheets/shtcnxxxxxxxxx`  | `file_token` | URL 경로의 token을 그대로 `file_token`(으)로 사용 |
| `/drive/folder/` | `https://example.larksuite.com/drive/folder/fldcnxxxx` | `folder_token` | URL 경로의 token을 폴더 token으로 사용 |

### Wiki 링크 특별 처리 (핵심!)

위키 링크(`/wiki/TOKEN`) 뒤에는 클라우드 문서, 스프레드시트, Base 등 여러 유형의 문서가 있을 수 있습니다. **URL의 token이 곧 file_token이라고 가정해서는 안 되며**, 반드시 먼저 실제 유형과 실제 token을 조회하세요.

#### 처리 절차

1. **`wiki.spaces.get_node`(으)로 노드 정보 조회**
   ```bash
   lark-cli wiki spaces get_node --params '{"token":"wiki_token"}'
   ```

2. **반환 결과에서 핵심 정보 추출**
   - `node.obj_type`: 문서 유형(docx/doc/sheet/bitable/slides/file/mindnote)
   - `node.obj_token`: **실제 문서 token** (이후 작업에 사용)
   - `node.title`: 문서 제목

3. **`obj_type`에 따라 해당 API 사용**

   | obj_type | 설명 | 사용할 API |
   |----------|------|-----------|
   | `docx` | 신버전 클라우드 문서 | `drive file.comments.*`, `docx.*` |
   | `doc` | 구버전 클라우드 문서 | `drive file.comments.*` |
   | `sheet` | 스프레드시트 | `sheets.*` |
   | `bitable` | Base | `bitable.*` |
   | `slides` | 슬라이드 | `drive.*` |
   | `file` | 파일 | `drive.*` |
   | `mindnote` | 마인드맵 | `drive.*` |

#### 조회 예시

```bash
# wiki 노드 조회
lark-cli wiki spaces get_node --params '{"token":"wiki_token"}'
```

반환 결과 예시:
```json
{
  "node": {
    "obj_type": "docx",
    "obj_token": "xxxx",
    "title": "제목",
    "node_type": "origin",
    "space_id": "12345678910"
  }
}
```

### 리소스 관계

```
Wiki Space (지식 공간)
└── Wiki Node (위키 노드)
    ├── obj_type: docx (신버전 문서)
    │   └── obj_token (실제 문서 token)
    ├── obj_type: doc (구버전 문서)
    │   └── obj_token (실제 문서 token)
    ├── obj_type: sheet (스프레드시트)
    │   └── obj_token (실제 문서 token)
    ├── obj_type: bitable (Base)
    │   └── obj_token (실제 문서 token)
    └── obj_type: file/slides/mindnote
        └── obj_token (실제 문서 token)

Drive Folder (드라이브 폴더)
└── File (파일/문서)
    └── file_token (그대로 사용)
```

### 흔한 작업의 Token 요구 사항

| 작업 | 필요한 Token | 설명 |
|------|-------------|------|
| 문서 내용 읽기 | `file_token` / `docs +fetch`가 자동 처리 | `docs +fetch`는 URL 직접 전달을 지원 |
| 부분 댓글 추가(선택 영역 댓글) | `file_token` | `--selection-with-ellipsis` 또는 `--block-id`를 전달하면 `drive +add-comment`가 부분 댓글을 만든다. `docx`와 최종적으로 `docx`로 해석되는 wiki URL만 지원 |
| 전체 댓글 추가 | `file_token` | `--selection-with-ellipsis` / `--block-id`를 전달하지 않으면 `drive +add-comment`가 기본으로 전체 댓글을 만든다. `docx`, 구버전 `doc` URL, 최종적으로 `doc`/`docx`로 해석되는 wiki URL을 지원 |
| 파일 다운로드 | `file_token` | 파일 URL에서 직접 추출 |
| 파일 업로드 | `folder_token` / `wiki_node_token` | 대상 위치의 token |
| 문서 댓글 목록 조회 | `file_token` | 댓글 추가와 동일 |

### 댓글 기능의 경계(핵심!)

- `drive +add-comment`는 두 가지 모드를 지원한다.
- 전체 댓글: `--selection-with-ellipsis` / `--block-id`를 전달하지 않으면 기본으로 사용되며, `--full-comment`를 명시적으로 전달해도 된다. `docx`, 구버전 `doc` URL, 최종적으로 `doc`/`docx`로 해석되는 wiki URL을 지원한다.
- 부분 댓글: `--selection-with-ellipsis` 또는 `--block-id`를 전달하면 사용된다. `docx`와 최종적으로 `docx`로 해석되는 wiki URL만 지원한다.
- `drive +add-comment`의 `--content`에는 `reply_elements` JSON 배열 문자열을 전달해야 한다. 예: `--content '[{"type":"text","text":"본문"}]'`.
- wiki를 해석한 결과가 `doc`/`docx`가 아니면 `+add-comment`를 쓰지 않는다.
- 더 저수준에서 댓글 V2 프로토콜을 직접 호출해야 하면 네이티브 API를 쓴다: 먼저 `lark-cli schema drive.file.comments.create_v2`를 실행한 뒤 `lark-cli drive file.comments create_v2 ...`를 실행한다. 전체 댓글은 `anchor`를 생략하고, 부분 댓글은 `anchor.block_id`를 전달한다.

### 댓글 조회와 집계 기준(핵심!)

- 문서 댓글을 조회할 때는 `drive file.comments list`를 사용한다.
- `drive file.comments list`가 반환하는 `items`는 "댓글 카드" 목록으로 이해해야 한다. 각 `item`은 사용자 화면에 보이는 댓글 카드 한 장에 대응하며, 평평하게 펼친 상호작용 메시지 목록이 아니다.
- 서버 의미상 첫 댓글을 만들면 해당 카드의 첫 reply도 함께 생성된다. 따라서 실제 본문을 담는 것은 각 `item.reply_list.replies`이며, 그중 첫 reply가 사용자 관점에서는 이 카드의 "댓글 자체"다.
- 사용자가 "댓글 수"나 "댓글 카드 수"를 집계하려 하면 `items`의 길이를 세면 된다. 전체 집계라면 모든 댓글 페이지가 반환한 `items` 길이를 합산한다.
- 사용자가 "답글 수"를 집계하려 하면 사용자 관점에서는 각 댓글 카드의 첫 댓글을 제외해야 하므로, 모든 `item.reply_list.replies` 길이의 합에서 `items` 길이를 뺀 값이 기준이다.
- 사용자가 "총 상호작용 수"를 집계하려 하면 모든 `item.reply_list.replies` 길이의 합을 세면 된다. 이 기준에는 각 댓글 카드의 첫 댓글이 포함된다.
- 어떤 `item.has_more=true`이면 해당 댓글 카드에 현재 반환에 포함되지 않은 답글이 더 있다는 뜻이다. 이때는 `drive file.comment.replys list`를 계속 호출해 전부 가져온 뒤 전체 답글 수 / 총 상호작용 수를 집계해야 한다.

### 댓글의 업무 특성과 안내(핵심!)

#### 댓글 정렬 안내
- 문서에는 보통 댓글이 여러 개 있으며, 댓글은 `create_time`(생성 시간) 순으로 정렬된다.
- **중요**: 사용자가 "최신 댓글", "마지막 댓글", "가장 오래된 댓글"을 명확히 언급한 경우에만 `create_time`으로 정렬해야 한다:
  - **반드시 먼저 모든 댓글을 가져와야 하며(페이지를 처리해 모든 데이터를 끝까지 가져옴)**, 한 페이지만 가져와 정렬해서는 안 된다
  - "최신 댓글" / "마지막 댓글": `create_time` 내림차순으로 정렬해 첫 번째를 가져온다
  - "가장 오래된 댓글": `create_time` 오름차순으로 정렬해 첫 번째를 가져온다
- 사용자가 "첫 번째 댓글"이라고만 하면 `drive file.comments list`가 반환한 첫 번째를 바로 쓰면 되며, 추가 정렬은 필요 없다.

#### 댓글 답글 제한
- **댓글 답글을 추가하기 전에 다음 제한에 해당하는지 먼저 확인한다**
- **전체 댓글은 답글 불가**: `is_whole=true`인 댓글(전체 댓글)에는 답글을 추가할 수 없다. 이런 댓글을 만나면 사용자에게 "전체 댓글에는 답글을 달 수 없습니다"라고 알려야 한다.
- **해결된 댓글은 답글 불가**: `is_solved=true`인 댓글에는 답글을 추가할 수 없다. 이런 댓글을 만나면 사용자에게 "이미 해결된 댓글이라 답글을 달 수 없습니다"라고 알려야 한다.
- **주의**: 사용자가 어떤 댓글에 답글을 달려 하는데 위 제한 때문에 달 수 없으면, 답글을 달 수 없다고만 알리면 된다. 사용자 기대와 어긋나지 않도록 **답글을 달 수 있는 다른 댓글을 자동으로 찾아 주지 않는다**.

#### 일괄 조회와 목록 조회의 선택
- `drive file.comments batch_query`는 **댓글 ID를 이미 아는 경우**의 일괄 조회이며, 구체적인 댓글 ID 목록을 전달해야 한다.
- `drive file.comments list`는 댓글 목록을 페이지 단위로 가져오는 데 쓰며, 댓글 총수 집계, 모든 댓글 순회, "최신/마지막 N개 댓글" 가져오기 등에 적합하다.

#### Reaction / 이모지 상황
- 댓글 / 답글의 reaction(이모지, 이모지별 개수, 누가 무엇을 눌렀는지, 이모지 추가/삭제) 관련 문제를 만나면 **먼저 [lark-drive-reactions.md](references/lark-drive-reactions.md)를 읽고 사용법을 파악한다**.

### 대표 오류와 해결 방법

| 오류 메시지 | 원인 | 해결 방법 |
|----------|------|----------|
| `not exist` | 잘못된 token 사용 | token 유형을 확인한다. wiki 링크는 반드시 먼저 조회해 `obj_token`을 얻어야 한다 |
| `permission denied` | 관련 작업 권한이 없음 | 현재 신원에 문서/파일에 대한 해당 작업 권한이 있는지 사용자가 확인하도록 안내하고, 필요하면 해당 권한을 부여할 수 있다 |
| `invalid file_type` | file_type 파라미터 오류 | `obj_type`에 따라 올바른 file_type(docx/doc/sheet)을 전달한다 |

### 현재 앱에 문서 접근 승인

문서 권한을 **현재 앱(bot) 자신**에게 부여해야 할 때는, 먼저 bot info API로 앱의 open_id를 얻은 뒤 권한 API를 호출해 승인한다:

```bash
# 1. 현재 앱의 open_id 가져오기
lark-cli api GET /open-apis/bot/v3/info --as bot
# 반환값에서 bot.open_id를 가져온다

# 2. 현재 앱에 문서 접근 승인
lark-cli drive permission.members create \
  --params '{"token":"<doc_token>","type":"<resource_type>"}' \
  --data '{"member_type":"openid","member_id":"<bot_open_id>","perm":"view","type":"user"}'
```

> **주의**: 이 방식은 **현재 앱**에 승인해야 하는 경우에만 해당한다. 다른 사용자에게 승인할 때는 상대의 open_id를 바로 쓰면 되며, bot info API를 호출할 필요가 없다.

`<resource_type>` 선택 값: `doc`, `docx`, `sheet`, `bitable`, `file`, `folder`, `wiki`.

## Shortcuts(우선 사용 권장)

Shortcut은 자주 쓰는 작업을 상위 수준으로 감싼 것이다(`lark-cli drive +<verb> [flags]`). Shortcut이 있는 작업은 Shortcut을 우선 사용한다.

| Shortcut | 설명 |
|----------|------|
| [`+upload`](references/lark-drive-upload.md) | Upload a local file to Drive |
| [`+create-folder`](references/lark-drive-create-folder.md) | Create a Drive folder, optionally under a parent folder, with bot auto-grant support |
| [`+download`](references/lark-drive-download.md) | Download a file from Drive to local |
| [`+create-shortcut`](references/lark-drive-create-shortcut.md) | Create a shortcut to an existing Drive file in another folder |
| [`+add-comment`](references/lark-drive-add-comment.md) | Add a full-document comment, or a local comment to selected docx text (also supports wiki URL resolving to doc/docx) |
| [`+export`](references/lark-drive-export.md) | Export a doc/docx/sheet/bitable to a local file with limited polling |
| [`+export-download`](references/lark-drive-export-download.md) | Download an exported file by file_token |
| [`+import`](references/lark-drive-import.md) | Import a local file to Drive as a cloud document (docx, sheet, bitable) |
| [`+move`](references/lark-drive-move.md) | Move a file or folder to another location in Drive |
| [`+delete`](references/lark-drive-delete.md) | Delete a Drive file or folder with limited polling for folder deletes |
| [`+task_result`](references/lark-drive-task-result.md) | Poll async task result for import, export, move, or delete operations |

## API Resources

```bash
lark-cli schema drive.<resource>.<method>   # API 호출 전에 반드시 파라미터 구조를 먼저 확인
lark-cli drive <resource> <method> [flags] # API 호출
```

> **중요**: 네이티브 API를 사용할 때는 반드시 먼저 `schema`를 실행해 `--data` / `--params` 파라미터 구조를 확인하고, 필드 형식을 추측하지 마세요.

### files

  - `copy` — 파일 복사
  - `create_folder` — 새 폴더 생성
  - `list` — 폴더의 항목 목록 조회
  - `patch` — 파일 제목 수정

### file.comments

  - `batch_query` — 댓글 일괄 조회
  - `create_v2` — 전체/부분(선택 영역) 댓글 추가
  - `list` — 문서 댓글 페이지 단위 조회
  - `patch` — 댓글 해결/복원

### file.comment.replys

  - `create` — 답글 추가
  - `delete` — 답글 삭제
  - `list` — 답글 조회
  - `update` — 답글 수정

### permission.members

  - `auth` — 
  - `create` — 협업자 권한 추가
  - `transfer_owner` — 

### metas

  - `batch_query` — 문서 메타데이터 조회

### user

  - `remove_subscription` — 사용자, 앱 차원 이벤트 구독 취소
  - `subscription` — 사용자, 앱 차원 이벤트 구독(이번에 공개된 것은 댓글 추가 이벤트)
  - `subscription_status` — 지정 이벤트에 대한 사용자, 앱의 구독 상태 조회

### file.statistics

  - `get` — 파일 통계 정보 조회

### file.view_records

  - `list` — 문서 방문자 기록 조회

### file.comment.reply.reactions

  - `update_reaction` — reaction 추가/삭제

## 권한 표

| 메서드 | 필요한 scope |
|------|-----------|
| `files.copy` | `docs:document:copy` |
| `files.create_folder` | `space:folder:create` |
| `files.list` | `space:document:retrieve` |
| `files.patch` | `docx:document:write_only` |
| `file.comments.batch_query` | `docs:document.comment:read` |
| `file.comments.create_v2` | `docs:document.comment:create` |
| `file.comments.list` | `docs:document.comment:read` |
| `file.comments.patch` | `docs:document.comment:update` |
| `file.comment.replys.create` | `docs:document.comment:create` |
| `file.comment.replys.delete` | `docs:document.comment:delete` |
| `file.comment.replys.list` | `docs:document.comment:read` |
| `file.comment.replys.update` | `docs:document.comment:update` |
| `permission.members.auth` | `docs:permission.member:auth` |
| `permission.members.create` | `docs:permission.member:create` |
| `permission.members.transfer_owner` | `docs:permission.member:transfer` |
| `metas.batch_query` | `drive:drive.metadata:readonly` |
| `user.remove_subscription` | `docs:event:subscribe` |
| `user.subscription` | `docs:event:subscribe` |
| `user.subscription_status` | `docs:event:subscribe` |
| `file.statistics.get` | `drive:drive.metadata:readonly` |
| `file.view_records.list` | `drive:file:view_record:readonly` |
| `file.comment.reply.reactions.update_reaction` | `docs:document.comment:create` |

---
name: lark-sheets
version: 1.1.0
description: "Lark 스프레드시트: 스프레드시트를 만들고 다룬다. 시트를 만들어 헤더와 데이터 쓰기, 셀 읽기와 쓰기, 행 데이터 추가, 알고 있는 스프레드시트에서 셀 내용 찾기, 시트 파일 내보내기. 사용자가 스프레드시트 생성, 데이터 일괄 읽기/쓰기, 알고 있는 시트에서 내용 찾기, 시트 내보내기나 다운로드를 원할 때 사용한다. 클라우드 공간의 시트 파일을 이름이나 키워드로 검색하려는 경우에는 대신 lark-doc의 docs +search로 먼저 리소스를 찾는다."
metadata:
  requires:
    bins: ["lark-cli"]
  cliHelp: "lark-cli sheets --help"
---

# sheets (v3)

**CRITICAL — 시작하기 전에 MUST 먼저 Read 도구로 [`../lark-shared/SKILL.md`](../lark-shared/SKILL.md)를 읽으세요. 인증과 권한 처리가 담겨 있습니다**

## 빠른 판단
- 제목이나 키워드로 클라우드 공간의 시트 파일을 찾을 때는 먼저 `lark-cli docs +search`를 사용하세요.
- `docs +search`는 `SHEET` 결과를 직접 반환합니다. 문서 / Wiki만 검색할 수 있다고 오해하지 마세요.
- spreadsheet URL / token을 알게 된 뒤에 `sheets +info`, `sheets +read`, `sheets +find` 같은 객체 내부 작업으로 들어가세요.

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

**작업 절차(중요):**

1. **create** — 필터 생성
   - 필터를 처음 만들 때 사용
   - ⚠️ range는 필터링할 모든 열을 포함해야 함(예: B1:E200)
   - 필터가 이미 있는 상태에서 다시 create하면 필터 전체를 덮어씀

2. **update** — 필터 업데이트
   - 기존 필터에서 지정한 열의 조건을 추가/갱신할 때 사용
   - col과 condition만 지정하면 되며 range는 필요 없음

3. **delete** — 필터 삭제

4. **get** — 필터 상태 조회

**여러 열 필터 예시:**

매체 이름(B열)과 감성 분석(E열)의 이중 필터 만들기:

```bash
# 1. 기존 필터 삭제(있는 경우)
lark-cli sheets spreadsheet.sheet.filters delete \
  --params '{"spreadsheet_token":"<spreadsheet_token>","sheet_id":"<sheet_id>"}'

# 2. 첫 번째 필터 생성, range는 필터링할 모든 열을 포함
lark-cli sheets spreadsheet.sheet.filters create \
  --params '{"spreadsheet_token":"<spreadsheet_token>","sheet_id":"<sheet_id>"}' \
  --data '{"col":"B","condition":{"expected":["xx"],"filter_type":"multiValue"},"range":"<sheet_id>!B1:E200"}'

# 3. 두 번째 필터 조건 추가
lark-cli sheets spreadsheet.sheet.filters update \
  --params '{"spreadsheet_token":"<spreadsheet_token>","sheet_id":"<sheet_id>"}' \
  --data '{"col":"E","condition":{"expected":["xx"],"filter_type":"multiValue"}}'
```

**자주 발생하는 오류:**
- `Wrong Filter Value`: 필터가 이미 있음, delete 후 create 필요
- `Excess Limit`: update 때 같은 열 조건을 중복 추가함

### 셀 데이터 타입

2차원 배열을 받는 shortcut(`+write`/`+append`의 `--values`, `+create`의 `--data`)에서 각 셀 값은 다음 타입을 지원한다. **수식, 텍스트가 있는 링크, 사람 @멘션, 문서 @멘션, 드롭다운 목록은 반드시 객체 형식을 사용해야 한다**. 문자열을 그대로 전달하면 일반 텍스트로 저장된다.

| 타입 | 쓰기 형식 | 예시 |
|------|---------|------|
| 문자열 | `"텍스트"` | `"hello"` |
| 숫자 | `숫자` | `123`, `3.14` |
| 날짜 | `숫자`(1899-12-30부터의 일수, 먼저 셀 날짜 형식을 설정해야 함) | `42101` |
| 링크(URL만) | `"URL 문자열"` | `"https://example.com"` |
| 링크(텍스트 포함) | `{"type":"url","text":"표시 텍스트","link":"URL"}` | `{"type":"url","text":"Lark","link":"https://www.feishu.cn"}` |
| 이메일 | `"이메일 문자열"` | `"user@example.com"` |
| **수식** | `{"type":"formula","text":"=수식"}` | `{"type":"formula","text":"=SUM(A1:A10)"}` |
| 사람 @멘션 | `{"type":"mention","text":"식별자","textType":"email\|openId\|unionId","notify":false}` | `{"type":"mention","text":"user@example.com","textType":"email","notify":false}`(notify는 선택, 기본값 false. 사용자가 알림을 분명히 요청할 때만 true로 설정) |
| 문서 @멘션 | `{"type":"mention","textType":"fileToken","text":"token","objType":"타입"}` | `{"type":"mention","textType":"fileToken","text":"shtXXX","objType":"sheet"}` |
| 드롭다운 목록 | `{"type":"multipleValue","values":[값1,값2]}` | `{"type":"multipleValue","values":["옵션A","옵션B"]}` |

**수식 쓰기 예시**:

```bash
# ✅ 올바름: 객체 형식 사용
lark-cli sheets +write --url "URL" --sheet-id "sheetId" --range "C6" \
  --values '[[{"type":"formula","text":"=SUM(C2:C5)"}]]'

# ❌ 잘못됨: 문자열을 그대로 전달하면 일반 텍스트로 저장됨
lark-cli sheets +write --url "URL" --sheet-id "sheetId" --range "C6" \
  --values '[["=SUM(C2:C5)"]]'
```

> **수식 문법 참고**: ARRAYFORMULA, 네이티브 배열 함수, MAP/LAMBDA, 날짜 차이, Excel 수식 변환 등 Lark 고유 규칙이 관련되면 먼저 [`references/lark-sheets-formula.md`](references/lark-sheets-formula.md)를 읽으세요.

**제한**:
- 수식은 IMPORTRANGE 시트 간 참조를 지원(최대 5단계 중첩, 워크시트당 최대 100개 참조)
- 사람 @멘션은 같은 테넌트 사용자만 지원하며 한 번에 최대 50명
- 드롭다운 목록은 **드롭다운 옵션을 먼저 설정해야** 하며, 그렇지 않으면 `multipleValue` 쓰기가 일반 텍스트가 된다. 설정 방법은 [`references/lark-sheets-set-dropdown.md`](references/lark-sheets-set-dropdown.md) 참고. 값의 문자열에는 쉼표를 넣을 수 없음

## Shortcuts(우선 사용 권장)

Shortcut은 자주 쓰는 작업을 고수준으로 감싼 것이다(`lark-cli sheets +<verb> [flags]`). Shortcut이 있는 작업은 이를 우선 사용한다.

| Shortcut | 설명 |
|----------|------|
| [`+info`](references/lark-sheets-info.md) | View spreadsheet and sheet information |
| [`+read`](references/lark-sheets-read.md) | Read spreadsheet cell values |
| [`+write`](references/lark-sheets-write.md) | Write to spreadsheet cells (overwrite mode) |
| [`+write-image`](references/lark-sheets-write-image.md) | Write an image into a spreadsheet cell |
| [`+append`](references/lark-sheets-append.md) | Append rows to a spreadsheet |
| [`+find`](references/lark-sheets-find.md) | Find cells in a spreadsheet |
| [`+create`](references/lark-sheets-create.md) | Create a spreadsheet (optional header row and initial data) |
| [`+export`](references/lark-sheets-export.md) | Export a spreadsheet (async task polling + optional download) |
| [`+merge-cells`](references/lark-sheets-merge-cells.md) | Merge cells in a spreadsheet |
| [`+unmerge-cells`](references/lark-sheets-unmerge-cells.md) | Unmerge (split) cells in a spreadsheet |
| [`+replace`](references/lark-sheets-replace.md) | Find and replace cell values |
| [`+set-style`](references/lark-sheets-set-style.md) | Set cell style for a range |
| [`+batch-set-style`](references/lark-sheets-batch-set-style.md) | Batch set cell styles for multiple ranges |
| [`+add-dimension`](references/lark-sheets-add-dimension.md) | Add rows or columns at the end of a sheet |
| [`+insert-dimension`](references/lark-sheets-insert-dimension.md) | Insert rows or columns at a specified position |
| [`+update-dimension`](references/lark-sheets-update-dimension.md) | Update row or column properties (visibility, size) |
| [`+move-dimension`](references/lark-sheets-move-dimension.md) | Move rows or columns to a new position |
| [`+delete-dimension`](references/lark-sheets-delete-dimension.md) | Delete rows or columns |
| [`+create-filter-view`](references/lark-sheets-create-filter-view.md) | Create a filter view |
| [`+update-filter-view`](references/lark-sheets-update-filter-view.md) | Update a filter view |
| [`+list-filter-views`](references/lark-sheets-list-filter-views.md) | List all filter views in a sheet |
| [`+get-filter-view`](references/lark-sheets-get-filter-view.md) | Get a filter view by ID |
| [`+delete-filter-view`](references/lark-sheets-delete-filter-view.md) | Delete a filter view |
| [`+create-filter-view-condition`](references/lark-sheets-create-filter-view-condition.md) | Create a filter condition on a filter view |
| [`+update-filter-view-condition`](references/lark-sheets-update-filter-view-condition.md) | Update a filter condition |
| [`+list-filter-view-conditions`](references/lark-sheets-list-filter-view-conditions.md) | List all filter conditions of a filter view |
| [`+get-filter-view-condition`](references/lark-sheets-get-filter-view-condition.md) | Get a filter condition by column |
| [`+delete-filter-view-condition`](references/lark-sheets-delete-filter-view-condition.md) | Delete a filter condition |

### 드롭다운 목록

| Shortcut | 설명 |
|----------|------|
| [`+set-dropdown`](references/lark-sheets-set-dropdown.md) | 드롭다운 목록 설정(`multipleValue` 쓰기의 선행 단계) |
| [`+update-dropdown`](references/lark-sheets-update-dropdown.md) | 드롭다운 목록 옵션 업데이트 |
| [`+get-dropdown`](references/lark-sheets-get-dropdown.md) | 드롭다운 목록 설정 조회 |
| [`+delete-dropdown`](references/lark-sheets-delete-dropdown.md) | 드롭다운 목록 삭제 |

## API Resources

```bash
lark-cli schema sheets.<resource>.<method>   # API를 호출하기 전에 반드시 파라미터 구조부터 확인
lark-cli sheets <resource> <method> [flags] # API 호출
```

> **중요**: 네이티브 API를 사용할 때는 반드시 먼저 `schema`를 실행해 `--data` / `--params` 파라미터 구조를 확인하고, 필드 형식을 추측하지 마세요.

### spreadsheets

  - `create` — 스프레드시트 생성
  - `get` — 스프레드시트 정보 조회
  - `patch` — 스프레드시트 속성 수정

### spreadsheet.sheet.filters

  - `create` — 필터 생성
  - `delete` — 필터 삭제
  - `get` — 필터 조회
  - `update` — 필터 업데이트

### spreadsheet.sheets

  - `find` — 셀 찾기

## 권한 표

| 메서드 | 필요한 scope |
|------|-----------|
| `spreadsheets.create` | `sheets:spreadsheet:create` |
| `spreadsheets.get` | `sheets:spreadsheet.meta:read` |
| `spreadsheets.patch` | `sheets:spreadsheet.meta:write_only` |
| `spreadsheet.sheet.filters.create` | `sheets:spreadsheet:write_only` |
| `spreadsheet.sheet.filters.delete` | `sheets:spreadsheet:write_only` |
| `spreadsheet.sheet.filters.get` | `sheets:spreadsheet:read` |
| `spreadsheet.sheet.filters.update` | `sheets:spreadsheet:write_only` |
| `spreadsheet.sheets.find` | `sheets:spreadsheet:read` |


---
name: lark-doc
version: 1.0.0
description: "Lark 클라우드 문서: Lark 문서를 생성하고 편집합니다. Markdown에서 문서 생성, 문서 내용 조회, 문서 업데이트(추가/덮어쓰기/교체/삽입/삭제), 문서 안의 이미지와 파일 업로드 및 다운로드, 드라이브 문서 검색. 사용자가 Lark 문서를 만들거나 편집해야 할 때, 문서 내용을 읽을 때, 문서에 이미지를 삽입할 때, 드라이브 문서를 검색할 때 사용하세요. 사용자가 이름이나 키워드로 스프레드시트, 보고서 같은 드라이브 객체를 먼저 찾으려는 경우에도 이 skill의 docs +search를 우선 사용해 리소스를 탐색하세요."
metadata:
  requires:
    bins: ["lark-cli"]
  cliHelp: "lark-cli docs --help"
---

# docs (v1)

**CRITICAL — 시작하기 전에 MUST 먼저 Read 도구로 [`../lark-shared/SKILL.md`](../lark-shared/SKILL.md)를 읽으세요. 인증과 권한 처리가 담겨 있습니다**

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

## 중요 안내: 화이트보드 편집
> **⚠️ lark-doc skill은 기존 화이트보드 내용을 직접 편집할 수 없지만, `docs +update`로 빈 화이트보드를 새로 만들 수는 있습니다**
### 시나리오 1: docs +fetch로 문서 내용과 화이트보드 token을 이미 가져온 경우
사용자가 이미 `docs +fetch`로 문서 내용을 가져왔고 문서에 화이트보드가 있다면(반환된 markdown에 `<whiteboard token="xxx"/>` 태그 포함), 사용자를 다음과 같이 안내하세요.
1. 화이트보드의 token을 기록
2. [`../lark-whiteboard/SKILL.md`](../lark-whiteboard/SKILL.md)를 확인해 화이트보드 내용 편집 방법 파악
### 시나리오 2: 방금 만든 화이트보드를 편집해야 하는 경우
사용자가 방금 `docs +update`로 빈 화이트보드를 만들었고 편집이 필요한 경우:
**1단계: 빈 화이트보드 문법으로 생성**
- `--markdown`에 `<whiteboard type="blank"></whiteboard>`를 그대로 전달
- 빈 화이트보드가 여러 개 필요하면 같은 `--markdown` 안에 whiteboard 태그를 여러 번 반복
  **2단계: 응답에서 token 기록**
- `docs +update` 성공 후 응답 필드 `data.board_tokens`를 읽기
- `data.board_tokens`는 새로 만든 화이트보드의 token 목록이며, 이후 편집에는 이 token을 그대로 사용
  **3단계: 편집 안내**
- 편집할 화이트보드 token 기록
- [`../lark-whiteboard/SKILL.md`](../lark-whiteboard/SKILL.md)를 확인해 화이트보드 내용 편집 방법 파악
### 주의 사항
- 기존 화이트보드 내용은 lark-doc의 `docs +update`로 직접 편집할 수 없음
- 화이트보드 편집에는 전용 [`../lark-whiteboard/SKILL.md`](../lark-whiteboard/SKILL.md)를 사용해야 함

## 문서 시각화 권장 사항
> **💡 문서를 작성할 때 비교적 복잡한 시퀀스, 아키텍처 계층, 논리 관계, 데이터 흐름 등을 표현해야 한다면, 화이트보드로 시각화 도표를 그려 문서 가독성을 크게 높이는 것을 권장합니다.**
> 
> 화이트보드 내용을 그리는 방법은 [`../lark-whiteboard/SKILL.md`](../lark-whiteboard/SKILL.md)를 참고하세요.

## 빠른 판단
- 사용자가 "문서의 이미지/첨부/소재를 보여 줘", "소재 미리보기"라고 하면 `lark-cli docs +media-preview`를 우선 사용하세요.
- 사용자가 "소재 다운로드"라고 명확히 말하면 `lark-cli docs +media-download`를 사용하세요.
- 대상이 화이트보드 / whiteboard / 화이트보드 썸네일이 분명하면 `lark-cli docs +media-download --type whiteboard`만 사용할 수 있으며, `+media-preview`는 사용하지 마세요.
- 사용자가 "표 하나 찾아 줘", "이름으로 스프레드시트 검색", "보고서 찾아 줘", "최근에 연 표"라고 하면 먼저 `lark-cli docs +search`로 리소스를 탐색하세요.
- `docs +search`는 문서 / Wiki만 검색하는 것이 아닙니다. 결과에 `SHEET` 등 드라이브 객체가 바로 반환됩니다.
- spreadsheet URL / token을 얻은 다음에는 `lark-sheets`로 전환해 객체 내부의 읽기, 필터, 쓰기 등을 수행하세요.
- 사용자가 "문서에 댓글 달아 줘", "댓글 보여 줘", "댓글에 답글", "댓글에 이모지 / reaction 추가", "댓글 이모지 / reaction 삭제"라고 하면 **`lark-doc`에 머물지 말고** 바로 `lark-drive`로 전환해 처리하세요.

## 화이트보드 필요 발굴 (능동 식별)

> **사용자가 먼저 "화이트보드"를 언급하는 일은 드뭅니다. 문서를 만들 때 시각화에 적합한 내용을 능동적으로 식별해 화이트보드로 표현하세요.**

### 🔴 핵심 요구 사항 (반드시 준수)

**빈 화이트보드 생성 ≠ 작업 완료**. 빈 화이트보드를 만든 뒤에는 **반드시 lark-whiteboard 기술로 실제 내용을 계속 채워야 합니다**.

### 의미와 화이트보드 유형 대응

문서를 생성/편집할 때 문서 주제가 다음 의미에 해당하면, 사용자가 지정하지 않아도 **능동적으로** 화이트보드를 만드세요.

| 의미            | 화이트보드 유형  | 참고 가이드                                                                                        |
|---------------|-------|---------------------------------------------------------------------------------------------|
| 아키텍처/계층/기술 방안    | 아키텍처도   | [lark-whiteboard-cli/scenes/architecture.md](../lark-whiteboard-cli/scenes/architecture.md) |
| 프로세스/결재/배포/업무 흐름 | 흐름도   | [lark-whiteboard-cli/scenes/flowchart.md](../lark-whiteboard-cli/scenes/flowchart.md)       |
| 조직/계층/보고 관계    | 조직도 | [lark-whiteboard-cli/scenes/organization.md](../lark-whiteboard-cli/scenes/organization.md) |
| 타임라인/마일스톤/버전 계획  | 마일스톤도  | [lark-whiteboard-cli/scenes/milestone.md](../lark-whiteboard-cli/scenes/milestone.md)       |
| 인과/회고/근본 원인 분석    | 피시본 다이어그램   | [lark-whiteboard-cli/scenes/fishbone.md](../lark-whiteboard-cli/scenes/fishbone.md)         |
| 방안 비교/기술 선정     | 비교도   | [lark-whiteboard-cli/scenes/comparison.md](../lark-whiteboard-cli/scenes/comparison.md)     |
| 순환/플라이휠/폐루프      | 플라이휠도   | [lark-whiteboard-cli/scenes/flywheel.md](../lark-whiteboard-cli/scenes/flywheel.md)         |
| 계층 비중/역량 모델     | 피라미드도  | [lark-whiteboard-cli/scenes/pyramid.md](../lark-whiteboard-cli/scenes/pyramid.md)           |
| 모듈 의존/호출 관계     | 아키텍처도   | [lark-whiteboard-cli/scenes/architecture.md](../lark-whiteboard-cli/scenes/architecture.md) |
| 분류 정리/지식 체계     | 마인드맵  | [lark-whiteboard-cli/scenes/mermaid.md](../lark-whiteboard-cli/scenes/mermaid.md)           |
| 데이터 분포/비중       | 원그래프    | [lark-whiteboard-cli/scenes/mermaid.md](../lark-whiteboard-cli/scenes/mermaid.md)           |

화이트보드를 만들기 전에 반드시 [`lark-whiteboard-cli`](../lark-whiteboard-cli/SKILL.md)와 [`lark-whiteboard`](../lark-whiteboard/SKILL.md) 두 Skill을 먼저 읽고 화이트보드 생성 절차를 파악하세요.

### 전체 실행 절차 (반드시 끝까지 실행)

1. **빈 화이트보드 자리 생성**: 생성 시에는 `docs +create`, 편집 시에는 `docs +update`로 빈 화이트보드 삽입
2. **화이트보드 token 가져오기**: `docs +update` 응답의 `data.board_tokens`에서 화이트보드 token 목록 가져오기
3. **화이트보드 내용 채우기**: [`lark-whiteboard-cli`](../lark-whiteboard-cli/SKILL.md)로 전환해 화이트보드 내용을 만들고 화이트보드에 입력
4. **완료 확인**: 모든 화이트보드에 실제 내용이 있고 비어 있지 않은지 확인

**적용 대상 아님**: 순수 텍스트 기록(로그/메모), 데이터 밀집 콘텐츠(표 사용), 사용자가 텍스트만 원한다고 명확히 한 경우.

> ⚠️ **경고**: 빈 화이트보드만 만들고 내용을 채우지 않으면 작업은 미완료로 간주됩니다!

## 보충 설명 
`docs +search`는 문서 / Wiki 검색 외에도 "드라이브 객체를 먼저 찾은 뒤 해당 업무 skill로 돌아가 작업"하는 리소스 탐색 진입점 역할을 합니다. 사용자가 말로 "표 / 보고서"라고 할 때도 여기서부터 시작하세요.

## Shortcuts(우선 사용 권장)

Shortcut은 자주 쓰는 작업을 고수준으로 감싼 것입니다(`lark-cli docs +<verb> [flags]`). Shortcut이 있는 작업은 우선 사용하세요.

| Shortcut | 설명 |
|----------|------|
| [`+search`](references/lark-doc-search.md) | Search Lark docs, Wiki, and spreadsheet files (Search v2: doc_wiki/search) |
| [`+create`](references/lark-doc-create.md) | Create a Lark document |
| [`+fetch`](references/lark-doc-fetch.md) | Fetch Lark document content |
| [`+update`](references/lark-doc-update.md) | Update a Lark document |
| [`+media-insert`](references/lark-doc-media-insert.md) | Insert a local image or file at the end of a Lark document (4-step orchestration + auto-rollback) |
| [`+media-download`](references/lark-doc-media-download.md) | Download document media or whiteboard thumbnail (auto-detects extension) |
| [`+whiteboard-update`](references/lark-doc-whiteboard-update.md) | Update an existing whiteboard in lark document with whiteboard dsl. Such DSL input from stdin. refer to lark-whiteboard skill for more details. |

# base record shortcuts

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

record 관련 명령 색인.

## 명령 안내

| 문서 | 명령 | 설명 |
|------|------|------|
| [lark-base-record-search.md](lark-base-record-search.md) | `+record-search` | 키워드와 필드 범위로 레코드 검색 |
| [lark-base-record-list.md](lark-base-record-list.md) | `+record-list` | 레코드를 페이지 단위로 나열 |
| [lark-base-record-get.md](lark-base-record-get.md) | `+record-get` | 단일 레코드 조회 |
| [lark-base-record-upsert.md](lark-base-record-upsert.md) | `+record-upsert` | 레코드 생성 또는 업데이트 |
| [lark-base-record-batch-create.md](lark-base-record-batch-create.md) | `+record-batch-create` | `fields/rows`로 레코드 일괄 생성 |
| [lark-base-record-batch-update.md](lark-base-record-batch-update.md) | `+record-batch-update` | 레코드 일괄 업데이트 |
| [lark-base-record-upload-attachment.md](lark-base-record-upload-attachment.md) | `+record-upload-attachment` | 로컬 파일을 첨부 필드에 업로드하고 레코드 업데이트 |
| [`../../lark-doc/references/lark-doc-media-download.md`](../../lark-doc/references/lark-doc-media-download.md) | `lark-cli docs +media-download` | Base 첨부 파일을 로컬로 다운로드(첨부의 `file_token`은 `+record-get`의 첨부 필드에서 가져옴) |
| [lark-base-record-delete.md](lark-base-record-delete.md) | `+record-delete` | 레코드 삭제 |

## 설명

- 모음 페이지는 목차 역할만 한다. 각 명령의 상세 설명은 해당 명령 문서를 본다.
- 모든 `+xxx-list` 호출은 직렬로 실행해야 한다. 여러 list 요청을 일괄 실행할 때도 직렬로만 실행한다.
- `+record-list`는 `--field-id`를 반복 전달해 필드를 선별할 수 있다.
- 레코드 JSON을 쓰기 전에 [lark-base-shortcut-record-value.md](lark-base-shortcut-record-value.md)를 먼저 읽는다.
- 로컬 파일을 첨부 필드에 쓸 때는 반드시 `+record-upload-attachment`를 사용한다.
- 첨부 필드에서 파일을 다운로드할 때는 `lark-cli docs +media-download --token <file_token> --output <path>`를 사용한다. 사용법은 [`../../lark-doc/references/lark-doc-media-download.md`](../../lark-doc/references/lark-doc-media-download.md) 참고.

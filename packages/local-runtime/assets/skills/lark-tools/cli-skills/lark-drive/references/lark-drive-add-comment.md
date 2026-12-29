
# drive +add-comment

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

문서에 댓글을 추가한다. 내부적으로 `/open-apis/drive/v1/files/:file_token/new_comments`(`create_v2`) API를 일괄 사용한다. 위치를 지정하지 않으면 `anchor`를 생략해 전체 댓글을 만들고, `--selection-with-ellipsis`나 `--block-id`를 지정하면 `anchor.block_id`를 전달해 부분 댓글을 만든다. docx URL/token, 구버전 doc URL(전체 댓글만)을 직접 전달할 수 있으며, 최종적으로 doc/docx로 해석되는 wiki URL도 전달할 수 있다.

## 명령

```bash
# 기본값: 위치를 지정하지 않으면 전체 댓글 추가
lark-cli drive +add-comment \
  --doc "https://example.larksuite.com/docx/<DOC_ID>" \
  --content '[{"type":"text","text":"배포 안내를 보충해 주세요"}]'

# 전체 댓글로 명시할 수도 있다. 구버전 doc URL은 전체 댓글만 지원
lark-cli drive +add-comment \
  --doc "https://example.larksuite.com/doc/<DOC_ID>" \
  --full-comment \
  --content '[{"type":"text","text":"구버전 문서의 배경 정보를 보충해 주세요"}]'

# wiki 링크도 가능하며, shortcut이 먼저 실제 doc/docx token으로 해석한다
lark-cli drive +add-comment \
  --doc "https://example.larksuite.com/wiki/<WIKI_TOKEN>" \
  --content '[{"type":"text","text":"여기에 전체 댓글이 필요합니다"}]'

# docx 문서에서 일치하는 텍스트에 부분 댓글 추가
lark-cli drive +add-comment \
  --doc "https://example.larksuite.com/docx/<DOC_ID>" \
  --selection-with-ellipsis "프로세스" \
  --content '[{"type":"text","text":"프로세스 설명을 보충해 주세요"}]'

# wiki 링크도 부분 댓글을 지원하지만, 해석 결과가 반드시 docx여야 한다
lark-cli drive +add-comment \
  --doc "https://example.larksuite.com/wiki/<WIKI_TOKEN>" \
  --selection-with-ellipsis "프로세스" \
  --content '[{"type":"text","text":"개발 단계를 더 자세히 보충해 주세요"}]'

# 텍스트, @사용자, 링크 요소 조합
lark-cli drive +add-comment \
  --doc "https://example.larksuite.com/docx/<DOC_ID>" \
  --selection-with-ellipsis "프로세스" \
  --content '[{"type":"text","text":"부탁: "},{"type":"mention_user","text":"ou_xxx"},{"type":"text","text":" 처리, 참고 "},{"type":"link","text":"https://example.com"}]'

# block_id를 알면 MCP를 건너뛰고 바로 부분 댓글 생성
lark-cli drive +add-comment \
  --doc "<DOCX_TOKEN>" \
  --block-id "<BLOCK_ID>" \
  --content '[{"type":"text","text":"댓글 내용"}]'

# 더 저수준의 네이티브 API가 필요하면 V2 프로토콜을 직접 호출할 수도 있다
lark-cli schema drive.file.comments.create_v2

lark-cli drive file.comments create_v2 \
  --params '{"file_token":"<DOC_TOKEN>"}' \
  --data '{"file_type":"docx","reply_elements":[{"type":"text","text":"전체 댓글 내용"}]}'

# 내부 호출 체인 미리 보기
lark-cli drive +add-comment \
  --doc "https://example.larksuite.com/docx/<DOC_ID>" \
  --selection-with-ellipsis "프로세스" \
  --content '[{"type":"text","text":"프로세스 설명을 보충해 주세요"}]' \
  --dry-run
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--doc` | 예 | 문서 URL / token, 또는 `doc`/`docx`로 해석되는 wiki URL. 원본 token은 기본적으로 `docx`로 처리한다. 구버전 `doc`은 URL이나 wiki 링크를 전달 |
| `--content` | 예 | `reply_elements` JSON 배열 문자열. 예: `'[{"type":"text","text":"텍스트"},{"type":"mention_user","text":"ou_xxx"},{"type":"link","text":"https://example.com"}]'` |
| `--full-comment` | 아니요 | 전체 댓글 생성을 명시. `--selection-with-ellipsis` / `--block-id`를 전달하지 않아도 기본으로 전체 댓글이 된다 |
| `--selection-with-ellipsis` | 부분 댓글일 때 둘 중 하나 | 대상 텍스트 위치 지정 표현식. 일반 텍스트 또는 `시작...끝`을 지원. `--block-id`와 상호 배타 |
| `--block-id` | 부분 댓글일 때 둘 중 하나 | 대상 블록 ID를 알면 직접 사용. `--selection-with-ellipsis`와 상호 배타 |

## 동작 설명

- **문서 내용을 미리 가져올 필요 없음**: `--selection-with-ellipsis`를 쓰면 shortcut이 내부에서 `locate-doc`을 자동 호출해 대상 텍스트 위치를 찾으므로, 먼저 `docs +fetch`를 호출해 문서를 가져올 필요가 없다.
- `--selection-with-ellipsis` / `--block-id`를 전달하지 않으면 shortcut은 기본으로 **전체 댓글**을 만든다. `--full-comment`를 명시적으로 전달해도 된다.
- 전체 댓글은 `docx`, 구버전 `doc` URL, 최종적으로 `doc`/`docx`로 해석되는 wiki URL을 지원한다.
- `--selection-with-ellipsis`나 `--block-id`를 전달하면 shortcut은 **부분 댓글(선택 영역 댓글)**을 만든다. 이 모드는 `docx`와 최종적으로 `docx`로 해석되는 wiki URL만 지원한다.
- `--content`는 구조화된 댓글 요소 배열을 받는다. `type`은 `text`, `mention_user`, `link`를 지원한다. 작성 편의를 위해 `mention_user` / `link` 요소는 사용자 ID나 링크 주소를 `text` 필드에 바로 넣을 수 있으며, shortcut이 OpenAPI에 필요한 필드로 변환한다.
- 부분 댓글이 `locate-doc`을 거칠 때는 내부적으로 `limit=10`을 고정 사용한다.
- `locate-doc`이 여러 곳에 일치하면 shortcut은 중단하고 `--selection-with-ellipsis`를 더 좁히라고 안내한다. 일치 순번을 수동 지정하는 것은 지원하지 않는다.
- 댓글을 쓰기 전에 OpenAPI 정의에 맞는 요청 본문을 자동 생성한다:
- 통합 API: `POST /new_comments`
- 통합 필드: `file_type` + `reply_elements`
- 전체 댓글: `anchor` 생략
- 부분 댓글: `anchor.block_id` 전달
- `--dry-run`은 호출 체인과 요청 본문을 미리 보기만 하며 실제로 쓰지 않는다.
- 더 저수준의 제어가 필요하면 `lark-cli schema drive.file.comments.create_v2` + `lark-cli drive file.comments create_v2`를 쓸 수 있다.

> [!CAUTION]
> 이것은 **쓰기 작업**이다 —— 실행 전에 반드시 사용자의 의도를 확인한다.

## 참고

- [lark-drive](../SKILL.md) -- Drive 전체 명령
- [lark-shared](../../lark-shared/SKILL.md) -- 인증과 전역 파라미터


# docs +media-insert (문서 끝에 이미지/파일 삽입)

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

"빈 block 생성 → 파일 업로드 → token 설정" 세 단계를 하나의 명령으로 합쳐, **문서 끝**에 로컬 이미지나 파일을 삽입한다.

## 명령

```bash
# 이미지 삽입(기본)
lark-cli docs +media-insert --doc doxcnXXX --file ./image.png

# doc은 docx URL 직접 전달 지원(document_id 자동 추출)
lark-cli docs +media-insert --doc "https://xxx.feishu.cn/docx/doxcnXXX" --file ./image.png

# 이전 단계가 create-doc이면 반환값의 doc_id를 우선 전달
# /wiki/... 형태의 doc_url을 docs +media-insert에 바로 전달하지 말 것
lark-cli docs +media-insert --doc doxcnReturnedByCreateDoc --file ./image.png

# 파일 삽입(이미지 아님)
lark-cli docs +media-insert --doc doxcnXXX --file ./spec.pdf --type file

# 이미지 정렬과 설명(caption)
lark-cli docs +media-insert --doc doxcnXXX --file ./arch.png --align center --caption "아키텍처도"
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--doc <id>` | 예 | 문서 ID 또는 docx URL(`/docx/<document_id>` 형태만 자동 추출 지원. **`/wiki/...` URL 자동 추출은 미지원**) |
| `--file <path>` | 예 | 로컬 파일 경로(파일이 20MB보다 크면 분할 업로드로 자동 전환) |
| `--type <type>` | 아니요 | `image`(기본값) 또는 `file` |
| `--align <align>` | 아니요 | 이미지 전용: `left` / `center`(기본값) / `right` |
| `--caption <text>` | 아니요 | 이미지 전용: 이미지 설명 |

> [!IMPORTANT]
> 이전 단계가 [`lark-doc-create`](lark-doc-create.md)이고 위키/지식 공간 상황에서 `/wiki/...` 형태의 `doc_url`이 반환되었다면, 이후 `docs +media-insert`를 호출할 때 이 `doc_url`을 바로 전달하지 말고 `doc_id`를 우선 전달하세요.

## 출력

명령이 성공하면 `document_id`, `block_id`, `file_token`, `file_name`, `type`을 담은 JSON을 출력한다.

> [!CAUTION]
> 이 작업은 **쓰기 작업**(문서 내용이 변경됨)입니다 — 실행 전에 반드시 사용자 의도를 확인하세요.

## 참고

- [lark-doc-fetch](lark-doc-fetch.md) — 문서 내용 가져오기(삽입 결과 확인과 미디어 token 추출에 사용 가능)
- [lark-shared](../../lark-shared/SKILL.md) — 인증과 전역 파라미터
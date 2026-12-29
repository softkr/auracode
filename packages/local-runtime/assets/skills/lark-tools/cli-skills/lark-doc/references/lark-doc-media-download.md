
# docs +media-download (문서 소재/화이트보드 썸네일 다운로드)

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

문서 안의 이미지/파일 소재(`file_token`)를 다운로드하거나 화이트보드 썸네일(`whiteboard_id`)을 다운로드한다. `--output`에 확장자가 없으면 응답의 `Content-Type`에 따라 확장자를 자동으로 붙인다.

## 선택 규칙

- 사용자가 "소재 다운로드"라고 명확히 말하면 `docs +media-download` 사용
- 사용자가 이미지나 파일 소재를 보거나 미리 보려는 것뿐이면 [`docs +media-preview`](lark-doc-media-preview.md) 우선 사용
- 대상이 화이트보드 / whiteboard / 화이트보드 썸네일이 분명하면 계속 `docs +media-download --type whiteboard` 사용. `+media-preview`는 화이트보드 미지원

## 명령

```bash
# 이미지/파일 소재 다운로드(기본 type=media)
lark-cli docs +media-download --token "Z1Fjxxxxxxxx" --output ./asset

# 출력 파일 이름 지정(확장자를 주면 자동으로 붙이지 않음)
lark-cli docs +media-download --token "Z1Fjxxxxxxxx" --output ./asset.png

# 화이트보드 썸네일 다운로드(whiteboard token)
lark-cli docs +media-download --type whiteboard --token "wbcnxxxxxxxx" --output ./whiteboard
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--token <token>` | 예 | 리소스 token: 소재는 `file_token`, 화이트보드는 `whiteboard_id` |
| `--output <path>` | 예 | 로컬 저장 경로. 확장자가 없으면 자동으로 붙임 |
| `--type <type>` | 아니요 | `media`(기본값) 또는 `whiteboard` |

## token은 어디서 얻나

- 문서 내용에서 추출하는 경우: `lark-doc-fetch`가 반환한 Markdown에 다음이 포함될 수 있다.
  - 이미지: `<image token="..." .../>`
  - 파일: `<file token="..." name="..."/>`
  - 화이트보드: `<whiteboard token="..."/>`

## 문제 해결

- 오류 반환 정보에 `HTTP 403`이 있고 대상이 이미지/파일 소재라면, [`docs +media-preview`](lark-doc-media-preview.md)를 호출해 내용을 먼저 미리 볼 수 있는지 확인해 보세요

## 참고

- [lark-doc-fetch](lark-doc-fetch.md) — 문서 내용 가져오기(token 추출용)
- [lark-doc-media-preview](lark-doc-media-preview.md) — 소재 미리보기
- [lark-shared](../../lark-shared/SKILL.md) — 인증과 전역 파라미터

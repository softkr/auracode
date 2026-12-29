
# docs +media-preview (문서 소재 미리보기)

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

문서 안의 이미지나 파일 소재(`file_token`)를 보거나 미리 볼 때 우선 사용한다. 이 명령은 나중에 열어 내용을 확인할 수 있도록 소재를 로컬 경로에 저장한다.

## 선택 규칙

- 사용자가 "소재 / 이미지 / 첨부 좀 보여 줘", "미리 보여 줘"라고 하면 `docs +media-preview` 우선 사용
- 사용자가 "다운로드"라고 명확히 말하면 [`docs +media-download`](lark-doc-media-download.md) 사용
- 대상이 화이트보드 / whiteboard / 화이트보드 썸네일이 분명하면 `+media-preview`를 쓰지 말고 `docs +media-download --type whiteboard` 사용

## 명령

```bash
# 이미지/파일 소재 미리보기
lark-cli docs +media-preview --token "Z1Fjxxxxxxxx" --output ./asset

# 출력 파일 이름 지정(확장자를 주면 자동으로 붙이지 않음)
lark-cli docs +media-preview --token "Z1Fjxxxxxxxx" --output ./asset.png
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--token <token>` | 예 | 소재 token, 즉 `file_token` |
| `--output <path>` | 예 | 로컬 저장 경로. 확장자가 없으면 자동으로 붙임 |

## token은 어디서 얻나

- 문서 내용에서 추출하는 경우: `lark-doc-fetch`가 반환한 Markdown에 다음이 포함될 수 있다.
  - 이미지: `<image token="..." .../>`
  - 파일: `<file token="..." name="..."/>`

## 참고

- [lark-doc-fetch](lark-doc-fetch.md) — 문서 내용 가져오기(token 추출용)
- [lark-doc-media-download](lark-doc-media-download.md) — 소재를 명시적으로 다운로드하거나 화이트보드 썸네일 다운로드
- [lark-shared](../../lark-shared/SKILL.md) — 인증과 전역 파라미터

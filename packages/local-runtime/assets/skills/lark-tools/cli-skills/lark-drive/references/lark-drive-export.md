
# drive +export

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

`doc` / `docx` / `sheet` / `bitable`을 로컬 파일로 내보낸다. 이 shortcut에는 제한 폴링이 내장되어 있다:

- 내보내기 작업이 폴링 시간 안에 완료되면 로컬 디렉터리에 바로 다운로드한다
- 폴링이 끝나도 완료되지 않으면 `ticket`, `ready=false`, `timed_out=true`, `next_command`를 반환한다
- 이후 결과를 계속 조회할 때는 `drive +task_result --scenario export`를 쓴다
- `file_token`을 얻은 뒤에는 `drive +export-download`를 쓴다

## 명령

```bash
# 새 버전 문서를 pdf로 내보내기. 기본으로 현재 디렉터리에 저장
lark-cli drive +export \
  --token "<DOCX_TOKEN>" \
  --doc-type docx \
  --file-extension pdf

# 구버전 문서를 docx로 내보내기
lark-cli drive +export \
  --token "<DOC_TOKEN>" \
  --doc-type doc \
  --file-extension docx

# docx를 markdown으로 내보내기
# 주의: markdown은 docx만 지원하며, 내부적으로 /open-apis/docs/v1/content 사용
lark-cli drive +export \
  --token "<DOCX_TOKEN>" \
  --doc-type docx \
  --file-extension markdown

# 스프레드시트를 xlsx로 내보내기
lark-cli drive +export \
  --token "<SHEET_TOKEN>" \
  --doc-type sheet \
  --file-extension xlsx \
  --output-dir ./exports

# 스프레드시트나 Base를 csv로 내보낼 때는 반드시 sub_id 전달
lark-cli drive +export \
  --token "<SHEET_OR_BITABLE_TOKEN>" \
  --doc-type "<sheet|bitable>" \
  --file-extension csv \
  --sub-id "<SUB_ID>" \
  --output-dir ./exports

# 기존 파일 덮어쓰기 허용
lark-cli drive +export \
  --token "<DOCX_TOKEN>" \
  --doc-type docx \
  --file-extension pdf \
  --overwrite
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--token` | 예 | 원본 문서 token |
| `--doc-type` | 예 | 원본 문서 유형: `doc` / `docx` / `sheet` / `bitable` |
| `--file-extension` | 예 | 내보내기 형식: `docx` / `pdf` / `xlsx` / `csv` / `markdown` |
| `--sub-id` | 조건부 필수 | `sheet` / `bitable`을 `csv`로 내보낼 때 필수 |
| `--output-dir` | 아니요 | 로컬 출력 디렉터리. 기본값은 현재 디렉터리 |
| `--overwrite` | 아니요 | 기존 파일 덮어쓰기 |

## 핵심 제약

- `markdown`은 `docx`만 지원한다
- `sheet` / `bitable`을 `csv`로 내보낼 때는 반드시 `--sub-id`를 붙여야 한다
- shortcut 내부의 제한 폴링은 고정이다: 5초 간격으로 최대 10회
- 폴링 시간 초과는 실패가 아니다. 이후 계속 조회할 수 있도록 `ticket`, `timed_out=true`, `next_command`를 반환한다

## 권장 이어서 실행 방법

```bash
# 1단계: 먼저 바로 내보내기 시도
lark-cli drive +export \
  --token "<DOCX_TOKEN>" \
  --doc-type docx \
  --file-extension pdf

# ready=false / timed_out=true가 반환되면 계속 조회
lark-cli drive +task_result \
  --scenario export \
  --ticket "<TICKET>" \
  --file-token "<DOCX_TOKEN>"

# file_token을 얻은 뒤 다운로드
lark-cli drive +export-download \
  --file-token "<EXPORTED_FILE_TOKEN>" \
  --output-dir ./exports
```

## 참고

- [lark-drive](../SKILL.md) -- Drive 전체 명령
- [lark-shared](../../lark-shared/SKILL.md) -- 인증과 전역 파라미터

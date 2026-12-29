
# drive +export-download

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

내보내기 작업 산출물의 `file_token`으로 로컬 파일을 다운로드한다. 보통 `drive +task_result --scenario export`와 함께 쓴다.

## 명령

```bash
# 서버가 반환한 파일 이름으로 현재 디렉터리에 다운로드
lark-cli drive +export-download \
  --file-token "<EXPORTED_FILE_TOKEN>"

# 지정 디렉터리에 다운로드
lark-cli drive +export-download \
  --file-token "<EXPORTED_FILE_TOKEN>" \
  --output-dir ./exports

# 로컬 파일 이름 지정
lark-cli drive +export-download \
  --file-token "<EXPORTED_FILE_TOKEN>" \
  --file-name "weekly-report.pdf" \
  --output-dir ./exports

# 덮어쓰기 허용
lark-cli drive +export-download \
  --file-token "<EXPORTED_FILE_TOKEN>" \
  --overwrite
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--file-token` | 예 | 내보내기 완료 후의 산출물 token |
| `--file-name` | 아니요 | 기본 파일 이름을 대체 |
| `--output-dir` | 아니요 | 로컬 출력 디렉터리. 기본값은 현재 디렉터리 |
| `--overwrite` | 아니요 | 기존 파일 덮어쓰기 |

## 사용 순서

1. `drive +export`로 내보내기 시작
2. `ticket` / `next_command`가 반환되면 `drive +task_result --scenario export --ticket <ticket> --file-token <source_token>`으로 계속 조회
3. `file_token`을 얻으면 `drive +export-download`로 다운로드

## 참고

- [lark-drive](../SKILL.md) -- Drive 전체 명령
- [lark-shared](../../lark-shared/SKILL.md) -- 인증과 전역 파라미터

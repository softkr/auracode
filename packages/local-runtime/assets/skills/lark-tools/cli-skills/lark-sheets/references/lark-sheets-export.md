
# sheets +export(시트 내보내기)

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

이 skill에 대응하는 shortcut: `lark-cli sheets +export`.

특징:

- 내보내기 작업을 만들고 완료될 때까지 폴링(기본 최대 약 30초)
- `xlsx` 또는 `csv` 내보내기 지원
- `--output-path`를 주면 바로 다운로드해 로컬에 저장하고, 없으면 후속 처리용 `file_token`을 출력

## 명령

```bash
# xlsx로 내보내 로컬에 저장
lark-cli sheets +export --url "https://example.larksuite.com/sheets/shtxxxxxxxx" \
  --file-extension xlsx --output-path "./report.xlsx"

# csv로 내보내기(sheet-id 지정 필수)
lark-cli sheets +export --spreadsheet-token "shtxxxxxxxx" \
  --file-extension csv --sheet-id "<sheetId>" --output-path "./report.csv"

# 다운로드하지 않고 file_token만 가져오기
lark-cli sheets +export --spreadsheet-token "shtxxxxxxxx" --file-extension xlsx

# 파라미터만 미리보기(요청을 보내지 않음)
lark-cli sheets +export --url "https://..." --file-extension xlsx --output-path "./report.xlsx" --dry-run
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--url <url>` | 아니요 | 스프레드시트 URL(`--spreadsheet-token`과 둘 중 하나. wiki URL 지원) |
| `--spreadsheet-token <token>` | 아니요 | 시트 token(`--url`과 둘 중 하나) |
| `--file-extension <ext>` | 예 | `xlsx` 또는 `csv` |
| `--sheet-id <id>` | 아니요 | 워크시트 ID(`csv`로 내보낼 때 필수. `xlsx`는 생략 가능) |
| `--output-path <path>` | 아니요 | 로컬 저장 경로. 지정하면 자동으로 다운로드해 저장 |
| `--dry-run` | 아니요 | 파라미터만 출력하고 요청은 실행하지 않음 |

## 출력

- `--output-path`를 준 경우: `file_path/file_name/file_size` 출력
- 그 외: `file_token/file_name/file_size` 출력

## 참고

- [lark-sheets-info](lark-sheets-info.md) — 먼저 `sheet_id` 확인
- [lark-shared](../../lark-shared/SKILL.md)

# sheets +write(셀 쓰기 / 덮어쓰기)

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

이 skill에 대응하는 shortcut: `lark-cli sheets +write`.

- `--values`는 반드시 2차원 배열 JSON이어야 함
- 크기 검증 내장: 최대 5000행, 행당 최대 100열
- `--sheet-id`를 전달했다면 `--range`에 `A1:D10`이나 `C2`를 쓸 수 있음
- `--range`에 `<sheetId>`나 시작 셀 하나만 주면 도구가 `--values` 크기에 맞춰 사각형 범위로 자동 확장한다

> [!CAUTION]
> 이것은 **쓰기 작업**입니다. 실행 전에 반드시 사용자 의도를 확인하세요. `--dry-run`으로 먼저 미리 볼 수 있습니다.

## 명령

```bash
# 사각형 영역 덮어쓰기
lark-cli sheets +write --spreadsheet-token "shtxxxxxxxx" \
  --range "<sheetId>!A1:B2" \
  --values '[["name","age"],["alice",18]]'

# --sheet-id가 있으면 상대 범위를 바로 지정 가능
lark-cli sheets +write --url "https://example.larksuite.com/sheets/shtxxxxxxxx" \
  --sheet-id "<sheetId>" --range "C2" \
  --values '[["hello"]]'

# sheetId만 지정: A1부터 시작해 values 크기에 맞춰 자동 확장
lark-cli sheets +write --url "https://example.larksuite.com/sheets/shtxxxxxxxx" \
  --range "<sheetId>" \
  --values '[["hello","world"]]'

# 파라미터만 미리보기(요청을 보내지 않음)
lark-cli sheets +write --spreadsheet-token "shtxxxxxxxx" --range "<sheetId>!A1:B2" \
  --values '[["name","age"],["alice",18]]' --dry-run
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--url <url>` | 아니요 | 스프레드시트 URL(`--spreadsheet-token`과 둘 중 하나. wiki URL 지원) |
| `--spreadsheet-token <token>` | 아니요 | 시트 token(`--url`과 둘 중 하나) |
| `--range <range>` | 아니요 | 쓰기 범위: `<sheetId>!A1:D10`, `A1:D10` / `C2`(`--sheet-id` 필요), 또는 `<sheetId>` |
| `--sheet-id <id>` | 아니요 | 워크시트 ID(`--range`를 주지 않을 때 적용) |
| `--values <json>` | 예 | 2차원 배열 JSON(쓸 값) |
| `--dry-run` | 아니요 | 파라미터만 출력하고 요청은 실행하지 않음 |

## 출력

JSON, 포함 항목:

- `updated_range/updated_rows/updated_columns/updated_cells`
- `revision`

## 참고

- [lark-sheets-read](lark-sheets-read.md) — 쓰기 전에 read로 범위를 검증할 수 있음
- [lark-shared](../../lark-shared/SKILL.md) — 인증과 전역 파라미터

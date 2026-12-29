
# sheets +replace(셀 바꾸기)

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

이 skill에 대응하는 shortcut: `lark-cli sheets +replace`.

지정한 범위에서 셀 내용을 찾아 바꾼다. 정규식, 대소문자 구분, 셀 전체 일치 등의 옵션을 지원한다.

> [!CAUTION]
> 이것은 **쓰기 작업**입니다. 실행 전에 반드시 사용자 의도를 확인하세요. `--dry-run`으로 먼저 미리 볼 수 있습니다.

## 명령

```bash
# 단순 바꾸기
lark-cli sheets +replace --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --find "hello" --replacement "world"

# 범위 지정 + 대소문자 구분
lark-cli sheets +replace --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --range "A1:C5" \
  --find "Hello" --replacement "World" --match-case

# 정규식 바꾸기
lark-cli sheets +replace --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --find "\\d{4}-\\d{2}-\\d{2}" \
  --replacement "DATE" --search-by-regex

# 미리보기만
lark-cli sheets +replace --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --find "old" --replacement "new" --dry-run
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--url <url>` | 아니요 | 스프레드시트 URL(`--spreadsheet-token`과 둘 중 하나) |
| `--spreadsheet-token <token>` | 아니요 | 시트 token(`--url`과 둘 중 하나) |
| `--sheet-id <id>` | 예 | 워크시트 ID |
| `--find <text>` | 예 | 검색 텍스트(`--search-by-regex`를 켜면 정규식) |
| `--replacement <text>` | 예 | 바꿀 텍스트 |
| `--range <range>` | 아니요 | 검색 범위(전달하지 않으면 워크시트 전체 검색) |
| `--match-case` | 아니요 | 대소문자 구분 |
| `--match-entire-cell` | 아니요 | 셀 전체 일치 |
| `--search-by-regex` | 아니요 | 정규식으로 검색 |
| `--include-formulas` | 아니요 | 수식 안에서 검색 |
| `--dry-run` | 아니요 | 파라미터만 출력하고 요청은 실행하지 않음 |

## 출력

JSON, `replace_result`를 포함:

- `matched_cells`: 일치한 비수식 셀 목록
- `matched_formula_cells`: 일치한 수식 셀 목록
- `rows_count`: 일치 항목이 있는 행 수

## 참고

- [lark-sheets-find](lark-sheets-find.md) — 셀 찾기(조회만, 수정하지 않음)
- [lark-shared](../../lark-shared/SKILL.md) — 인증과 전역 파라미터

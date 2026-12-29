
# sheets +find(셀 찾기)

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.
> **범위 설명:** `sheets +find`는 클라우드 공간 검색이 아니며, 알고 있는 하나의 spreadsheet 안에서만 셀 내용을 찾습니다. 대상 spreadsheet가 어느 것인지 아직 모르면 먼저 [`lark-doc`](../../lark-doc/SKILL.md)의 `docs +search`로 파일을 찾으세요. `docs +search` 결과에는 `SHEET` 타입이 바로 반환되며, 그 뒤에 `sheets +info` / `sheets +find`로 돌아옵니다.

이 skill에 대응하는 shortcut: `lark-cli sheets +find`.

특징:

- `--sheet-id` 필수(먼저 `sheets +info`로 확인하는 것을 권장)
- `--range`에는 전체 범위를 쓸 수 있음(예: `<sheetId>!A1:D200`)
- `--sheet-id`를 전달했다면 `--range`에 `A1:D200`이나 `C2`만 써도 됨
- 기본적으로 **대소문자를 구분**. `--ignore-case`를 붙이면 구분하지 않음
- 선택적으로 `--search-by-regex`로 정규식 매칭

## 명령

```bash
# 지정한 범위에서 찾기(기본 대소문자 구분)
lark-cli sheets +find --url "https://example.larksuite.com/sheets/shtxxxxxxxx" \
  --sheet-id "<sheetId>" --find "김민수" --range "A1:H200"

# 대소문자 구분 안 함
lark-cli sheets +find --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --find "창고 관리 매출 보고서" --range "H1:H500" --ignore-case

# 정규식 검색
lark-cli sheets +find --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --find "창고 관리 매출 보고서" --range "H1:H500" --search-by-regex

# 파라미터만 미리보기(요청을 보내지 않음)
lark-cli sheets +find --url "https://..." --sheet-id "<sheetId>" --find "xxx" --dry-run
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--url <url>` | 아니요 | 스프레드시트 URL(`--spreadsheet-token`과 둘 중 하나. wiki URL 지원) |
| `--spreadsheet-token <token>` | 아니요 | 시트 token(`--url`과 둘 중 하나) |
| `--sheet-id <id>` | 예 | 워크시트 ID(`+info`로 확인) |
| `--find <text>` | 예 | 찾을 내용(문자열 또는 정규식) |
| `--range <range>` | 아니요 | 범위(예: `<sheetId>!A1:D200`, 또는 `--sheet-id`와 함께 `A1:D200` / `C2`). 생략하면 워크시트 전체 검색 |
| `--ignore-case` | 아니요 | 대소문자 구분 안 함(기본은 구분) |
| `--match-entire-cell` | 아니요 | 셀 전체 일치 |
| `--search-by-regex` | 아니요 | 정규식 사용 |
| `--include-formulas` | 아니요 | 수식 검색 |
| `--dry-run` | 아니요 | 파라미터만 출력하고 요청은 실행하지 않음 |

## 출력

JSON, 포함 항목:

- `matched_cells`
- `matched_formula_cells`
- `rows_count`

## 참고

- [lark-sheets-info](lark-sheets-info.md)
- [lark-shared](../../lark-shared/SKILL.md)

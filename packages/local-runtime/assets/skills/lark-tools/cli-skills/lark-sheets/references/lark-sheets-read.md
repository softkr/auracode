
# sheets +read(셀 읽기)

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

이 skill에 대응하는 shortcut: `lark-cli sheets +read`.

내장 기능:

- `--url` / `--spreadsheet-token` 중 하나 지원(URL은 wiki 지원. 붙여 넣을 때 섞인 공백/따옴표/백틱 허용)
- `--sheet-id`를 전달했다면 `--range`에 `A1:D10`이나 `C2`를 쓸 수 있음
- 셀 리치 텍스트 segment 배열을 일반 텍스트로 평탄화해 출력 중복 감소
- 기본 최대 200행 반환(초과하면 `truncated=true`)

## 명령

```bash
# 지정한 범위 읽기(권장)
lark-cli sheets +read --url "https://example.larksuite.com/sheets/shtxxxxxxxx" \
  --range "<sheetId>!A1:H20"

# --sheet-id와 함께 쓰면 상대 범위나 단일 셀을 바로 지정 가능
lark-cli sheets +read --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --range "C2"

# 워크시트만 지정(A1:D10 없이)하면 워크시트 전체를 읽음(200행 절단은 적용)
lark-cli sheets +read --spreadsheet-token "shtxxxxxxxx" --range "<sheetId>"

# range 미지정: --sheet-id에 해당하는 워크시트를 읽고, 그것도 없으면 첫 번째 워크시트를 읽음
lark-cli sheets +read --spreadsheet-token "shtxxxxxxxx" --sheet-id "<sheetId>"

# 값 렌더링 방식 제어
lark-cli sheets +read --url "https://..." --range "<sheetId>!A1:D10" --value-render-option Formula

# 파라미터만 미리보기(요청을 보내지 않음)
lark-cli sheets +read --url "https://..." --range "<sheetId>!A1:D10" --dry-run
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--url <url>` | 아니요 | 스프레드시트 URL(`--spreadsheet-token`과 둘 중 하나. wiki URL 지원) |
| `--spreadsheet-token <token>` | 아니요 | 시트 token(`--url`과 둘 중 하나) |
| `--range <range>` | 아니요 | 읽기 범위: `<sheetId>!A1:D10`, `A1:D10` / `C2`(`--sheet-id` 필요), 또는 `<sheetId>` |
| `--sheet-id <id>` | 아니요 | 워크시트 ID(`--range`를 주지 않을 때 적용) |
| `--value-render-option <opt>` | 아니요 | `ToString`(기본값) / `FormattedValue` / `Formula` / `UnformattedValue` |
| `--dry-run` | 아니요 | 파라미터만 출력하고 요청은 실행하지 않음 |

## 출력

JSON, 포함 항목:

- `range`: 서버가 실제로 읽은 범위
- `values`: 2차원 배열(리치 텍스트 평탄화 완료)
- `truncated/total_rows`: 행 수가 200을 넘을 때 나타남

## 참고

- [lark-sheets-info](lark-sheets-info.md) — 먼저 `sheet_id` 확인
- [lark-shared](../../lark-shared/SKILL.md) — 인증과 전역 파라미터

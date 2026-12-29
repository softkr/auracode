
# sheets +set-style(셀 스타일 설정)

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

이 skill에 대응하는 shortcut: `lark-cli sheets +set-style`.

지정한 범위의 셀에 스타일(글꼴, 색상, 정렬, 테두리 등)을 설정한다.

> [!CAUTION]
> 이것은 **쓰기 작업**입니다. 실행 전에 반드시 사용자 의도를 확인하세요. `--dry-run`으로 먼저 미리 볼 수 있습니다.

## 명령

```bash
# 굵게 + 빨간 배경 설정
lark-cli sheets +set-style --spreadsheet-token "shtxxxxxxxx" \
  --range "<sheetId>!A1:C3" \
  --style '{"font":{"bold":true},"backColor":"#ff0000"}'

# --sheet-id 사용 + 가운데 정렬
lark-cli sheets +set-style --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --range "A1:D1" \
  --style '{"hAlign":1,"vAlign":1,"font":{"bold":true,"font_size":"12pt/1.5"}}'

# 서식 지우기
lark-cli sheets +set-style --spreadsheet-token "shtxxxxxxxx" \
  --range "<sheetId>!A1:Z100" --style '{"clean":true}'

# 미리보기만
lark-cli sheets +set-style --spreadsheet-token "shtxxxxxxxx" \
  --range "<sheetId>!A1:B2" --style '{"foreColor":"#0000ff"}' --dry-run
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--url <url>` | 아니요 | 스프레드시트 URL(`--spreadsheet-token`과 둘 중 하나) |
| `--spreadsheet-token <token>` | 아니요 | 시트 token(`--url`과 둘 중 하나) |
| `--range <range>` | 예 | 셀 범위(`<sheetId>!A1:B2`, 또는 `--sheet-id`와 함께) |
| `--sheet-id <id>` | 아니요 | 워크시트 ID(상대 범위용) |
| `--style <json>` | 예 | 스타일 JSON 객체 |
| `--dry-run` | 아니요 | 파라미터만 출력하고 요청은 실행하지 않음 |

### style JSON 필드

| 필드 | 유형 | 설명 |
|------|------|------|
| `font.bold` | bool | 굵게 |
| `font.italic` | bool | 기울임 |
| `font.font_size` | string | 글자 크기, 예: `"12pt/1.5"` |
| `font.clean` | bool | 글꼴 서식 지우기 |
| `textDecoration` | int | 0=없음, 1=밑줄, 2=취소선, 3=둘 다 |
| `formatter` | string | 숫자 서식 |
| `hAlign` | int | 가로 정렬: 0=왼쪽, 1=가운데, 2=오른쪽 |
| `vAlign` | int | 세로 정렬: 0=위, 1=가운데, 2=아래 |
| `foreColor` | string | 글자 색(hex, 예: `"#000000"`) |
| `backColor` | string | 배경색(hex) |
| `borderType` | string | 테두리: FULL_BORDER, OUTER_BORDER, INNER_BORDER, NO_BORDER 등 |
| `borderColor` | string | 테두리 색(hex) |
| `clean` | bool | 모든 서식 지우기 |

## 출력

JSON, `updates`(updatedRange, updatedRows, updatedColumns, updatedCells, revision)를 포함.

## 참고

- [lark-sheets-batch-set-style](lark-sheets-batch-set-style.md) — 스타일 일괄 설정
- [lark-shared](../../lark-shared/SKILL.md) — 인증과 전역 파라미터

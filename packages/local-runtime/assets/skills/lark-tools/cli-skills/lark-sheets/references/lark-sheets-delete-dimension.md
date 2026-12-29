
# sheets +delete-dimension(행/열 삭제)

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

이 skill에 대응하는 shortcut: `lark-cli sheets +delete-dimension`.

지정한 범위의 행이나 열을 삭제하며, 기존 데이터는 위나 왼쪽으로 이동한다.

> [!CAUTION]
> 이것은 **파괴적인 쓰기 작업**입니다. 삭제한 데이터는 복구할 수 없습니다. 실행 전에 반드시 사용자 의도를 확인하고, `--dry-run`으로 먼저 미리 보는 것을 권장합니다.

## 명령

```bash
# 3-7행 삭제(1-indexed, 양 끝 포함)
lark-cli sheets +delete-dimension --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --dimension ROWS --start-index 3 --end-index 7

# 5-8열 삭제
lark-cli sheets +delete-dimension --url "https://example.larksuite.com/sheets/shtxxxxxxxx" \
  --sheet-id "<sheetId>" --dimension COLUMNS --start-index 5 --end-index 8

# 파라미터만 미리보기
lark-cli sheets +delete-dimension --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --dimension ROWS --start-index 3 --end-index 7 --dry-run
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--url <url>` | 아니요 | 스프레드시트 URL(`--spreadsheet-token`과 둘 중 하나) |
| `--spreadsheet-token <token>` | 아니요 | 시트 token(`--url`과 둘 중 하나) |
| `--sheet-id <id>` | 예 | 워크시트 ID |
| `--dimension <ROWS\|COLUMNS>` | 예 | 작업 방향: `ROWS` 또는 `COLUMNS` |
| `--start-index <n>` | 예 | 시작 위치(**1-indexed**, 포함) |
| `--end-index <n>` | 예 | 끝 위치(**1-indexed**, 포함) |
| `--dry-run` | 아니요 | 파라미터만 출력하고 요청은 실행하지 않음 |

## 출력

JSON, 포함 항목:

- `delCount`: 실제로 삭제된 행/열 수
- `majorDimension`: `ROWS` 또는 `COLUMNS`

## 참고

- [lark-sheets-add-dimension](lark-sheets-add-dimension.md) — 행/열 추가
- [lark-sheets-insert-dimension](lark-sheets-insert-dimension.md) — 행/열 삽입
- [lark-sheets-info](lark-sheets-info.md) — 현재 행/열 수 확인
- [lark-shared](../../lark-shared/SKILL.md) — 인증과 전역 파라미터

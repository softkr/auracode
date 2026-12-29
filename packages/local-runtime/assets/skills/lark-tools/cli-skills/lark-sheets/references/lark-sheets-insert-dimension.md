
# sheets +insert-dimension(행/열 삽입)

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

이 skill에 대응하는 shortcut: `lark-cli sheets +insert-dimension`.

지정한 위치에 빈 행이나 빈 열을 삽입하며, 기존 데이터는 아래나 오른쪽으로 이동한다. 인접 행/열의 스타일 상속을 지원한다.

> [!CAUTION]
> 이것은 **쓰기 작업**입니다. 실행 전에 반드시 사용자 의도를 확인하세요. `--dry-run`으로 먼저 미리 볼 수 있습니다.

## 명령

```bash
# 3행 앞에 빈 행 4개 삽입(0-indexed, 삽입 위치 3~7, 7은 제외)
lark-cli sheets +insert-dimension --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --dimension ROWS --start-index 3 --end-index 7

# 열을 삽입하고 앞쪽 열의 스타일 상속
lark-cli sheets +insert-dimension --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --dimension COLUMNS --start-index 2 --end-index 4 \
  --inherit-style BEFORE

# 파라미터만 미리보기
lark-cli sheets +insert-dimension --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --dimension ROWS --start-index 0 --end-index 2 --dry-run
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--url <url>` | 아니요 | 스프레드시트 URL(`--spreadsheet-token`과 둘 중 하나) |
| `--spreadsheet-token <token>` | 아니요 | 시트 token(`--url`과 둘 중 하나) |
| `--sheet-id <id>` | 예 | 워크시트 ID |
| `--dimension <ROWS\|COLUMNS>` | 예 | 작업 방향: `ROWS` 또는 `COLUMNS` |
| `--start-index <n>` | 예 | 시작 위치(0-indexed) |
| `--end-index <n>` | 예 | 끝 위치(0-indexed, 미포함. 삽입 개수 = end - start) |
| `--inherit-style <BEFORE\|AFTER>` | 아니요 | 스타일 상속 방향: `BEFORE`는 앞쪽, `AFTER`는 뒤쪽을 상속. 전달하지 않으면 빈 스타일 |
| `--dry-run` | 아니요 | 파라미터만 출력하고 요청은 실행하지 않음 |

## 출력

JSON(성공하면 `data`는 빈 객체 `{}`).

## 참고

- [lark-sheets-add-dimension](lark-sheets-add-dimension.md) — 끝에 행/열 추가
- [lark-sheets-delete-dimension](lark-sheets-delete-dimension.md) — 행/열 삭제
- [lark-shared](../../lark-shared/SKILL.md) — 인증과 전역 파라미터

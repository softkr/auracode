
# sheets +move-dimension(행/열 이동)

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

이 skill에 대응하는 shortcut: `lark-cli sheets +move-dimension`.

지정한 범위의 행/열을 목표 위치로 이동한다. 이동한 뒤 원래 목표 위치에 있던 행/열은 그만큼 오른쪽이나 아래로 밀린다.

> [!CAUTION]
> 이것은 **쓰기 작업**입니다. 실행 전에 반드시 사용자 의도를 확인하세요. `--dry-run`으로 먼저 미리 볼 수 있습니다.

## 명령

```bash
# 0-1행을 4행 위치로 이동
lark-cli sheets +move-dimension --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --dimension ROWS \
  --start-index 0 --end-index 1 --destination-index 4

# 2열을 0열 위치로 이동
lark-cli sheets +move-dimension --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --dimension COLUMNS \
  --start-index 2 --end-index 2 --destination-index 0

# 파라미터만 미리보기
lark-cli sheets +move-dimension --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --dimension ROWS \
  --start-index 0 --end-index 1 --destination-index 4 --dry-run
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--url <url>` | 아니요 | 스프레드시트 URL(`--spreadsheet-token`과 둘 중 하나) |
| `--spreadsheet-token <token>` | 아니요 | 시트 token(`--url`과 둘 중 하나) |
| `--sheet-id <id>` | 예 | 워크시트 ID |
| `--dimension <ROWS\|COLUMNS>` | 예 | 작업 방향: `ROWS` 또는 `COLUMNS` |
| `--start-index <n>` | 예 | 원본 시작 위치(0-indexed) |
| `--end-index <n>` | 예 | 원본 끝 위치(0-indexed, 포함) |
| `--destination-index <n>` | 예 | 목표 위치(0-indexed) |
| `--dry-run` | 아니요 | 파라미터만 출력하고 요청은 실행하지 않음 |

## 출력

JSON(성공하면 `data`는 빈 객체 `{}`).

## 참고

- [lark-sheets-info](lark-sheets-info.md) — 현재 행/열 수 확인
- [lark-shared](../../lark-shared/SKILL.md) — 인증과 전역 파라미터


# sheets +update-dimension(행/열 속성 업데이트)

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

이 skill에 대응하는 shortcut: `lark-cli sheets +update-dimension`.

지정한 범위의 행/열 속성을 업데이트한다. 표시/숨김 상태와 행 높이/열 너비를 설정할 수 있다.

> [!CAUTION]
> 이것은 **쓰기 작업**입니다. 실행 전에 반드시 사용자 의도를 확인하세요. `--dry-run`으로 먼저 미리 볼 수 있습니다.

## 명령

```bash
# 1-3행 숨기기
lark-cli sheets +update-dimension --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --dimension ROWS --start-index 1 --end-index 3 \
  --visible=false

# 1-5열의 열 너비를 120px로 설정
lark-cli sheets +update-dimension --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --dimension COLUMNS --start-index 1 --end-index 5 \
  --fixed-size 120

# 표시 + 행 높이를 동시에 설정
lark-cli sheets +update-dimension --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --dimension ROWS --start-index 1 --end-index 10 \
  --visible=true --fixed-size 50

# 파라미터만 미리보기
lark-cli sheets +update-dimension --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --dimension ROWS --start-index 1 --end-index 3 \
  --visible=true --dry-run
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
| `--visible <true\|false>` | 아니요 | `true` 표시 / `false` 숨김(`--fixed-size`와 둘 중 하나 이상 전달해야 함) |
| `--fixed-size <px>` | 아니요 | 행 높이 또는 열 너비(픽셀)(`--visible`과 둘 중 하나 이상 전달해야 함) |
| `--dry-run` | 아니요 | 파라미터만 출력하고 요청은 실행하지 않음 |

> **주의**: `--visible`은 bool flag이므로 값을 줄 때는 `--visible=true` 또는 `--visible=false` 형식을 사용하세요.

## 출력

JSON(성공하면 `data`는 빈 객체 `{}`).

## 참고

- [lark-sheets-info](lark-sheets-info.md) — 현재 행/열 속성 확인
- [lark-shared](../../lark-shared/SKILL.md) — 인증과 전역 파라미터

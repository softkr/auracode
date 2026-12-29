
# sheets +add-dimension(행/열 추가)

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

이 skill에 대응하는 shortcut: `lark-cli sheets +add-dimension`.

워크시트 끝에 빈 행이나 빈 열을 추가하며 기존 데이터에는 영향이 없다.

> [!CAUTION]
> 이것은 **쓰기 작업**입니다. 실행 전에 반드시 사용자 의도를 확인하세요. `--dry-run`으로 먼저 미리 볼 수 있습니다.

## 명령

```bash
# 끝에 10행 추가
lark-cli sheets +add-dimension --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --dimension ROWS --length 10

# 끝에 3열 추가
lark-cli sheets +add-dimension --url "https://example.larksuite.com/sheets/shtxxxxxxxx" \
  --sheet-id "<sheetId>" --dimension COLUMNS --length 3

# 파라미터만 미리보기(요청을 보내지 않음)
lark-cli sheets +add-dimension --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --dimension ROWS --length 5 --dry-run
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--url <url>` | 아니요 | 스프레드시트 URL(`--spreadsheet-token`과 둘 중 하나) |
| `--spreadsheet-token <token>` | 아니요 | 시트 token(`--url`과 둘 중 하나) |
| `--sheet-id <id>` | 예 | 워크시트 ID |
| `--dimension <ROWS\|COLUMNS>` | 예 | 작업 방향: `ROWS` 또는 `COLUMNS` |
| `--length <n>` | 예 | 추가할 개수(1-5000) |
| `--dry-run` | 아니요 | 파라미터만 출력하고 요청은 실행하지 않음 |

## 출력

JSON, 포함 항목:

- `addCount`: 실제로 추가된 행/열 수
- `majorDimension`: `ROWS` 또는 `COLUMNS`

## 참고

- [lark-sheets-info](lark-sheets-info.md) — 현재 행/열 수 확인
- [lark-sheets-delete-dimension](lark-sheets-delete-dimension.md) — 행/열 삭제
- [lark-shared](../../lark-shared/SKILL.md) — 인증과 전역 파라미터

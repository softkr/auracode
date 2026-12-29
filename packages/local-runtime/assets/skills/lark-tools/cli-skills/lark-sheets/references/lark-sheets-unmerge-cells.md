
# sheets +unmerge-cells(셀 병합 해제)

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

이 skill에 대응하는 shortcut: `lark-cli sheets +unmerge-cells`.

지정한 범위 안의 병합된 셀을 해제한다.

> [!CAUTION]
> 이것은 **쓰기 작업**입니다. 실행 전에 반드시 사용자 의도를 확인하세요. `--dry-run`으로 먼저 미리 볼 수 있습니다.

## 명령

```bash
# A1:B2 범위의 병합 셀 해제
lark-cli sheets +unmerge-cells --spreadsheet-token "shtxxxxxxxx" \
  --range "<sheetId>!A1:B2"

# --sheet-id와 함께 사용
lark-cli sheets +unmerge-cells --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --range "A1:B2"

# 미리보기만
lark-cli sheets +unmerge-cells --spreadsheet-token "shtxxxxxxxx" \
  --range "<sheetId>!A1:B2" --dry-run
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--url <url>` | 아니요 | 스프레드시트 URL(`--spreadsheet-token`과 둘 중 하나) |
| `--spreadsheet-token <token>` | 아니요 | 시트 token(`--url`과 둘 중 하나) |
| `--range <range>` | 예 | 셀 범위(`<sheetId>!A1:B2`, 또는 `--sheet-id`와 함께 `A1:B2`) |
| `--sheet-id <id>` | 아니요 | 워크시트 ID(상대 범위용) |
| `--dry-run` | 아니요 | 파라미터만 출력하고 요청은 실행하지 않음 |

## 출력

JSON, `spreadsheetToken`을 포함.

## 참고

- [lark-sheets-merge-cells](lark-sheets-merge-cells.md) — 셀 병합
- [lark-shared](../../lark-shared/SKILL.md) — 인증과 전역 파라미터

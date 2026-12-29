
# sheets +merge-cells(셀 병합)

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

이 skill에 대응하는 shortcut: `lark-cli sheets +merge-cells`.

지정한 범위의 셀을 병합한다. 전체 병합, 행 단위 병합, 열 단위 병합 세 가지 모드를 지원한다.

> [!CAUTION]
> 이것은 **쓰기 작업**입니다. 실행 전에 반드시 사용자 의도를 확인하세요. `--dry-run`으로 먼저 미리 볼 수 있습니다.

## 명령

```bash
# A1:B2 전체 병합
lark-cli sheets +merge-cells --spreadsheet-token "shtxxxxxxxx" \
  --range "<sheetId>!A1:B2" --merge-type MERGE_ALL

# 행 단위 병합, --sheet-id와 함께 사용
lark-cli sheets +merge-cells --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --range "A1:D4" --merge-type MERGE_ROWS

# 미리보기만
lark-cli sheets +merge-cells --spreadsheet-token "shtxxxxxxxx" \
  --range "<sheetId>!A1:B2" --merge-type MERGE_ALL --dry-run
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--url <url>` | 아니요 | 스프레드시트 URL(`--spreadsheet-token`과 둘 중 하나) |
| `--spreadsheet-token <token>` | 아니요 | 시트 token(`--url`과 둘 중 하나) |
| `--range <range>` | 예 | 셀 범위(`<sheetId>!A1:B2`, 또는 `--sheet-id`와 함께 `A1:B2`) |
| `--sheet-id <id>` | 아니요 | 워크시트 ID(상대 범위용) |
| `--merge-type <type>` | 예 | 병합 방식: `MERGE_ALL`(전체 병합), `MERGE_ROWS`(행 단위), `MERGE_COLUMNS`(열 단위) |
| `--dry-run` | 아니요 | 파라미터만 출력하고 요청은 실행하지 않음 |

## 출력

JSON, `spreadsheetToken`을 포함.

## 참고

- [lark-sheets-unmerge-cells](lark-sheets-unmerge-cells.md) — 셀 병합 해제
- [lark-shared](../../lark-shared/SKILL.md) — 인증과 전역 파라미터

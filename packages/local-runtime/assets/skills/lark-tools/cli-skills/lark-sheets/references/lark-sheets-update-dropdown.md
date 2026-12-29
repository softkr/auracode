
# sheets +update-dropdown(드롭다운 목록 업데이트)

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

이 skill에 대응하는 shortcut: `lark-cli sheets +update-dropdown`.

기존 드롭다운 목록의 옵션, 색상 등의 설정을 업데이트한다. 여러 범위를 동시에 업데이트할 수 있다.

> [!CAUTION]
> 이것은 **쓰기 작업**입니다. 실행 전에 반드시 사용자 의도를 확인하세요. `--dry-run`으로 먼저 미리 볼 수 있습니다.

## 명령

```bash
lark-cli sheets +update-dropdown --url "https://example.larksuite.com/sheets/shtxxxxxxxx" \
  --sheet-id "<sheetId>" \
  --ranges '["<sheetId>!A1:A100", "<sheetId>!C1:C100"]' \
  --condition-values '["새 옵션1", "새 옵션2", "새 옵션3"]'

# 다중 선택 + 색상 표시로 업데이트
lark-cli sheets +update-dropdown --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" \
  --ranges '["<sheetId>!A1:A100"]' \
  --condition-values '["옵션A", "옵션B"]' \
  --multiple --highlight --colors '["#1FB6C1", "#F006C2"]'
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--url` | 아니요 | 스프레드시트 URL(`--spreadsheet-token`과 둘 중 하나) |
| `--spreadsheet-token` | 아니요 | 시트 token |
| `--sheet-id` | 예 | 워크시트 ID |
| `--ranges` | 예 | 범위 JSON 배열(예: `'["sheetId!A1:A100"]'`) |
| `--condition-values` | 예 | 새 드롭다운 옵션, JSON 배열 |
| `--multiple` | 아니요 | 다중 선택 여부, 기본값 false |
| `--highlight` | 아니요 | 색상 표시 여부, 기본값 false |
| `--colors` | 아니요 | RGB 색상 JSON 배열, `--condition-values`와 일대일 대응해야 함 |
| `--dry-run` | 아니요 | 파라미터만 출력하고 요청은 실행하지 않음 |

## 출력

JSON, `spreadsheetToken`, `sheetId`, `dataValidation`(옵션 값과 색상 매핑)을 포함.

## 참고

- [lark-sheets-set-dropdown](lark-sheets-set-dropdown.md) — 드롭다운 목록 설정
- [lark-sheets-get-dropdown](lark-sheets-get-dropdown.md) — 드롭다운 목록 조회
- [lark-sheets-delete-dropdown](lark-sheets-delete-dropdown.md) — 드롭다운 목록 삭제

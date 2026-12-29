
# sheets +get-dropdown(드롭다운 목록 조회)

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

이 skill에 대응하는 shortcut: `lark-cli sheets +get-dropdown`.

지정한 범위에 설정된 드롭다운 목록을 조회한다. 옵션 값, 다중 선택 여부, 색상 매핑 등이 포함된다.

## 명령

```bash
lark-cli sheets +get-dropdown --url "https://example.larksuite.com/sheets/shtxxxxxxxx" \
  --range "<sheetId>!A2:A100"

lark-cli sheets +get-dropdown --spreadsheet-token "shtxxxxxxxx" \
  --range "<sheetId>!A2:A100"
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--url` | 아니요 | 스프레드시트 URL(`--spreadsheet-token`과 둘 중 하나) |
| `--spreadsheet-token` | 아니요 | 시트 token |
| `--range` | 예 | 범위(예: `<sheetId>!A2:A100`) |
| `--dry-run` | 아니요 | 파라미터만 출력하고 요청은 실행하지 않음 |

## 출력

JSON, 포함 항목:

- `dataValidations[].conditionValues` — 드롭다운 옵션 목록
- `dataValidations[].ranges` — 적용 범위
- `dataValidations[].options.multipleValues` — 다중 선택 여부
- `dataValidations[].options.highlightValidData` — 색상 표시 여부
- `dataValidations[].options.colorValueMap` — 옵션 색상 매핑

## 참고

- [lark-sheets-set-dropdown](lark-sheets-set-dropdown.md) — 드롭다운 목록 설정
- [lark-sheets-update-dropdown](lark-sheets-update-dropdown.md) — 드롭다운 목록 업데이트
- [lark-sheets-delete-dropdown](lark-sheets-delete-dropdown.md) — 드롭다운 목록 삭제

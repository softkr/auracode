
# sheets +set-dropdown(드롭다운 목록 설정)

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

이 skill에 대응하는 shortcut: `lark-cli sheets +set-dropdown`.

지정한 범위의 셀에 드롭다운 옵션을 설정한다. **`multipleValue` 형식으로 데이터를 쓰기 위한 선행 단계다**. 드롭다운 옵션이 설정되지 않은 셀에 `multipleValue`를 쓰면 일반 텍스트가 된다.

> [!CAUTION]
> 이것은 **쓰기 작업**입니다. 실행 전에 반드시 사용자 의도를 확인하세요. `--dry-run`으로 먼저 미리 볼 수 있습니다.

## 명령

```bash
# 기본: 단일 선택 드롭다운 설정
lark-cli sheets +set-dropdown --url "https://example.larksuite.com/sheets/shtxxxxxxxx" \
  --range "<sheetId>!A2:A100" --condition-values '["옵션1", "옵션2", "옵션3"]'

# 다중 선택 + 색상 강조
lark-cli sheets +set-dropdown --spreadsheet-token "shtxxxxxxxx" \
  --range "<sheetId>!A2:A100" --condition-values '["옵션1", "옵션2", "옵션3"]' \
  --multiple --highlight --colors '["#1FB6C1", "#F006C2", "#FB16C3"]'

# 파라미터만 미리보기(요청을 보내지 않음)
lark-cli sheets +set-dropdown --url "https://..." --range "..." --condition-values '...' --dry-run
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--url` | 아니요 | 스프레드시트 URL(`--spreadsheet-token`과 둘 중 하나) |
| `--spreadsheet-token` | 아니요 | 시트 token |
| `--range` | 예 | 범위(예: `<sheetId>!A2:A100`), 한 번에 최대 5000행 x 100열 |
| `--condition-values` | 예 | 드롭다운 옵션 JSON 배열(예: `'["옵션1","옵션2"]'`), 최대 500개, 각 ≤100자, 쉼표 포함 불가 |
| `--multiple` | 아니요 | 다중 선택 여부, 기본값 false |
| `--highlight` | 아니요 | 색상 표시 여부, 기본값 false |
| `--colors` | 아니요 | RGB 16진수 색상 JSON 배열, `--condition-values`와 일대일 대응해야 함(`--highlight` 사용 시 필수) |
| `--dry-run` | 아니요 | 파라미터만 출력하고 요청은 실행하지 않음 |

## 출력

JSON, `code`(0=성공)와 `msg`를 포함.

## 일반적인 절차

```bash
# 1. 먼저 드롭다운 옵션 설정
lark-cli sheets +set-dropdown --url "<url>" \
  --range "<sheetId>!J2:J100" --condition-values '["옵션1","옵션2"]' --multiple

# 2. 이어서 multipleValue로 쓰기
lark-cli sheets +write --url "<url>" --sheet-id "<sheetId>" --range "J2" \
  --values '[[{"type":"multipleValue","values":["옵션1","옵션2"]}]]'
```

## 참고

- [lark-sheets-update-dropdown](lark-sheets-update-dropdown.md) — 드롭다운 목록 업데이트
- [lark-sheets-get-dropdown](lark-sheets-get-dropdown.md) — 드롭다운 목록 조회
- [lark-sheets-delete-dropdown](lark-sheets-delete-dropdown.md) — 드롭다운 목록 삭제


# sheets +get-filter-view-condition(필터 조건 가져오기)

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

이 skill에 대응하는 shortcut: `lark-cli sheets +get-filter-view-condition`.

## 명령

```bash
lark-cli sheets +get-filter-view-condition --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --filter-view-id "<fvId>" --condition-id "E"
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--url` | 아니요 | 스프레드시트 URL |
| `--spreadsheet-token` | 아니요 | 시트 token |
| `--sheet-id` | 예 | 워크시트 ID |
| `--filter-view-id` | 예 | 필터 뷰 ID |
| `--condition-id` | 예 | 열 문자(예: `E`) |

## 출력

JSON, `condition`(condition_id, filter_type, compare_type, expected)을 포함.

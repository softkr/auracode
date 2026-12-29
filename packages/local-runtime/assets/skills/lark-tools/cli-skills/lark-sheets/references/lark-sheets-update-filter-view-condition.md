
# sheets +update-filter-view-condition(필터 조건 업데이트)

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

이 skill에 대응하는 shortcut: `lark-cli sheets +update-filter-view-condition`.

## 명령

```bash
lark-cli sheets +update-filter-view-condition --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --filter-view-id "<fvId>" --condition-id "E" \
  --filter-type "number" --compare-type "between" --expected '["2","10"]'
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--url` | 아니요 | 스프레드시트 URL |
| `--spreadsheet-token` | 아니요 | 시트 token |
| `--sheet-id` | 예 | 워크시트 ID |
| `--filter-view-id` | 예 | 필터 뷰 ID |
| `--condition-id` | 예 | 열 문자(예: `E`) |
| `--filter-type` | 아니요 | 필터 유형 |
| `--compare-type` | 아니요 | 비교 연산자 |
| `--expected` | 아니요 | 필터 값 JSON 배열 |

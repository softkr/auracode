
# sheets +delete-filter-view-condition(필터 조건 삭제)

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

이 skill에 대응하는 shortcut: `lark-cli sheets +delete-filter-view-condition`.

> [!CAUTION]
> 이것은 **파괴적인 쓰기 작업**입니다. 삭제하면 복구할 수 없습니다.

## 명령

```bash
lark-cli sheets +delete-filter-view-condition --spreadsheet-token "shtxxxxxxxx" \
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

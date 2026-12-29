
# sheets +delete-filter-view(필터 뷰 삭제)

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

이 skill에 대응하는 shortcut: `lark-cli sheets +delete-filter-view`.

> [!CAUTION]
> 이것은 **파괴적인 쓰기 작업**입니다. 삭제하면 복구할 수 없습니다. 실행 전에 반드시 사용자 의도를 확인하세요.

## 명령

```bash
lark-cli sheets +delete-filter-view --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --filter-view-id "<fvId>"
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--url` | 아니요 | 스프레드시트 URL |
| `--spreadsheet-token` | 아니요 | 시트 token |
| `--sheet-id` | 예 | 워크시트 ID |
| `--filter-view-id` | 예 | 필터 뷰 ID |

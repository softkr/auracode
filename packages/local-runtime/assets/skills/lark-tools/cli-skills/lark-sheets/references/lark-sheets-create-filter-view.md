
# sheets +create-filter-view(필터 뷰 생성)

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

이 skill에 대응하는 shortcut: `lark-cli sheets +create-filter-view`.

워크시트에 필터 뷰를 만든다. 워크시트당 최대 150개.

> [!CAUTION]
> 이것은 **쓰기 작업**입니다. 실행 전에 반드시 사용자 의도를 확인하세요. `--dry-run`으로 먼저 미리 볼 수 있습니다.

## 명령

```bash
lark-cli sheets +create-filter-view --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --range "<sheetId>!A1:H14"

# 이름 지정
lark-cli sheets +create-filter-view --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --range "<sheetId>!A1:H14" --filter-view-name "내 필터"
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--url` | 아니요 | 스프레드시트 URL(`--spreadsheet-token`과 둘 중 하나) |
| `--spreadsheet-token` | 아니요 | 시트 token |
| `--sheet-id` | 예 | 워크시트 ID |
| `--range` | 예 | 필터 범위(예: `sheetId!A1:H14`) |
| `--filter-view-name` | 아니요 | 표시 이름(최대 100자) |
| `--filter-view-id` | 아니요 | 사용자 지정 10자리 영숫자 ID(전달하지 않으면 자동 생성) |

## 출력

JSON, `filter_view`(filter_view_id, filter_view_name, range)를 포함.

## 참고

- [lark-sheets-list-filter-views](lark-sheets-list-filter-views.md) — 모든 필터 뷰 조회
- [lark-sheets-create-filter-view-condition](lark-sheets-create-filter-view-condition.md) — 필터 조건 추가

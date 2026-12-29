
# sheets +create-filter-view-condition(필터 조건 생성)

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

이 skill에 대응하는 shortcut: `lark-cli sheets +create-filter-view-condition`.

필터 뷰의 지정한 열에 필터 조건을 만든다.

> [!CAUTION]
> 이것은 **쓰기 작업**이다 —— 실행 전에 반드시 사용자의 의도를 확인한다.

## 명령

```bash
# 숫자 필터: E열 < 6
lark-cli sheets +create-filter-view-condition --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --filter-view-id "<fvId>" \
  --condition-id "E" --filter-type "number" --compare-type "less" --expected '["6"]'

# 텍스트 필터: G열이 a로 시작
lark-cli sheets +create-filter-view-condition --spreadsheet-token "shtxxxxxxxx" \
  --sheet-id "<sheetId>" --filter-view-id "<fvId>" \
  --condition-id "G" --filter-type "text" --compare-type "beginsWith" --expected '["a"]'
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--url` | 아니요 | 스프레드시트 URL |
| `--spreadsheet-token` | 아니요 | 시트 token |
| `--sheet-id` | 예 | 워크시트 ID |
| `--filter-view-id` | 예 | 필터 뷰 ID |
| `--condition-id` | 예 | 열 문자(예: `E`) |
| `--filter-type` | 예 | 필터 유형: `hiddenValue`, `number`, `text`, `color` |
| `--compare-type` | 아니요 | 비교 연산자(예: `less`, `beginsWith`, `between`) |
| `--expected` | 예 | 필터 값 JSON 배열(예: `["6"]` 또는 `["2","10"]`) |

## 출력

JSON, `condition`(condition_id, filter_type, compare_type, expected)을 포함.


# sheets +batch-set-style(셀 스타일 일괄 설정)

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

이 skill에 대응하는 shortcut: `lark-cli sheets +batch-set-style`.

여러 범위에 서로 다른 셀 스타일을 일괄 설정한다. 한 번의 요청에 범위와 스타일 묶음을 여러 개 담을 수 있다.

> [!CAUTION]
> 이것은 **쓰기 작업**입니다. 실행 전에 반드시 사용자 의도를 확인하세요. `--dry-run`으로 먼저 미리 볼 수 있습니다.

## 명령

```bash
# 두 묶음의 범위에 각각 스타일 설정
lark-cli sheets +batch-set-style --spreadsheet-token "shtxxxxxxxx" \
  --data '[{"ranges":["<sheetId>!A1:C3"],"style":{"font":{"bold":true},"backColor":"#21d11f"}},{"ranges":["<sheetId>!D1:F3"],"style":{"foreColor":"#ff0000"}}]'

# 같은 스타일을 여러 범위에 적용
lark-cli sheets +batch-set-style --spreadsheet-token "shtxxxxxxxx" \
  --data '[{"ranges":["<sheetId>!A1:B2","<sheetId>!D4:E5"],"style":{"hAlign":1,"font":{"bold":true}}}]'

# 미리보기만
lark-cli sheets +batch-set-style --spreadsheet-token "shtxxxxxxxx" \
  --data '[{"ranges":["<sheetId>!A1:B2"],"style":{"backColor":"#0000ff"}}]' --dry-run
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--url <url>` | 아니요 | 스프레드시트 URL(`--spreadsheet-token`과 둘 중 하나) |
| `--spreadsheet-token <token>` | 아니요 | 시트 token(`--url`과 둘 중 하나) |
| `--data <json>` | 예 | JSON 배열, 각 항목은 `ranges`(문자열 배열)와 `style`(스타일 객체)을 포함 |
| `--dry-run` | 아니요 | 파라미터만 출력하고 요청은 실행하지 않음 |

### style 객체 필드

`+set-style`과 같으며 [lark-sheets-set-style](lark-sheets-set-style.md)를 참고한다.

## 출력

JSON, 포함 항목:

- `totalUpdatedRows/totalUpdatedColumns/totalUpdatedCells`: 갱신량 합계
- `revision`: 워크시트 버전 번호
- `responses[]`: 범위별 갱신 상세

## 참고

- [lark-sheets-set-style](lark-sheets-set-style.md) — 단일 범위 스타일 설정
- [lark-shared](../../lark-shared/SKILL.md) — 인증과 전역 파라미터

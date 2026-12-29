
# sheets +delete-dropdown(드롭다운 목록 삭제)

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

이 skill에 대응하는 shortcut: `lark-cli sheets +delete-dropdown`.

지정한 범위의 드롭다운 목록 설정을 삭제한다. 여러 범위를 한 번에 삭제할 수 있다.

> [!CAUTION]
> 이것은 **삭제 작업**입니다. 실행 전에 반드시 사용자 의도를 확인하세요. `--dry-run`으로 먼저 미리 볼 수 있습니다.

## 명령

```bash
# 단일 범위 삭제
lark-cli sheets +delete-dropdown --url "https://example.larksuite.com/sheets/shtxxxxxxxx" \
  --ranges '["<sheetId>!A2:A100"]'

# 여러 범위 삭제
lark-cli sheets +delete-dropdown --spreadsheet-token "shtxxxxxxxx" \
  --ranges '["<sheetId>!A2:A100", "<sheetId>!C1:C50"]'
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--url` | 아니요 | 스프레드시트 URL(`--spreadsheet-token`과 둘 중 하나) |
| `--spreadsheet-token` | 아니요 | 시트 token |
| `--ranges` | 예 | 범위 JSON 배열(예: `'["sheetId!A2:A100"]'`), 범위당 최대 5000칸, 한 번에 최대 100개 범위 |
| `--dry-run` | 아니요 | 파라미터만 출력하고 요청은 실행하지 않음 |

## 출력

JSON, 포함 항목:

- `rangeResults[].range` — 해당 범위
- `rangeResults[].success` — 성공 여부
- `rangeResults[].updatedCells` — 영향받은 셀 수

## 참고

- [lark-sheets-set-dropdown](lark-sheets-set-dropdown.md) — 드롭다운 목록 설정
- [lark-sheets-update-dropdown](lark-sheets-update-dropdown.md) — 드롭다운 목록 업데이트
- [lark-sheets-get-dropdown](lark-sheets-get-dropdown.md) — 드롭다운 목록 조회


# sheets +info(시트/워크시트 정보 보기)

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

이 skill에 대응하는 shortcut: `lark-cli sheets +info`.

용도:

- 시트 URL / token에서 `spreadsheet_token` 얻기
- 워크시트 나열(`sheet_id`, 제목, 행/열 수 등). 이후 `+read/+write/+find/+export`에서 사용

## 명령

```bash
# URL 전달(사용자가 붙여 넣을 때 섞인 공백/따옴표/백틱 허용. wiki URL 지원)
lark-cli sheets +info --url "https://example.larksuite.com/sheets/shtxxxxxxxx"

# spreadsheet_token 전달
lark-cli sheets +info --spreadsheet-token "shtxxxxxxxx"

# 요청 파라미터만 미리보기(요청을 보내지 않음)
lark-cli sheets +info --url "https://..." --dry-run
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--url <url>` | 아니요 | 스프레드시트 URL(`--spreadsheet-token`과 둘 중 하나. wiki URL 지원) |
| `--spreadsheet-token <token>` | 아니요 | 시트 token(`--url`과 둘 중 하나) |
| `--dry-run` | 아니요 | 파라미터만 출력하고 요청은 실행하지 않음 |

## 출력

JSON, 포함 항목:

- `spreadsheet_token`: 이후 명령에서 재사용
- `sheets[]`: 워크시트별 `sheet_id`, `title`, `row_count`, `column_count` 등

## 참고

- [lark-shared](../../lark-shared/SKILL.md) — 인증과 전역 파라미터
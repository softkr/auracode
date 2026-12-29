
# sheets +write-image(셀에 이미지 쓰기)

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

이 skill에 대응하는 shortcut: `lark-cli sheets +write-image`.

특징:

- 로컬 이미지 파일을 스프레드시트의 지정한 셀에 쓴다
- 지원 형식: PNG, JPEG, JPG, GIF, BMP, JFIF, EXIF, TIFF, BPG, HEIC
- `--range`의 시작 셀과 끝 셀은 같아야 함(단일 셀). 예: `A1` 또는 `<sheetId>!B2:B2`
- `--name`은 기본적으로 `--image`의 파일명을 사용

> [!CAUTION]
> 이것은 **쓰기 작업**입니다. 실행 전에 반드시 사용자 의도를 확인하세요. `--dry-run`으로 먼저 미리 볼 수 있습니다.

## 명령

```bash
# 지정한 셀에 이미지 쓰기
lark-cli sheets +write-image --spreadsheet-token "shtxxxxxxxx" \
  --range "<sheetId>!B2:B2" \
  --image "./logo.png"

# URL + sheet-id로 단일 셀 지정
lark-cli sheets +write-image --url "https://example.larksuite.com/sheets/shtxxxxxxxx" \
  --sheet-id "<sheetId>" --range "C3" \
  --image "./chart.jpg"

# 이미지 이름 지정
lark-cli sheets +write-image --spreadsheet-token "shtxxxxxxxx" \
  --range "<sheetId>!A1:A1" \
  --image "./output.png" --name "revenue_chart.png"

# 파라미터만 미리보기(요청을 보내지 않음)
lark-cli sheets +write-image --spreadsheet-token "shtxxxxxxxx" \
  --range "<sheetId>!B2:B2" --image "./logo.png" --dry-run
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|----|------|
| `--url <url>` | 아니요  | 스프레드시트 URL(`--spreadsheet-token`과 둘 중 하나) |
| `--spreadsheet-token <token>` | 아니요  | 시트 token(`--url`과 둘 중 하나) |
| `--range <range>` | 예  | 대상 셀: `<sheetId>!A1:A1`, `A1`(`--sheet-id` 필요) |
| `--sheet-id <id>` | 아니요  | 워크시트 ID |
| `--image <path>` | 예  | 로컬 이미지 파일의 **상대 경로**(현재 디렉터리 아래여야 함. 예: `./logo.png`. 절대 경로는 지원하지 않음)|
| `--name <filename>` | 아니요  | 이미지 파일명(확장자 포함, 기본값은 `--image`의 파일명) |
| `--dry-run` | 아니요  | 파라미터만 출력하고 요청은 실행하지 않음 |

## 출력

JSON, 포함 항목:

- `spreadsheetToken` — 시트 token
- `updateRange` — 이미지가 기록된 셀 범위
- `revision` — 워크시트 버전 번호

## 참고

- [lark-sheets-write](lark-sheets-write.md) — 일반 셀 데이터 쓰기
- [lark-sheets-read](lark-sheets-read.md) — 쓰기 전에 read로 범위를 검증할 수 있음
- [lark-shared](../../lark-shared/SKILL.md) — 인증과 전역 파라미터

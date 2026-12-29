# base +record-upload-attachment

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

로컬 파일을 현재 Base에 업로드하고, 첨부 값을 지정한 레코드의 첨부 필드에 쓴다.

## 권장 명령

```bash
lark-cli base +record-upload-attachment \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --record-id rec_xxx \
  --field-id fld_attach \
  --file ./report.pdf

lark-cli base +record-upload-attachment \
  --base-token app_xxx \
  --table-id tbl_xxx \
  --record-id rec_xxx \
  --field-id "첨부 파일" \
  --file ./report.pdf \
  --name "Q1-final.pdf"
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base Token |
| `--table-id <id_or_name>` | 예 | 테이블 ID 또는 테이블 이름 |
| `--record-id <id>` | 예 | 레코드 ID |
| `--field-id <id_or_name>` | 예 | 첨부 필드 ID 또는 필드 이름 |
| `--file <path>` | 예 | 로컬 파일 경로, 최대 2GB |
| `--name <name>` | 아니요 | 첨부 필드에 쓸 때 표시할 파일 이름, 기본은 로컬 파일 이름 |


## 워크플로

> [!CAUTION]
> 쓰기 작업이다. 사용자가 특정 레코드의 특정 첨부 필드에 업로드하겠다고 명확히 했으면 바로 실행할 수 있다. `record-id`나 대상 필드가 여전히 모호하면 먼저 확인한다.

## 함정

- ⚠️ 대상 필드는 반드시 `attachment` 필드여야 한다.
- ⚠️ 레코드의 첨부 `file_token`은 Drive media token이다. 다운로드할 때 `lark-cli drive +download`를 사용하지 말고 `lark-cli docs +media-download --token <file_token> --output <path>`를 사용한다.

## 참고

- [lark-base-record.md](lark-base-record.md) — record 색인 페이지
- [lark-base-shortcut-record-value.md](lark-base-shortcut-record-value.md) — 레코드 값 형식 상세

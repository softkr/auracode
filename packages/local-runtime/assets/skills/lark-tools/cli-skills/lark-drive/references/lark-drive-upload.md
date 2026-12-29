
# drive +upload

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

로컬 파일을 Lark Drive에 업로드한다.

## 명령

```bash
# 권장: shortcut으로 한 번에 업로드
lark-cli drive +upload --file ./report.pdf --folder-token fldbc_xxx

# 업로드 후 파일 이름 지정
lark-cli drive +upload --file ./report.pdf --name "분기 결산.pdf"

# 임시 다운로드 링크를 만들 수 있는 업로드 방식(소재 업로드. 이후 curl 다운로드에 적합)
# 주의: 쓰기 가능한 docx 문서 ID가 필요하며(소재 block 마운트용) 파일은 최대 20MB
lark-cli drive +upload --as-media --doc docx_xxx --file ./report.pdf

# tmp_download_url을 꺼낸 뒤 curl로 바로 다운로드 가능
curl -L -o report.pdf "<TMP_DOWNLOAD_URL>"

# 네이티브 명령(고급/분할 업로드): 사전 업로드 + 업로드 완료
lark-cli drive files upload_prepare --data '{
  "file_name": "report.pdf",
  "parent_type": "explorer",
  "parent_node": "fldbc_xxx",
  "size": 1048576
}'
lark-cli drive files upload_finish --data '{
  "upload_id": "<UPLOAD_ID>",
  "block_num": 1
}'

# 전체 파라미터 정의 확인
lark-cli schema drive.files.upload_prepare
```

> [!IMPORTANT]
> `lark-cli drive +upload --as bot`처럼 파일을 **앱 신원(bot)으로 업로드한** 경우, 업로드 성공 후 CLI는 **현재 CLI 사용자에게 해당 파일의 `full_access`(관리 가능 권한)를 자동 부여하려고 시도한다**.
>
> 앱 신원으로 업로드하면 결과에 `permission_grant` 필드가 추가로 반환되어 승인 결과를 명확히 알려 준다:
> - `status = granted`: 현재 CLI 사용자가 해당 파일의 관리 가능 권한을 받았다
> - `status = skipped`: 로컬에 사용할 수 있는 현재 사용자 `open_id`가 없어 자동 승인하지 않음. 사용자에게 먼저 `lark-cli auth login`을 완료하도록 안내한 뒤, AI / agent가 앱 신원(bot)으로 현재 사용자에게 계속 권한을 부여하게 할 수 있음
> - `status = failed`: 파일 업로드는 성공했지만 사용자 자동 승인에 실패했다. 실패 원인이 함께 오며, 나중에 다시 시도하거나 bot 신원으로 해당 파일을 계속 처리하라고 안내한다
>
> `permission_grant.perm = full_access`는 해당 리소스에 "관리 권한"이 부여되었음을 뜻한다.
>
> **owner 이전을 임의로 실행하지 마세요.** 사용자가 owner를 자신에게 이전해야 한다면 반드시 별도로 확인하세요.

파라미터(사전 업로드 `--data` JSON body):

| 필드 | 필수 | 설명 |
|------|------|------|
| `file_name` | 예 | 파일 이름 |
| `parent_type` | 예 | 상위 노드 유형. 예: `"explorer"` |
| `parent_node` | 예 | 상위 노드 token(폴더 token) |
| `size` | 예 | 파일 크기(바이트) |

> [!CAUTION]
> 이것은 **쓰기 작업**이다 —— 실행 전에 반드시 사용자의 의도를 확인한다.

## 참고

- [lark-drive](../SKILL.md) -- Drive 전체 명령
- [lark-shared](../../lark-shared/SKILL.md) -- 인증과 전역 파라미터


# drive +delete

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

Drive의 파일이나 폴더를 삭제한다. 삭제한 리소스는 휴지통으로 들어간다.

> [!CAUTION]
> 이것은 **고위험 쓰기 작업**이다. CLI 계층은 `--yes` 명시를 요구한다. 사용자가 이미 삭제를 명확히 요청했고 대상이 분명하면 `--yes`를 붙여 바로 실행한다.

## 명령

```bash
# 일반 파일 삭제
lark-cli drive +delete \
  --file-token <FILE_TOKEN> \
  --type file \
  --yes

# 온라인 문서 삭제
lark-cli drive +delete \
  --file-token <DOCX_TOKEN> \
  --type docx \
  --yes

# 폴더 삭제(비동기 작업이며 작업 상태를 자동으로 제한 폴링)
lark-cli drive +delete \
  --file-token <FOLDER_TOKEN> \
  --type folder \
  --yes
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--file-token` | 예 | 삭제할 파일이나 폴더의 token |
| `--type` | 예 | 파일 유형. 선택 값: `file`, `docx`, `bitable`, `doc`, `sheet`, `mindnote`, `folder`, `shortcut`, `slides` |
| `--yes` | 예 | 고위험 삭제 작업 실행 확인 |

## 동작 설명

- **일반 파일 삭제**: 동기 작업이며, 성공하면 바로 `deleted=true`를 반환한다
- **폴더 삭제**: 비동기 작업이며 API가 `task_id`를 반환한다. shortcut은 먼저 제한 폴링을 하고, 폴링 시간 안에 완료되면 바로 성공 결과를 반환한다
- **폴링 시간 초과는 실패가 아니다**: 폴더 삭제는 2초 간격으로 최대 30회 폴링한다. 폴링이 끝나도 작업이 완료되지 않으면 `task_id`, `status`, `ready=false`, `timed_out=true`, `next_command`를 반환한다
- **계속 조회**: `next_command`가 보이면 `lark-cli drive +task_result --scenario task_check --task-id <TASK_ID>`로 계속 조회한다
- **상태 값**: `task_check`의 서버 상태는 보통 `success`, `fail`, `process`다

## 권장 이어서 실행 방법

```bash
# 1단계: 먼저 폴더를 바로 삭제
lark-cli drive +delete \
  --file-token <FOLDER_TOKEN> \
  --type folder \
  --yes

# ready=false / timed_out=true가 반환되면 계속 조회
lark-cli drive +task_result \
  --scenario task_check \
  --task-id <TASK_ID>
```

## 제한

- 이 shortcut은 Drive 파일이나 폴더만 지원하며 wiki 문서는 지원하지 않는다
- 이 API는 동시 호출을 지원하지 않는다
- 호출 빈도 상한은 5 QPS이고 하루 10000회다

## 권한 요건

- 파일을 삭제하려면 호출 신원이 다음 중 하나를 만족해야 한다:
- 파일 소유자이며 해당 파일이 있는 상위 폴더의 편집 권한이 있음
- 파일 소유자는 아니지만 해당 상위 폴더의 owner 또는 full access 권한이 있음

## 참고

- [lark-drive](../SKILL.md) -- Drive 전체 명령
- [lark-shared](../../lark-shared/SKILL.md) -- 인증과 전역 파라미터

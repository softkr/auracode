
# drive +create-shortcut

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

대상 폴더에 기존 Drive 파일의 바로가기를 만든다.

## 명령

```bash
# 일반 파일의 바로가기 생성
lark-cli drive +create-shortcut \
  --folder-token <TARGET_FOLDER_TOKEN> \
  --file-token <FILE_TOKEN> \
  --type file

# 새 버전 문서의 바로가기 생성
lark-cli drive +create-shortcut \
  --folder-token <TARGET_FOLDER_TOKEN> \
  --file-token <DOCX_TOKEN> \
  --type docx

# 스프레드시트의 바로가기 생성
lark-cli drive +create-shortcut \
  --folder-token <TARGET_FOLDER_TOKEN> \
  --file-token <SHEET_TOKEN> \
  --type sheet

# 보낼 요청을 미리 보기만 하고 실제로 실행하지 않음
lark-cli drive +create-shortcut \
  --folder-token <TARGET_FOLDER_TOKEN> \
  --file-token <DOCX_TOKEN> \
  --type docx \
  --dry-run
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--folder-token` | 예 | 대상 상위 폴더 token |
| `--file-token` | 예 | 원본 파일 token. 참조되는 원래 파일 |
| `--type` | 예 | 원본 파일 유형. 권장 값: `file`, `docx`, `doc`, `sheet`, `bitable`, `mindnote`, `slides` |

## 입력 규칙

- 이 shortcut의 최소 입력은 `--folder-token` + `--file-token` + `--type`이다
- CLI 계층이 `--file-token`과 `--type`을 내부 API에 필요한 `refer_entity`로 조립한다
- `--file-token`은 반드시 Drive 파일 token이어야 하며, wiki 노드 token을 직접 전달하지 않는다
- 원본이 `/wiki/...` 링크면 반드시 먼저 [`lark-drive`](../SKILL.md)의 wiki 해석 절차로 실제 `obj_token`을 얻은 뒤 바로가기를 만든다
- 대상 위치는 반드시 Drive 폴더여야 한다. 이 shortcut은 "파일 내용 복사"가 아니라 "다른 폴더에 참조 진입점을 거는 것"이다

## 유형 설명

| 유형 | 설명 |
|------|------|
| `file` | 일반 파일 |
| `docx` | 새 버전 클라우드 문서 |
| `doc` | 구버전 클라우드 문서 |
| `sheet` | 스프레드시트 |
| `bitable` | Base |
| `mindnote` | 마인드 노트 |
| `slides` | 슬라이드 |

## 동작 설명

- 성공 시 `POST /open-apis/drive/v1/files/create_shortcut`을 호출한다
- 이 shortcut은 공통 기능을 상속하며, `--as user|bot|auto`, `--format`, `--jq`, `--dry-run`과 함께 쓸 수 있다
- `--dry-run`은 요청 메서드, 경로, 신원, 요청 본문 미리 보기만 출력하며 실제로 바로가기를 만들지 않는다
- 이것은 쓰기 작업이다. 실행 전에 대상 폴더와 원본 파일이 모두 정확한지 확인해야 한다

## 제한

- 이 API는 동시 호출을 지원하지 않는다
- 호출 빈도 상한은 5 QPS이고 하루 10000회다
- 테넌트 간, 리전 간 바로가기 생성은 지원하지 않는다
- 브랜드 간 바로가기 생성은 지원하지 않는다
- 대상 상위 폴더의 한 계층에 걸린 항목 수가 한도를 넘으면 `1062507`을 반환한다

## 권한 요건

- 현재 호출 신원이 원본 파일에 접근할 수 있어야 한다
- 현재 호출 신원에 대상 폴더의 편집 권한이 있어야 한다
- 권한이 부족하면 흔히 `1061004 forbidden`이 나타난다

## 흔한 오류

| 오류 코드 / 오류 메시지 | 원인 | 처리 방법 |
|------|------|------|
| `1061002 params error` | 필수 파라미터가 빠졌거나 `--file-token` / `--type` 조합으로 유효한 원본 파일 정보를 구성할 수 없음 | `--file-token`, `--type`이 모두 있고 서로 맞는지 확인한다. `--folder-token`을 명시적으로 전달했다면 값이 유효한지도 확인 |
| `1061003 not found` | 원본 파일이나 대상 폴더가 없음 | token이 정확한지, 리소스가 삭제되지 않았는지 다시 확인 |
| `1061004 forbidden` | 원본 파일에 접근 권한이 없거나 대상 폴더에 편집 권한이 없음 | 권한 있는 신원으로 바꾸거나, 먼저 문서 / 폴더 권한을 부여 |
| `1061005 auth failed` | 신원 유형이나 access token이 올바르지 않음 | `--as`에 쓴 신원과 현재 로그인 상태를 확인 |
| `1061007 file has been delete` | 원본 파일이 삭제됨 | 원본 파일이 아직 있는지 확인한 뒤 다시 실행 |
| `1062507 parent node out of sibling num` | 대상 폴더 한 계층의 항목 수가 상한을 초과 | 대상 디렉터리를 정리하거나 다른 상위 폴더 사용 |
| `1061045 resource contention occurred, please retry` | 플랫폼 내부의 리소스 경합 | 잠시 후 다시 시도하고, 동시에 중복 호출하지 않는다 |
| `1064510 cross tenant and unit not support` | 테넌트 간 또는 리전 간 요청 | 같은 테넌트, 같은 리전 범위 안에서 작업하도록 변경 |
| `1064511 cross brand not support` | 브랜드 간 요청 | 같은 브랜드 환경 안에서 작업하도록 변경 |

## 참고

- [lark-drive](../SKILL.md) -- Drive 전체 명령
- [lark-shared](../../lark-shared/SKILL.md) -- 인증과 전역 파라미터

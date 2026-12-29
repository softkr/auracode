
# drive +move

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

파일이나 폴더를 사용자 Drive의 다른 위치로 이동한다.

## `wiki +move`와의 차이

- `drive +move`는 **Drive 폴더 트리 내부**의 위치 조정만 처리하며, 대상 위치는 `--folder-token`으로 나타낸다
- `wiki +move`는 **Wiki 지식 공간 / 페이지 계층**을 처리한다: 기존 Wiki 노드를 이동하거나 Drive 문서를 Wiki로 옮긴다
- 사용자가 "어떤 폴더로 옮겨 줘", "내 공간 루트 디렉터리로 옮겨 줘"라고 하면 `drive +move`를 써야 한다
- 사용자가 "어떤 위키 / 페이지 아래로 옮겨 줘", "Wiki / 지식 공간으로 옮겨 줘"라고 하면 `wiki +move`를 써야 한다
- 사용자가 "내 문서 라이브러리 / 내 위키 / 개인 위키 / my_library로 옮겨 줘"라고 하면 `drive +move`를 쓰지 말고, 먼저 Wiki 대상으로 처리한다
- `내 문서 라이브러리`는 Drive root folder도 아니고, `--folder-token`을 생략했을 때의 기본 목적지도 아니다
- `drive +move`는 wiki 문서를 지원하지 않는다. 대상이 Wiki면 `drive +move`로 대신하려 하지 않는다

## `내 문서 라이브러리`에 잘못 쓰지 말 것

다음 표현들은 모두 `drive +move`를 발동하면 **안 된다**:

- `내 문서 라이브러리로 옮겨 줘`
- `내 위키에 넣어 줘`
- `개인 위키로 옮겨 줘`
- `move to My Document Library`

이런 대상은 모두 먼저 Wiki 해석 절차를 거쳐야 한다:

```bash
lark-cli wiki spaces get --params '{"space_id":"my_library"}'
```

실제 `space_id`를 얻은 뒤 `wiki +move`를 쓴다. `drive +move`가 `--folder-token`을 생략할 수 있다는 이유로 "내 문서 라이브러리"의 근사 대상으로 취급하지 않는다.

## 명령

```bash
# 파일을 지정 폴더로 이동
lark-cli drive +move \
  --file-token <FILE_TOKEN> \
  --type file \
  --folder-token <TARGET_FOLDER_TOKEN>

# 문서를 지정 폴더로 이동
lark-cli drive +move \
  --file-token <DOCX_TOKEN> \
  --type docx \
  --folder-token <TARGET_FOLDER_TOKEN>

# 폴더 이동(비동기 작업이며 작업 상태를 자동으로 제한 폴링)
lark-cli drive +move \
  --file-token <FOLDER_TOKEN> \
  --type folder \
  --folder-token <TARGET_FOLDER_TOKEN>

# 루트 폴더로 이동(--folder-token 미지정)
lark-cli drive +move \
  --file-token <FILE_TOKEN> \
  --type file
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--file-token` | 예 | 이동할 파일이나 폴더의 token |
| `--type` | 예 | 파일 유형. 선택 값: `file` (일반 파일), `docx` (새 버전 문서), `bitable` (Base), `doc` (구버전 문서), `sheet` (스프레드시트), `mindnote` (마인드 노트), `folder` (폴더), `slides` (슬라이드) |
| `--folder-token` | 아니요 | 대상 폴더 token. 지정하지 않으면 루트 폴더로 이동 |

## 파일 유형 설명

| 유형 | 설명 |
|------|------|
| `file` | 일반 파일 |
| `docx` | 새 버전 클라우드 문서 |
| `doc` | 구버전 클라우드 문서 |
| `sheet` | 스프레드시트 |
| `bitable` | Base |
| `mindnote` | 마인드 노트 |
| `slides` | 슬라이드 |
| `folder` | 폴더(폴더 이동은 비동기 작업) |

## 동작 설명

- **일반 파일 이동**: 동기 작업이며 즉시 완료된다
- **폴더 이동**: 비동기 작업이며 API가 `task_id`를 반환한다. shortcut은 먼저 제한 폴링을 하고, 폴링 시간 안에 완료되면 바로 성공 결과를 반환한다
- **폴링 시간 초과는 실패가 아니다**: 폴더 이동은 2초 간격으로 최대 30회 폴링한다. 폴링이 끝나도 작업이 완료되지 않으면 `task_id`, `status`, `ready=false`, `timed_out=true`, `next_command`를 반환한다
- **계속 조회**: `next_command`가 보이면 `lark-cli drive +task_result --scenario task_check --task-id <TASK_ID>`로 계속 조회한다
- **대상 폴더**: `--folder-token`을 지정하지 않으면 파일은 사용자의 루트 폴더("내 공간")로 이동한다
- **제품 개념을 혼동하지 말 것**: 여기의 "루트 폴더 / 내 공간"은 Drive 폴더 트리에만 속하며, Wiki의 "내 문서 라이브러리"와 다르다
- **권한 요건**: 이동할 파일의 관리 가능 권한, 이동할 파일이 있는 위치의 편집 권한, 대상 위치의 편집 권한이 필요하다

## 권장 이어서 실행 방법

```bash
# 1단계: 먼저 폴더를 바로 이동
lark-cli drive +move \
  --file-token <FOLDER_TOKEN> \
  --type folder \
  --folder-token <TARGET_FOLDER_TOKEN>

# ready=false / timed_out=true가 반환되면 계속 조회
lark-cli drive +task_result \
  --scenario task_check \
  --task-id <TASK_ID>
```

## 제한

- 이동 대상 파일은 wiki 문서를 지원하지 않는다
- 이 API는 동시 호출을 지원하지 않는다
- 호출 빈도 상한은 5 QPS이고 하루 10000회다

> [!CAUTION]
> 이것은 **쓰기 작업**이다 —— 실행 전에 반드시 사용자의 의도를 확인한다.

## 참고

- [lark-drive](../SKILL.md) -- Drive 전체 명령
- [lark-shared](../../lark-shared/SKILL.md) -- 인증과 전역 파라미터

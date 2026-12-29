# 상태 표시줄 설정 가이드

aura TUI 하단의 상태 표시줄은 `/statusline` 패널이나 설정 파일로 **표시할 항목**과 **배열 순서**를 지정할 수 있으며, 방식은 codex의
`tui.status_line`에 맞췄다. 빌드와 item 목록은 하나뿐이며, `[V]` 기계 판독 상태 프로토콜은 설정의 `build-mode`
항목으로 opt-in한다. 빌드 방식과 무관하게 어떤 빌드에서도 설정으로 켜고 끌 수 있다. 일반 표시 항목은 목록 순서대로 렌더링한다.
`build-mode`를 설정하면 상태 표시줄은 기계 계약 전용이 되며, 다른 표시 항목은 같은 줄에 출력하지 않는다.

## TL;DR

`/statusline`을 입력하면 일반 상태 표시줄 설정 패널이 열린다.

- `↑` / `↓`로 항목을 고르고, `Space`로 체크하며, `←` / `→`로 순서를 바꾼다.
- 글자를 입력해 ID나 항목 설명을 검색한다. 검색 중에는 순서를 바꿀 수 없고, 검색어를 지우면 다시 가능하다.
- `Ctrl+R`은 기본 선택을 복원하고, `Enter`는 저장 후 즉시 적용하며, `Esc` / `Ctrl+C`는 편집 중인 내용을 취소한다.
- 미리보기는 현재 상태 표시줄의 실제 데이터와 동일한 좁은 화면 축소 로직을 사용한다. 데이터가 없는 항목은 아직 사용할 수 없다고 표시하며, 한도나 사용량을 지어내지 않는다.
- 모두 해제하고 저장하면 `[]`를 써서 상태 표시줄을 숨긴다. 기본값을 복원하고 저장하면 `tui.statusLine`을 제거해 기본 조건부 표시 정책을 유지한다.
- 저장 중에는 쓰기가 끝나기를 기다린다. 쓰기에 실패하면 원본 파일과 현재 상태 표시줄을 유지하고, 패널은 편집 내용을 남겨 다시 시도할 수 있게 한다.
- 일반 모드와 전체 화면 모드 모두 사용 가능한 터미널 높이에 맞춰 패널을 줄인다. 창이 작으면 검색, 현재 옵션, 저장/취소 안내를 우선 남긴다.
- 처리 대기 중인 권한 / 질문 상호작용이 있으면 열 수 없고, 사이드 세션에서도 사용할 수 없다. 일반 실행 중에는 열 수 있으며 모델 요청을 보내지 않는다.

패널은 일반 표시 항목만 관리한다. 자동화에는 현재 profile의 `config.yaml`(기본 `~/.aura/config.yaml`)에 다음을 설정해야 한다.

```yaml
tui:
  statusLine:
    - build-mode
```

저장한 뒤 aura를 다시 시작하면 상태 표시줄이 자동화용 `[V]` 계약 줄 하나를 출력한다.
`build-mode`는 일반 선택기에 없다. 이미 켜져 있으면 패널은 설정을 고치고 다시 시작하는 방법만 안내하며, 기계 판독 프로토콜이나 결과 채널을 바꾸지 않는다.

## 설정 위치

- 파일: `~/.aura/config.yaml`(런타임 데이터 디렉터리의 `config.yaml`).
- 키: `tui.statusLine`, 값은 **문자열 배열**이며 각 요소는 item id 하나다.
- 순서가 곧 렌더링 순서다(왼쪽에서 오른쪽).
- 목록에 있는 항목만 렌더링하고, 없는 항목은 표시하지 않는다.

### 동작 규약

| 상황                              | 결과                                                     |
| --------------------------------- | -------------------------------------------------------- |
| **`tui.statusLine` 미작성**(기본) | 일반 기본 상태 표시줄로 돌아가며, `build-mode`는 **포함하지 않음**(아래 참고) |
| **빈 배열 `[]` 작성**             | 상태 표시줄이 비며, 기본값으로 **돌아가지 않음**         |
| **알 수 없는 id 작성**            | 해당 항목은 조용히 무시하고 나머지는 정상 렌더링(수동 편집 / 이전 설정 / 새 버전 호환) |
| **중복 id**                       | 첫 번째만 남기고 이후는 중복 제거                        |
| **목록에 `build-mode` 포함**      | `[V]` 계약이 상태 표시줄을 독점. 다른 item은 함께 설정해도 렌더링하지 않음 |
| **config 없음 / 손상 / 읽기 실패** | 조용히 기본값으로 돌아가며, TUI 시작을 절대 막지 않음   |

> 설정은 「배열인지」만 검증하고, 개별 item id의 유효성은 TUI가 판단한다. 따라서 id 하나를 잘못 써도 줄 전체가 깨지지 않는다.

## 게시된 item 목록

| item id                | 표시 내용                                                          |
| ---------------------- | ------------------------------------------------------------------ |
| `build-mode`           | 기계 판독 agent 상태 계약(`[V]`). 상태 표시줄 독점, 기본 꺼짐, 명시적으로 나열해야 함 |
| `current-dir`          | 현재 작업 디렉터리                                                 |
| `session-title`        | 세션 제목                                                          |
| `git-branch`           | 현재 git 브랜치                                                    |
| `review-link`          | 현재 브랜치에 연결된 GitHub PR / GitLab MR(현재는 내부에서만 사용 가능) |
| `plan-mode`            | Plan Mode 상태                                                     |
| `approval-mode`        | 권한 / 승인 모드                                                   |
| `model-with-reasoning` | 모델 이름 + reasoning 단계(식별 정보)                              |
| `model`                | 모델 이름만(`model-with-reasoning`의 간소화판)                     |
| `subagent`             | 하위 agent 표시                                                    |
| `cache-read-ratio`     | 현재 Session의 전체 캐시 읽기 비율(예: `Cache 80%`)                |
| `context-window`       | 현재 컨텍스트 총용량(예: `1M context` / `512K context`). 기본 켜짐. 용량을 아직 모르면 숨김 |
| `context-remaining`    | 남은 컨텍스트 백분율. `/context`와 같은 Runtime snapshot을 사용하며, 데이터가 없으면 숨김 |
| `context-meter`        | 남은 컨텍스트 눈금 막대. 기본 꺼짐. `context-remaining`과 같은 사용량 스냅샷 사용 |
| `custom-command`       | 사용자 지정 명령의 stdout. 기본은 첫 줄을 인라인 표시, 독립 여러 줄 영역 선택 가능, 기본 꺼짐 |

`cache-read-ratio`는 현재 Session에서 DB에 저장된 usage를 집계하며, 계산식은
`cacheRead / (input + cacheRead + cacheWrite)`다. 여기서 `input`은
캐시에 적중하지 않은 새 입력이다. 이 지표는 provider usage의 기존 캐시 필드를 직접 집계한다. provider가 캐시 수치를 제공하지 않으면
`0`으로 계산에 들어가므로, provider가 섞인 Session은 캐시 읽기 비율이 낮게 추정될 수 있다. prompt
token이 아직 없으면 이 항목은 표시하지 않는다. usage가 DB에 저장되면 Runtime이 프로세스 내 알림으로 현재 Session을 갱신하며, 읽기에 실패하면 조용히 넘어간다. `/usage`는
Read, Fresh, Write 세 가지 token 수를 함께 펼쳐 보여 준다.

### 별칭(이렇게 써도 인식하며 정식 id로 정규화)

| 작성한 값                                                 | 정규화 대상            |
| --------------------------------------------------------- | ---------------------- |
| `status-protocol` / `vela`                                | `build-mode`           |
| `workspace` / `cwd` / `project-dir`                       | `current-dir`          |
| `git` / `branch`                                          | `git-branch`           |
| `pr` / `mr` / `pull-request` / `merge-request` / `review` | `review-link`          |
| `permissions` / `permission-mode`                         | `approval-mode`        |
| `model-with-thinking` / `identity`                        | `model-with-reasoning` |
| `sub-agent`                                               | `subagent`             |
| `cache-read`                                              | `cache-read-ratio`     |
| `context` / `context-left`                                | `context-remaining`    |
| `custom`                                                  | `custom-command`       |

`context-meter`는 `/statusline`에서 선택할 수 있고 `context-bar` / `context-gauge` 별칭도 지원한다. 다음과
`context-remaining`
함께 설정하면 눈금 막대를 설정한 위치에 남은 양을 한 번만 표시한다. 공간이 부족하면 8칸에서 6칸으로 줄이고, 그다음
`N%`로 줄인다. 사용량을 모르면 숨긴다. `build-mode`는 여전히 줄 전체를 독점하며 기본 설정은 그대로다.

## 기본 항목(설정하지 않을 때)

`tui.statusLine`을 작성하지 않으면 상태 표시줄은 다음 순서로 렌더링한다.

```
current-dir · session-title · git-branch · review-link · plan-mode · approval-mode · model-with-reasoning · context-window · subagent · context-remaining
```

`build-mode`(`[V]` 기계 판독 표식)는 **기본 항목에 없으며**, `tui.statusLine`에
명시적으로 나열해야 렌더링된다. 이것이 기계 판독 프로토콜을 켜는 유일한 방법이며 사용하는 빌드 종류와 무관하다. 목록의 어느 위치에 써도 된다. 자유 텍스트와 엄격한 기계 줄이 섞이지 않도록 상태 표시줄 전체를 넘겨받는다. 끄려면 목록에서 제거하면 된다. 기본 상태 표시줄은 유효한 사용량이 아직 없을 때
`context-window`를 표시한다. Runtime이 유효한 사용량을 제공하면 `context-remaining`이 용량을 대체해 남은 백분율을 계속 표시하며, 둘이 동시에 나타나지 않는다. 세션을 전환하면 이전 데이터를 비우고, 갱신에 실패해도 이전 값을 이어 쓰지 않는다. 컨텍스트 값은 최근 Runtime 스냅샷에서 오며 token 단위 실시간 계수가 아니다. 명시적 설정에는 이 배타 규칙을 적용하지 않고 선택한 항목대로 엄격히 렌더링한다. `cache-read-ratio`는
여전히 명시적으로 설정할 수 있지만 더는 기본 상태 표시줄에 포함되지 않는다. 좁은 화면에서는 권한, 컨텍스트 경고, 모델, 세션 제목을 우선 남긴다. 컨텍스트는 가장 짧은 형태에서 `82%`처럼 숫자만 남긴다.

기본 상태 표시줄은 양쪽으로 나뉜다. 왼쪽에는 권한, 모델, reasoning 단계를, 오른쪽에는 폴더, 세션 제목, 브랜치, 컨텍스트를 둔다. 실행 중에는 입력창 아래에
진행 줄이 대신 나오며, 그 오른쪽 끝에 Plan Mode, 권한, 남은 컨텍스트를 남긴다. `tui.statusLine`을 직접 설정하면 나누거나 대체하지 않고 설정한 순서대로 표시한다.

`context-window`는 알려진 총용량을 표시하며 사용량이나 남은 백분율에 의존하지 않는다. 기본 상태 표시줄은 사용량을 쓸 수 있게 되면 이를 남은 백분율로 바꾼다. 이 항목을 명시적으로 설정하면 용량을 계속 표시한다. 환영 화면은 선택된 기본 모델의 용량을 사용한다.
세션이 생기면 Runtime 사용량 스냅샷의 창 크기를 우선 쓰고, 그다음 스냅샷 모델의 창 크기를 쓴다. 스냅샷을 아직 쓸 수 없으면 숨기며, 다른 세션이나 전역 기본값으로 대체하지 않는다.
예: `deepseek-flash  Thinking On   1M context`. 공간이 부족하면 `1M`으로 줄이며, 상태 표시줄 우선순위에 따라 자리를 양보한다.
`tui.statusLine`을 직접 설정한 사용자는 `/statusline`에서 `context-window`를 체크하거나 기본 설정을 복원하면 된다.
`context` 별칭은 여전히 `context-remaining`을 가리키므로 기존 설정의 의미는 바뀌지 않는다. `build-mode` 독점 규칙은 이 항목에도 적용된다.

`custom-command`도 **기본 항목에 없다**. 사용자가 설정한 외부 명령을 실행하므로 명시적으로 나열하고
`tui.customStatusLine.command`를 설정해야 동작한다(다음 절 참고).

## 사용자 지정 명령 확장(`custom-command`)

`custom-command`는 범용 상태 표시 확장이다. 트리거될 때마다 `tui.customStatusLine.command`를 실행하고,
stdin JSON으로 현재 컨텍스트를 전달한 뒤 stdout을 표시 텍스트로 사용한다. 스크립트는 Session, 환경, 빌드,
작업, 직접 조회한 비용 등을 표시할 수 있다. TUI는 이런 업무 필드를 해석하지 않으며, 과금, 사용량, Hook 이벤트 체계를 새로 만들지도 않는다.

기본값 `display: inline`은 **stdout 첫 줄**만 원래 상태 표시줄의 표시 항목 하나로 사용하며, 좁은 터미널의 축소 /
제거 처리에도 그대로 참여한다. 기존 설정은 옮길 필요가 없다.

```yaml
tui:
  statusLine:
    - current-dir
    - git-branch
    - custom-command
  customStatusLine:
    command: my-status-probe # 필수. tokenize 규칙은 externalEditorCommand와 동일
    timeoutMs: 5000 # 선택. 기본 5000, 500–30000으로 제한
    intervalSeconds: 0 # 선택. 기본 0(이벤트 기반만), >0이면 최소 10초
```

### 독립 여러 줄 영역

`display: block`을 명시하면 사용자 지정 출력은 기본적으로 원래 상태 표시줄 위에 표시된다. `position: below`로 아래로 옮길 수 있다.
`custom-command`는 더 이상 원래 줄의 한 구간을 차지하지 않으며, 나머지 설정 항목의 순서, 내용, 너비 처리는 그대로다.
`maxLines`는 기본 3이며, 내림한 뒤 다음 범위로 제한한다.
1–5. 1로 설정해도 독립 영역이다. 알 수 없는 `display`는 인라인 모드로 돌아가며, `maxLines`만 설정해서는 여러 줄이 켜지지 않는다.
`position`은 `above` / `below`만 받으며, 생략하거나 알 수 없는 값은 `above`로 처리한다. 인라인 모드에서는 이 항목을 무시한다.

기존 `tui.statusLine` 목록에 `custom-command`를 추가한 뒤 다음을 설정한다.

```yaml
tui:
  # 예시는 일반 상태 항목을 유지한다. 이미 자신의 목록이 있다면 custom-command만 추가한다.
  statusLine:
    - current-dir
    - session-title
    - git-branch
    - review-link
    - plan-mode
    - approval-mode
    - model-with-reasoning
    - subagent
    - context-remaining
    - custom-command
  customStatusLine:
    command: node "/absolute/path/status.mjs"
    display: block
    position: above # 선택. below는 원래 상태 표시줄 아래에 배치
    colorMode: plain # 선택. ansi는 스크립트의 색상 출력을 허용
    maxLines: 2
    timeoutMs: 5000
    intervalSeconds: 15
```

예를 들어 `status.mjs`가 현재 컨텍스트를 읽어 두 줄을 출력한다.

```js
import { readFileSync } from 'node:fs';

const status = JSON.parse(readFileSync(0, 'utf8'));
console.log(`Session: ${status.session_title ?? status.session_id ?? '선택 안 함'}`);
console.log(`Model: ${status.model ?? '로딩 중'} | Workspace: ${status.workspace_dir}`);
```

표시 구조는 다음과 같다.

```text
Session: 빌드 수정
Model: deepseek-flash | Workspace: /path/to/workspace
원래 상태 표시줄: 디렉터리 | 브랜치 | 권한 | 모델 | ...
```

`position: below`로 바꾸면 원래 상태 표시줄이 먼저 나오고, 위의 사용자 지정 내용 두 줄이 바로 뒤에 온다.

여러 줄은 LF / CRLF로 나누고 각 줄의 앞뒤 공백과 빈 줄을 제거한다. `maxLines`를 넘는 줄은 버리며, 각 줄은 터미널의 사용 가능한
너비에서 자르고 자동 줄바꿈하지 않는다. 일반 모드와 전체 화면 모드 모두 입력, 상호작용, 원래 상태 표시줄의 공간을 먼저 확보하고, 높이가 부족하면 사용자 지정 줄을 줄이거나
숨기며, 창이 커지면 캐시한 내용을 복원한다. 스크립트 출력은 대화 기록에 남기지 않는다.

**`build-mode`는 확장 전체보다 우선한다**. `display: block`, `position: below`,
`colorMode: ansi`, `maxLines: 5`,
`custom-command`를 함께 설정해도 명령을 실행하거나 사용자 지정 줄을 추가하지 않고, 원래의 ANSI 없는 `[V]` 계약만 출력한다.
`tui.statusLine`이 없거나 빈 배열이거나 `custom-command`를 나열하지 않으면, 명령 설정만으로는 동작하지 않는다.

### 스크립트 색상

`colorMode`는 `plain` / `ansi`를 지원한다. 생략, 알 수 없는 값, `plain`은 원래의 회색 일반 텍스트를 유지한다.
`ansi`는 inline과 block 두 모드 모두에서 스크립트가 전경색과 배경색을 제어할 수 있게 한다. 색상은 스크립트 stdout에서 오며,
TUI는 진행률 막대, 할당량, 업무 필드를 정의하지 않는다. 사용자가 직접 API를 조회하고 캐시를 읽어 출력을 조합하면 된다.

예를 들어 `command`를 아래 스크립트로 지정하고 `display: block`, `position: below`,
`colorMode: ansi`를 설정하면 원래 상태 표시줄 아래에 색 텍스트 진행률 막대를 표시할 수 있다(백분율은 데모 값).

```sh
#!/bin/sh
printf '5시간 한도 [\033[32m████████\033[90m░░\033[0m] 79%% 남음\n'
printf '주간 한도  [\033[32m█████████\033[90m░\033[0m] 86%% 남음\n'
```

허용되는 ANSI SGR은 세미콜론 인자를 사용한다. 일반 / 밝은 16색 전경과 배경(30–37, 40–47, 90–97, 100–107),
256색(`38;5;n` / `48;5;n`), RGB(`38;2;r;g;b` / `48;2;r;g;b`), 재설정
(0, 39, 49). 색상 성분은 0–255로 제한한다. 굵게, 깜박임, 숨김 등 다른 속성이나 잘못된 색상 인자가 섞인
SGR은 통째로 버린다. 커서 이동, 화면 지우기, 터미널 제목, 하이퍼링크, 클립보드, 그 밖의 제어 명령은 항상 걸러 낸다.

여러 줄은 스크립트가 앞 줄 끝에 남긴 색을 이어받으며, 렌더링되는 각 줄 / 인라인 구간은 자른 뒤 색을 재설정해 구분 기호,
원래 상태 표시줄, 입력창, 채움 영역에 영향을 주지 않게 한다. 너비를 넘는 내용은 터미널 열 너비에서 자르며 줄바꿈하지 않는다. ANSI 명령은 열 너비를 차지하지 않는다.
터미널이 색상을 끈 경우(예: `NO_COLOR`)에는 일반 텍스트로 돌아간다. 실제 색상표와 RGB 표시 효과는 터미널 기능에 따라 결정된다.

### 트리거 시점

명령은 다음 이벤트에서 실행된다(stdin JSON의 `event` 필드가 원인을 나타낸다).

| event              | 시점                                 |
| ------------------ | ------------------------------------ |
| `startup`          | TUI 시작                             |
| `turn-end`         | 대화 한 턴 종료(busy → idle)         |
| `session-change`   | 활성 Session 변경(캐시 값을 먼저 비움) |
| `workspace-change` | 작업 디렉터리 변경(캐시 값을 먼저 비움) |
| `interval`         | `intervalSeconds`를 설정한 주기 갱신 |

명령은 직렬로 스케줄한다. 현재 결과를 기다리는 동안의 새 트리거는 뒤따르는 재실행 **한 번**으로 합치며(최신 이벤트 사용), 대기열에 쌓지 않는다.
시간 초과가 되면 이번 실행을 정산하고 파이프를 닫은 뒤 명령 프로세스 트리의 강제 종료를 시도한다. 명령이 종료 신호를 무시하거나 자식 프로세스가 계속
stdout을 붙잡아도 이후 갱신이 `close` 이벤트를 무한정 기다리지 않는다. POSIX는 독립 프로세스 그룹을 사용하고, Windows는 시스템의
`taskkill /T /F`를 사용하며, 사용할 수 없으면 루트 프로세스 종료로 대체한다.

### stdin 프로토콜(protocol 1)

명령의 stdin은 JSON 한 줄을 받는다(필드는 snake_case이며, 컨텍스트에 없는 필드는 생략한다).

```json
{
  "protocol": 1,
  "event": "turn-end",
  "session_id": "…",
  "workspace_dir": "/path/to/workspace",
  "model": "…",
  "session_title": "…",
  "tui_version": "0.5.0"
}
```

명령은 stdin을 무시하고 바로 출력해도 된다. 종료 코드가 `0`이고 시간 초과가 아닐 때에만 stdout을 채택하며, 성공했지만 출력이 비어 있으면 사용자 지정 표시를 숨긴다.
이것은 상태 명령 전용의 입력 프로토콜이다. 기존 스크립트를 연결하려면 필드를 맞춰야 하며, 다른 도구의 hooks 설정은 자동으로 가져오지 않는다.

### 동작 규약

| 상황                                    | 결과                                                       |
| --------------------------------------- | ---------------------------------------------------------- |
| 명령 성공(exit 0)                       | inline은 첫 줄, block은 설정에 따라 여러 줄 표시. 빈 출력이면 확장 숨김 |
| 명령 실패 / 시간 초과 / 실행 불가       | **마지막 성공 값 유지**, 깜박임과 오류 없음                |
| Session / workspace 변경                | 이전 값을 지우고, 먼저 실행한 명령의 늦은 결과는 버리며, 다시 실행한 뒤 표시 |
| 목록에 `build-mode` 포함                | `[V]`가 상태 표시줄을 독점. **명령을 전혀 실행하지 않으며** 여러 줄 영역도 표시하지 않음 |
| `customStatusLine.command` 미설정       | `custom-command` 항목은 조용히 렌더링하지 않으며 오류 없음 |
| `command`의 따옴표 짝 불일치 등 파싱 실패 | 해당 항목 비활성화, TUI는 정상 시작                      |
| stdout이 UTF-16 단위 8192개 초과        | 초과분 버림. 표시 줄 수와 줄당 너비는 별도 상한 적용       |

### 제한과 안전

- 명령은 `externalEditorCommand` 규칙으로 tokenize한다. POSIX에서는 **shell을 거치지 않으며** 파이프 / 리디렉션을 지원하지 않는다.
  필요하면 스크립트로 한 겹 감싼다. Windows에서는 shell을 통해 실행한다. 경로에 공백이 있으면 따옴표로 감싼다.
- 기본적으로 출력 색상을 제거한다. `colorMode: ansi`일 때에만 위의 색상 명령을 통과시키며, 터미널 제어 명령은 항상 걸러 낸다.
- 설정은 dataDir 수준의 `config.yaml`에서만 읽으며(신뢰 수준은 `externalEditorCommand`와 동일), 프로젝트 수준 출처는 지원하지 않는다.
- inline 렌더링 너비 상한은 약 60열이며, 좁은 터미널에서는 24 / 12열로 단계적으로 자른다. block은 터미널의 사용 가능한 콘텐츠 너비를 사용한다.

## Composer Tips 표시 규칙

- Tip은 유휴 conversation의 Composer 제목 줄 오른쪽에 있다. 상태 표시줄에 들어가지 않고 footer 줄 수를 늘리지 않으며, Session, Runtime, transcript에도 쓰지 않는다.
- 문구는 TUI에 내장된 읽기 전용 i18n 목록에서 오며, TUI locale에 따라 `en` 또는 `ko`를 사용한다. 네트워크에서 가져오지 않는다.
- 30초 시간 구간마다 하나를 결정적으로 고른다. Composer는 기존 다시 그리기 이벤트에 맞춰 갱신하며, Tips만을 위한 타이머는 만들지 않는다. 따라서 터미널이 멈춰 있을 때 문구만 바꾸려고 갱신하지 않으며, 다음 정상 다시 그리기에서 현재 시간 구간의 Tip을 바로 선택한다.
- 왼쪽의 Composer 모드와 조작 안내는 안정적으로 유지한다. 오른쪽에는 전체 Tip을 우선 표시하고, 공간이 부족하면 짧은 문구를 쓰며, 그래도 부족하면 구간 전체를 숨긴다.
- Welcome, 실행 중, Follow-up, Goal, 권한 / 질문 상호작용, 첨부 파일, 비어 있지 않은 Draft, 임시 안내는 모두 Tip보다 우선하며, 이때는 표시하지 않는다.
- Tips는 기본으로 켜져 있다. 끄려면 `~/.aura/config.yaml`에 다음을 설정한다.

```yaml
tui:
  showTips: false
```

## `[V]` 표식 형식(자동화 화면 판독)

`build-mode` item이 렌더링하는 `[V]` 줄은 자동화(예: 화면을 읽어 턴 상태를 판단하는 평가 시스템)를 위한 안정 프로토콜이다. 형식은 다음과 같다.

```
[V] seq=<base36> state=<state> session=<session-id|none> turn=<turn-id|none> request=<ref|none> agents=<active>/<total> background=<count>
```

`waiting=<count>`는 opt-in 확장 필드로, `AURA_TUI_STATUS_WAITING_FIELD=1`일 때에만 `agents=`와
`background=` 사이에 삽입한다. 운영 환경에 이미 배포된 이전 파서와 호환되도록 기본으로는 출력하지 않는다.

- **키 순서는 고정이며 줄 전체에 ANSI가 없다**. 파서는 위치로 추측하지 말고 키로 읽어야 한다. 알 수 없는 상태나 누락 필드는 fail closed해야 한다.
- **`seq`**: 현재 session 안에서 기계 판독 의미가 바뀔 때 증가하는 base36 순번. 새 상태 전이를 감지하는 용도이며, Runtime의
  turn id。
- **`session` / `turn`**: 원본 Runtime id(예: `mvs_41a0f678864f45118a737a176fd94daa`,
  `turn_550e8400-e29b-41d4-a716-446655440000`) 또는
  `none`. 소비자는 매핑을 관리할 필요 없이 이것으로 Runtime session / turn을 바로 연결할 수 있다. 내부 공백 문자는 `_`로 접어
  공백으로 나누는 파싱이 깨지지 않게 한다. TUI는 메시지를 제출할 때 먼저 로컬 turn id를 만들며, 이 id는 Runtime이 해당 턴의 첫 프레임을 보낸 뒤에야
  `turn`으로 게시한다. 그 전까지는 `state=run turn=none`이다. Runtime이 이 로컬 id를 반드시 채택하는 것은 아니다. 직접 전송이
  busy, 압축 중, 또는 이미 대기 중인 메시지 때문에 거부되어 Queue로 가면, 대기 메시지에는 Runtime이 turn id를 따로 할당하며, `turn`은 `none`을 유지한다.
  이 상태는 해당 Runtime turn이 나타날 때까지 이어진다.
- **`request` ref**: 소문자 base36 6자리 opaque token 또는
  `none`. 내부 id에서 안정적으로 매핑되며, 역산할 수 없고 전체 Runtime id를 노출하지 않는다.
- **`agents`**: 현재 루트 Session에서 아직 정산되지 않은 delegated member 수와 전체 수. `queued`, `running`, `waiting`은
  모두 active로 센다. 종료된 백그라운드 Agent도 Runtime이 루트 Session 알림의 정산을 보고하기 전까지는 active로 세며, 하위 Session
  기준으로 중복을 제거한다. 수는 0–9999로 제한한다. 이 필드는 `state`가 나타내는 루트 turn의 canonical outcome을 바꾸지 않는다. 최종 부모 Agent 보고가 필요한
  소비자는 turn 종료 상태 이후에도 `active=0`을 계속 기다릴 수 있다. 기본 Agent가 Bunny이면 예외이며, 「위임 작업이 정산되지 않았을 때의 종료 상태 투영」을 참고한다.
- **`waiting`**: `agents` 중 사용자 결정에 막혀 있는 delegated member 수(`agents`
  의 부분집합이며 항상 active 이하). active와 따로 보고하는 이유는 「사람을 기다림」이 「일하는 중」이 아니기 때문이다. 배정한 작업이
  `ask_user`를 호출했거나 도구 승인에서 멈추면, 그 Turn은 이미 끝났고 Session은 idle로 돌아간다. 이 요청이 결정 대기 상호작용으로 투영되면
  `state`는 `perm` / `ask`다. 투영되지 않으면 Bunny에서는 성공 투영이 `active>0` 때문에
  `run`으로 유지되고, 다른 Agent는 `done`을 게시한다. 조용한 멈춤을 감지하는 소비자는 `state`와 `waiting>0`을 함께 봐야 하며, 다음 하나만 봐서는 안 된다.
  `state`. 수는 0–9999로 제한하며, 바뀌면 `seq`가 증가한다.
- **`background`**: 현재 루트 Session에서 아직 정산되지 않은 백그라운드 작업 수(bash / workflow / custom. Agent는 제외하며
  `agents`에만 센다). Runtime 작업 목록의 `queued`, `running`, `stopping` 작업과, 종료되었지만 루트 Session 알림이 아직 정산되지 않은
  작업을 센다. 여전히 전경 도구 호출이 보유하며 자동으로 백그라운드로 넘어가지 않은 bash는 세지 않는다. 루트 turn 정산 후에는, 정산 이후에 시작한 작업 목록 조회가
  성공하기 전까지 최소 `1`을 보고해, 막 백그라운드로 넘어간 명령이 목록 미갱신 때문에 `0`으로 누락되지 않게 한다. 따라서 루트 turn이 끝날 때마다 잠깐
  `background=1`이 한 번 나타날 수 있다. 수는 0–9999로 제한하며, 바뀌면 `seq`는 증가하지만 `state`는 바뀌지 않는다. `state=done ... background=1`은
  루트 turn은 끝났지만 아직 백그라운드 작업이 실행 중이거나 그 결과가 Agent에게 전달되지 않았다는 뜻이다.
- **알림 정산**: `agents`와 `background`는 Runtime 작업 목록의 `notification` 사실을 공유한다. 작업이 끝나면
  Runtime은 작업마다 알림 수신 확인과 이를 받은 turn(새로 연 깨우기 turn 또는 주입된 실행 중 turn)을 같은 Turn
  ingress 기록에 쓴다. 알림이 steer에 들어갔거나(이 기록에 씀), 결과를 completed turn이 `task_output`으로 읽었거나, 사용자가
  그 작업을 중지하면 정산된 것으로 보며, 수신한 turn의 종료를 기다리지 않는다. 이후의 대기는 루트 turn의 `state`가 나타낸다. 실행 중 turn에 주입하면 루트 turn은
  원래 `run`이다. 깨우기 turn을 새로 열 때는 수신 확인 기록부터 TUI가 새 turn의 `run`을 투영하기까지 밀리초 수준의
  `state=done`과 계수 `0` 흔들림이 있을 수 있으므로, 최종 보고가 필요한 소비자는 `turn` ref 변화나 짧은 안정 구간을 함께 보고 판단해야 한다. 같은 Session에서
  1분 안에 깨우기가 3회를 넘으면 깨우기를 미룬다(최대 약 60s). 그동안 알림은 steer에 들어가지 않으므로 계수가 유지된다. Runtime이 알림 수신 확인을 읽지 못하면
  `notification`을 보고하지 않고 TUI는 정산된 것으로 처리하며, 작업 목록 자체는 이 때문에 실패하지 않는다. `build-mode`를 켠 TUI만 작업 목록에서
  하위 Agent 작업과 `notification`을 요청한다. 일반 상태 표시줄의 TUI는 bash / workflow / custom 작업만 나열하고 알림 수신 확인을 읽지 않는다.
- **`state`**: `ready`, `run`, `perm`, `ask`, `plan`, `done`, `fail`, `cancel`, `error` 중 하나다.
  `ready`는 SSE가 live이고 구조화 스냅샷이 active/retiring/queued
  turn이나 결정 대기 상호작용이 없음을 확인했을 때에만 게시한다. 시작, 로딩, 재연결, 재시도, 압축, 중지 중, 상호작용 제출 중은 모두 `run`으로 투영한다.
- **입력 대기**: `perm` / `ask` / `plan`은 안정적이고 조작 가능한 대기 상태이며, `turn`과
  `request`가 함께 있어야 한다. 제출하면 즉시 `run`으로 돌아가고 `request`를 지우며, 순간적인 `_submit` 상태는 게시하지 않는다.
  Ask / Plan 설문은 요청에 영속화된 소속 turn을 사용한다. 도구를 호출한 turn이 이미 끝났거나, Session을 다시 열어
  답변 대기 설문을 복원할 때에도 `ask` / `plan`을 유지하며, active turn이 없다는 이유로 `run`으로 되돌아가지 않는다.
  `AURA_TUI_RESULT_PATH`를 함께 켠 경우, 설문을 연 turn이 끝났다고 전체 작업이 완료된 것은 아니다. TUI는
  종료 상태를 만들기 전에 현재 Session / turn의 답변 대기 요청을 다시 읽어, 최종 답변이 잠시 없는 것을 `EMPTY_RESPONSE`로 판정하지 않으며,
  이 대기 단계에 `exec.result`를 추가하지도 않는다. 사용자가 답한 뒤의 turn에서 다시 질문할 수 있으며, 실제로 완료한
  후속 turn만 최종 결과를 출력한다. 빠른 답변은 도구 결과와 해당 turn의 설문 기록으로 대기 단계를 식별하며, 설문이
  여전히 pending인 것에 의존하지 않는다. 이 규칙은 일반 Ask, Plan 진입 확인, 계획 검토에 적용한다. 실제 빈 응답이나 실행 실패는 여전히 오류로 처리한다.
- **위임 작업이 정산되지 않았을 때의 종료 상태 투영**: 기본 Agent가 Bunny(`AURA_TUI_DEFAULT_AGENT=bunny`)일 때에만 적용한다. Bunny는
  작업 배정을 마치면 사용자에게 보고하고 자신의 Turn을 끝내지만, 작업 자체는 배정된 Session에 남아 있다. 자동화 드라이버는 종료 상태를 「결과를 거둬도 됨」으로 간주하는데(운영 중인 Vela/Ludus는
  `state=done`이 180초 동안 안정되면 거둔다), 이때 거두면 아직 실행 중인 하위 작업이 그대로 버려진다. 따라서 루트 turn이 성공했지만 `agents`
  active>0이면 `state`는 `run`을 유지하며 해당 turn의 `turn`을 계속 싣고, 배정한 Session이 모두 정산되어야
  `done`을 게시한다. 깨어난 마무리 Turn이 끝난 뒤에도 마찬가지다. 루트 Session 자신의 백그라운드 작업은 `background`에만 세며 종료 상태를 막지 않는다. 이 유지에는 상한이 있다(기본 30
  분, `AURA_TUI_STATUS_DELEGATED_HOLD_MAX_MS`로 조정). 시간이 지나면 종료 상태를 그대로 게시하고
  `delegated work never finished` 진단 한 줄을 써서, 이런 실행을 조용한 0점이 아니라 「하위 작업 미완료」로 분류할 수 있게 한다. 루트 turn에
  정산 기록이 끝내 없으면 같은 상한이 지난 뒤 `error turn=none`을 게시한다. `fail` / `cancel`은 이 규칙의 영향을 받지 않는다. 다른 Agent는
  원래 계약을 유지한다. `AURA_TUI_STATUS_DELEGATED_HOLD=0` / `=1`로 이 유지를 강제로 끄거나 켤 수 있다. 진단 줄이 가는 곳은
  [배포 문서](distribution.md)를 참고한다.
  결과 채널을 켜면 Runtime이 시작한 Bunny 턴(예: 하위 작업 보고 후 재작업이나 조용한 깨우기)은 최종 답변 없이 정상 종료할 수 있다.
  이때 TUI는 `refreshActiveDelegatedAgentCount`를 호출해 루트 Session의 미완료 위임 수를 갱신해 읽으며, 최대 2초를 기다린다.
  콜백이 예외를 던지거나 거부되거나 시간 초과되면 진단을 기록하고 원래의 `EMPTY_RESPONSE` 정산을 복원해, 결과 채널이 계속 멈춰 있지 않게 한다.
  갱신은 위임 뷰의 내결함 동작을 그대로 쓰므로, 매번 완전히 새로운 스냅샷을 얻는다고 보장하지 않는다.
  활성 하위 Agent나 정산되지 않은 완료 알림이 남아 있으면, 위의 유지 규칙에 쓰도록 해당 턴의 성공 상태를 보존하고
  이 대기 단계의 `exec.result`는 추가하지 않으며, session, turn, activeAgents가 담긴 결과 연기 진단을 기록한다.
  조용한 깨우기는 이전 턴에서 배정한 작업을 기다릴 수 있으며, 이번 턴에서 다시 배정할 필요가 없다. 실제 답변이 있으면 그대로 결과를 출력한다.
  미완료 위임이 없는 빈 답변, 다른 Agent의 빈 답변, 그리고 실패, 취소, 차단은 원래 계약을 유지한다.
  사용자가 직접 제출한 턴은 여전히 coordinator의 `requireAnswer` 검사를 거치며 이 예외를 적용하지 않는다.
  중간 대기 턴은 타이머가 결과를 채워 넣지 않는다. 상한까지 유지했거나, 유지를 껐거나, 위임 정산 후 후속 전달 턴이 없으면
  `[V]`가 해당 턴의 `done`을 표시해도 대응하는 결과 기록이 없을 수 있다. 소비자는 session과 turn으로 결과를 연결해야 하며,
  기록이 없는 것을 성공으로 간주하거나 이전 턴의 결과를 재사용해서는 안 된다. 자체 마감 시간이나 결과 누락 오류로 종료해야 한다.
- **저장된 답변 확인이 강등될 때의 종료 상태 투영**: `build-mode`
  에서 성공한 turn은 종료 상태를 게시하기 전에 루트 Session의 영속 기록을 한 번 다시 읽어 최종 Assistant 본문이 저장되었는지 확인한다. 확인이 미뤄지거나(루트 Session에 아직 활성 turn이 있음), 실패하거나, 2초 예산을 넘으면 이번 턴은 실패로 판정하며 code는
  `AUTOMATION_HISTORY_RECONCILIATION_FAILED` 또는 `AUTOMATION_HISTORY_RECONCILIATION_TIMEOUT`이다. 기본 Agent가
  Bunny이면 이것은 저장된 뷰를 다시 수화하는 것일 뿐이고 소비자가 실제로 가져가는 답변은 transcript에서 온다. 그래서 예산을 30초로 늘리며, 확인이 강등되어도 **해당 turn의 결과를 바꾸지 않는다**. 여전히 Runtime의 결론대로 종료 상태를 게시하고, transcript에 오류 cell 하나를 추가하며, 위 code가 담긴
  `durable history confirmation degraded` 진단 한 줄을 쓴다. `AURA_TUI_TERMINAL_RECONCILIATION_TIMEOUT_MS`로
  예산을 조정할 수 있다. 다시 수화할 때는 transcript를 먼저 비우고 저장된 메시지로 재구성하는데, 재구성한 단위에는 메시지 자체의 turn
  id가 붙고 메시지에 도구 호출이 함께 있으면 preamble로 투영되므로, 방금 끝난 turn은 재구성한 뷰에서 자주 찾을 수 없다. 그래서 게시 전에 실시간 transcript에서 해당 turn의 최종 답변을 폴백용으로 먼저 포착한다. 재구성한 뷰가 답변을 줄 수 있으면 재구성 결과를 따르고, 찾지 못할 때에만 포착한 값을 쓰며
  `recovered the delivered answer` 진단 한 줄을 써서, 이런 실행을 재구성 뷰가 정상인 실행과 구분할 수 있게 한다. 위의 설문과
  Bunny 위임 대기 턴을 제외하면, 최종 Assistant 본문이 정말 없는 turn은 여전히 `ExecResultV1`이 `EMPTY_RESPONSE`로 판정하고 `fail`로 분류한다.
- **종료 상태**: `done`, `fail`, `cancel`은 특정 turn의 canonical terminal state이며, `none`이 아닌
  `turn`이 있어야 한다. Runtime의 `blocked`는 `fail`로 합친다. `ExecResultV1.status`는 정확한 `blocked` 결과를 그대로 보존한다.
  유일한 예외는 Runtime이 어떤 프레임도 보내기 전에 실패하거나 취소된 제출이다(예: 열기 요청을 Runtime이 거부). 알려진
  Runtime turn이 없으므로 종료 상태는 `fail turn=none` 또는 `cancel turn=none`이다. 대응하는 `ExecResultV1` 기록에는 TUI
  로컬 turn id가 담기므로 `[V]`의 `turn`으로 연결할 수 없다.
  Runtime이 시작한 turn(Goal 이어 실행, 대기열 자동 전송 등)이 콘텐츠 심사로 중지되면, `exec.result`는 `failed`,
  `error.code`는 `CONTENT_WITHDRAWN`(답변 회수), `CONTENT_REVIEW_UNAVAILABLE`(심사에 사용할 결과 없음) 또는
  `CONTENT_REVIEW_AUTH_EXPIRED`(심사 인증 만료)이며, `EMPTY_RESPONSE`로 판정하지 않는다. transcript에는 심사 안내만 표시한다.
- **치명적 오류**: `error`는 항상
  `turn=none request=none`을 사용하며, 로그인 차단, 잘못된 상호작용 등 현재 turn에 귀속할 수 없는 오류를 다룬다. 자동화 소비자는 즉시 실패 처리해야 하며, Session을 재설정하거나 프로세스를 복구할 때까지 유지한다. 예외는 로그인 차단으로, 같은 Session 안에서 로그인을 마치면 바로 지워진다. 복구 가능한 재연결, history
  refresh 실패, 아직 canonical settle되지 않은 turn 이상은 계속 `run`으로 표시한다.
- **유일한 사실 출처**: `[V]`는 Automation Status
  Store가 Runtime/controller의 구조화된 사실만으로 관리하며, 사람이 읽는 Activity
  phase, Assistant 텍스트, transcript를 읽지 않고, spinner/idle 문구로 완료를 추론하지도 않는다.
- **읽기 전용 상태 줄**: 이 프로토콜은 pane 본문, 팝업 문구, transcript로 상호작용 상태를 추측할 것을 요구하지도 허용하지도 않는다.

Agent Team은 `sessionId`로 센다. delegation snapshot은 전체 복원에 쓰고, Runtime SSE는 멱등 갱신을 일으킨다. 종료 상태의 멤버는 active에서 빠지지만 total에는 계속 센다. 중복, 순서 뒤바뀜, 누락 이벤트는 계수에 영구적인 영향을 주지 않으며, 재연결 후 snapshot으로 복원할 수 있다.

예시:

```
[V] seq=c state=run session=mvs_41a0f678864f45118a737a176fd94daa turn=turn_550e8400-e29b-41d4-a716-446655440000 request=none agents=2/3 background=0       ← 이번 턴 실행 중
[V] seq=d state=perm session=mvs_41a0f678864f45118a737a176fd94daa turn=turn_550e8400-e29b-41d4-a716-446655440000 request=4d5e6f agents=2/3 background=0   ← 권한 결정 대기
[V] seq=e state=run session=mvs_41a0f678864f45118a737a176fd94daa turn=turn_550e8400-e29b-41d4-a716-446655440000 request=none agents=2/3 background=0      ← 결정 제출됨, Runtime 확인 대기
[V] seq=f state=done session=mvs_41a0f678864f45118a737a176fd94daa turn=turn_550e8400-e29b-41d4-a716-446655440000 request=none agents=1/3 background=0     ← 루트 turn은 성공, 아직 Agent 또는 보고가 정산되지 않음
[V] seq=g state=done session=mvs_41a0f678864f45118a737a176fd94daa turn=turn_550e8400-e29b-41d4-a716-446655440000 request=none agents=0/3 background=1     ← 루트 turn은 성공, 아직 백그라운드 작업이 Agent를 깨울 수 있음
[V] seq=h state=fail session=mvs_41a0f678864f45118a737a176fd94daa turn=turn_550e8400-e29b-41d4-a716-446655440000 request=none agents=1/3 background=0     ← 이번 턴 실패 또는 차단, 정확한 결과는 side channel에서 읽음
[V] seq=i state=error session=mvs_41a0f678864f45118a737a176fd94daa turn=none request=none agents=0/3 background=0      ← turn에 귀속되지 않는 치명적 오류
```

기본 Agent가 Bunny이면 `seq=f` 줄은 `state=run`을 유지하며, `agents` active가 0이 되어야 `done`을 게시한다.

완전한 상태 값(8자리 `seq`, 가장 긴 상태 `cancel`, `mvs_` + 32자리 16진수 session id, `turn_` +
UUID 형식 turn id, request ref, 네 자리 Agent 계수, 네 자리 대기 계수, 네 자리 백그라운드 작업 계수)은
**182열**이다. 평가 및 자동화 tmux는 최소
**190열**을 제공해야 한다. 이 너비보다 좁으면 TUI의 일반 축소 로직이 줄을 자를 수 있으며, 소비자는 불완전한 기록을 거부해야 하고 상태를 추측해서는 안 된다. Ludus의 기본 pane 너비는 이 요구보다 훨씬 크다.

## 적용 방식

- `/statusline`은 저장에 성공하면 바로 적용되며 재시작이 필요 없다. 쓰기는 현재 profile의 `tui.statusLine`만 갱신하고 다른 설정 필드는 보존한다. `config.yaml`이 심볼릭 링크이면 실제 대상을 원자적으로 갱신하고 링크를 유지한다. YAML은 다시 직렬화되므로 주석 형식은 보존하지 않는다.
- `config.yaml`을 직접 편집한 뒤에는 여전히 재시작해야 한다. 이번 단계에서는 파일의 외부 변경을 감시하지 않는다.
- `git-branch`나 `review-link`를 선택한 경우에만 상태 표시줄의 Git metadata 폴링(10초마다)을 시작한다. workspace가 바뀌거나 turn이 끝나면 바로 갱신한다. 숨기면 폴링을 멈추고 늦게 도착한 결과를 버리며, 다시 켜면 즉시 조회한다.
- `review-link`는 Runtime이 이미 알고 있고 아직 열려 있는 병합 요청만 표시한다. Turn이 끝날 때 현재 브랜치로 찾은 것이나, Agent가 `glab mr create` / `gh pr create`로 방금 만든 것이다. 상태 표시줄 자체는 GitHub / GitLab에 요청하지 않으며, 번호 색은 마지막으로 읽은 상태를 따른다. 빨간색은 파이프라인 실패 또는 충돌, 노란색은 수정 요청 또는 미해결 토론, 강조색은 파이프라인 실행 중, 초록색은 병합 가능, 나머지는 회색이다. 병합 요청이 병합되거나 닫히면 이 항목은 더 표시하지 않는다. 이 항목은 병합 요청 패널의 beta 스위치(`beta.reviewStatus`)와 함께 제공되며, 스위치가 꺼져 있으면 표시하지 않는다. 이 스위치는 현재 내부 사용자에게만 열려 있어, 외부 사용자에게는 이 항목이 계속 비어 있고 Agent가 새로 만든 MR도 표시되지 않는다. 이미 설정한 `review-link`는 고칠 필요가 없으며, 패널이 외부에 공개되면 이 항목이 다시 표시된다.
- 미리보기는 Git을 조회하거나 외부 명령을 실행하지 않는다. `custom-command`는 이미 있는 성공 출력만 보여 주며, 저장해 켠 뒤에야 설정된 명령을 실행한다. 끄면 캐시를 지우고 이후 트리거를 멈추며 늦은 결과를 버린다. 이미 시작한 프로세스는 원래의 시간 제한 정책대로 마무리한다. 빠르게 다시 켜도 이전 프로세스가 끝나기를 기다려, 실행 프로세스를 한 번에 최대 하나로 유지한다.

## 설명

- 이번 단계의 패널은 사용자 지정 명령 내용을 편집하지 않고 새 지표 산정 기준도 추가하지 않는다. 명령은 여전히 `tui.customStatusLine`으로 설정한다.
- 일반 상태 표시줄은 좁은 터미널에서 자동으로 「축소 / 제거」 처리를 한다. `[V]`
  기계 줄은 최소 180열이 필요하며, 그보다 좁으면 파싱 가능성을 보장하지 않는다.

# 프로젝트 수준 MCP 설정

로컬 Runtime은 현재 session의 주 작업 디렉터리를 기준으로 `.mcp.json`을 읽으며, Desktop, Aura Code 대화형 TUI, `aura exec`, `aura acp`, 그리고 같은 Runtime을 쓰는 CLI가 이 기능을 공유한다. 가져오기는 필요 없지만, 먼저 `aura mcp trust`로 해당 파일을 승인해야 한다. 승인 전에는 명령을 실행하지 않고 어떤 주소에도 접속하지 않는다.

```json
{
  "mcpServers": {
    "repo-tools": {
      "command": "node",
      "args": ["./tools/mcp-server.js"],
      "env": { "API_TOKEN": "${REPO_API_TOKEN}" }
    },
    "docs": {
      "type": "http",
      "url": "${DOCS_MCP_URL:-https://example.com/mcp}",
      "headers": { "Authorization": "Bearer ${DOCS_TOKEN}" }
    }
  }
}
```

## 자동 로드와 연결

- Runtime은 session의 canonical `workspaceDir`에서 설정을 읽는다. 클라이언트 유형이 다르다고 프로젝트 파일을 건너뛰지 않으며, 프로젝트 경로는 Runtime 프로세스를 시작할 때의 cwd에 의존하지 않는다.
- 설정을 읽거나 목록을 표시하는 것만으로는 MCP를 시작하지 않는다. 실제 turn에서 도구를 탐색하거나 호출할 때 Runtime이 유효하고 비활성화되지 않은 server에 자동 연결한다.
- stdio 연결은 프로젝트 설정의 명령을 실행하고 원격 연결은 설정된 URL에 접속하므로, 승인된 파일에만 적용한다. `aura mcp trust`는 변수를 확장하지 않은 명령과 주소를 보여 주고, 확인하면 프로젝트의 canonical 디렉터리와 파일 원문의 SHA-256을 데이터 디렉터리의 `project-mcp-trust.json`에 기록한다.
- 승인은 해당 디렉터리와 해당 파일 원문에만 유효하다. 파일을 수정하거나 다른 checkout 또는 worktree로 바꾸면 다시 승인해야 한다. 명령에는 대화형 터미널이 필요하다. 무인 실행에서는 server를 profile의 `mcp.json`에 적는다.
- 도구를 탐색하거나 호출하기 전에 설정을 다시 읽는다. 파일 내용이나 확장된 환경 변수가 바뀌면 이전 project 호출을 중단하고 이전 연결을 닫는다. 파일 내용이 바뀌면 다시 승인해야 하고, 환경 변수만 바뀌면 이후 요청이 자동으로 새 값을 쓴다.
- `.mcp.json`에서 `enabled: false`로 항목을 끌 수 있다. 파일을 삭제하거나 파일 전체가 유효하지 않으면 프로젝트 계층을 제거하고 같은 이름의 profile 설정을 복원한다.
- 파일은 항상 읽기 전용이며, profile의 `mcp.json`으로 가져오거나 되쓰지 않는다.

## 프로젝트 경계와 형식

- 주 작업 디렉터리의 `.mcp.json`만 읽으며, 상위로 탐색하거나 `/add-dir`를 스캔하지 않는다. 하위 디렉터리에서 시작해 session의 주 디렉터리가 그 하위 디렉터리이면 그 안의 파일만 읽는다.
- stdio, `http`, `streamable-http`, `sse`를 지원한다. 지원하지 않는 transport는 오류를 표시한다.
- `command`, `args`, `env`, `url`, `headers`는 `${VAR}`, `${VAR:-default}`를 지원한다. 변수가 없으면 해당 server를 끄고 변수 이름을 표시하며, 변수 값은 다시 출력하지 않는다.
- 양의 정수 `timeout`(밀리초)을 지원한다. Runtime 내부 필드(builtin, tools, metadata 등)는 프로젝트 파일에서 로드하지 않는다.
- stdio cwd와 MCP `roots/list`는 모두 canonical 주 프로젝트 디렉터리를 사용한다. 원격 MCP도 이 root를 받는다. HTTP 자격 증명은 origin을 넘는 리디렉션에 실을 수 없다.
- 파일은 최대 1 MiB이며 프로젝트 안의 일반 파일이어야 한다. 프로젝트 안의 파일을 가리키는 symlink는 허용한다. 잘못된 JSON, 읽기 실패, 이름 정규화 충돌은 파일 전체를 무효화한다. 개별 server의 오류는 다른 유효한 server를 막지 않는다. 프로젝트 디렉터리가 삭제되어도 profile과 builtin은 계속 사용할 수 있다.

## 동일 이름 규칙과 상태

일반 설정의 이름이 같으면 **ACP session > project > profile** 순으로 항목 전체를 대체하며, 출처를 넘어 URL, command, env, headers를 이어 붙이지 않는다. 승인된 파일의 비활성 또는 오류 project entry도 같은 이름의 profile entry를 가려, 몰래 다른 대상에 연결하는 일을 막는다. 승인되지 않은 파일은 어떤 profile entry도 가리지 않는다. 예약된 builtin 이름은 프로젝트 설정으로 덮어쓸 수 없다. 플러그인은 여전히 플러그인 Runtime이 독립적으로 관리한다.

설정, 연결, 오류 상태는 session, canonical 프로젝트 디렉터리, 설정 버전별로 격리한다. ACP 클라이언트가 주입한 설정을 지워도 프로젝트 파일 설정은 지워지지 않는다. 세션을 삭제하면 공용 Runtime 생명주기를 통해 프로젝트 및 클라이언트 연결을 정리한다.

- TUI `/mcp`: 현재 session의 Built-in, User-configured, Project, Client session 설정과 상태를 표시한다.
- TUI `/mcp reload`: 다시 읽어 표시한다. `/mcp <filter>`는 server 이름으로 필터링한다. 승인은 `aura mcp trust`로만 할 수 있으며 `/mcp`에는 승인 동작이 없다.
- ACP `/mcp <filter>`: 현재 ACP session의 유효 설정을 나열한다.
- 검사 인터페이스는 args, env, headers, URL query를 다시 출력하지 않는다. 전역 MCP 관리는 계속 profile 파일을 다루며, 프로젝트 파일 변경은 프로젝트에서 직접 한다.

연결에 성공하면 상태는 `available`, 연결 전이면 `configured`, 비활성 또는 무효이면 `disabled` / `error`다. 승인되지 않은 server는 `disabled`로 표시하고 `aura mcp trust`를 실행하라고 안내하며, 검사 인터페이스는 `approvalRequired: true`도 함께 반환한다.

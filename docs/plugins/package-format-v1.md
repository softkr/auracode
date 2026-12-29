# Aura Code Plugin Package Format V1

이 문서는 Aura Code Plugin V1의 패키지 구조, manifest 참조, archive 안전 경계, digest
알고리즘을 정의한다. 이 문서와 저장소에 checked-in된 vectors를 기준으로 한다.

## 1. 패키지 경계

Plugin 하나는 독립된 package root다.

```text
<plugin-name>/
  .aura-plugin/plugin.json
  <icon>
  *.mcp.json
  skills/<skill-name>/SKILL.md
  hooks/hooks.json
  bindings/<binding-name>.binding.json
  <기능 파일이 참조하는 기타 일반 파일>
```

- package 루트 디렉터리에 `.aura-plugin/plugin.json`이 직접 있어야 하며, Plugin 디렉터리를 한 겹 더 씌우면 안 된다.
- `content_digest`는 해당 package root의 전체 파일 트리를 포괄한다.
- manifest의 모든 경로는 package root 기준 상대 경로이며 `/`를 사용한다. manifest 자체를 기준으로 해석하면 안 된다.
- manifest가 참조하지 않는 일반 파일도 패키지에 속하며, digest와 안전 상한 집계에 포함해야 한다.
- Plugin name은 package 디렉터리 이름 및 manifest `name`과 완전히 같아야 한다.

Aura Code는 루트의 `plugin.json`, `.claude-plugin/plugin.json`,
`.codex-plugin/plugin.json` 형식의 패키지도 읽을 수 있다. 이들은 이 문서의 manifest 및 경로 규칙을 적용받지 않는다.

## 2. Manifest와 기능 파일

manifest는 다음을 사용한다.
[`plugin-v1.schema.json`](../../schemas/plugins/plugin-v1.schema.json). V1은 MCP, Skill,
동기 command Hook, 선택적 Host Binding을 포함한다.

- `mcpServers`: 하나 이상의 `*.mcp.json`을 참조한다. 각 파일은
  [`mcp-v1.schema.json`](../../schemas/plugins/mcp-v1.schema.json)을 따르며, 파일 안에서는
  `{ "schemaVersion": 1, "mcpServers": { "<name>": <config> } }`；
- `skills`: `skills/<skill-name>/SKILL.md`를 참조한다. 본문은 BOM 없는 UTF-8이어야 하고 YAML
  frontmatter로 시작해야 한다. frontmatter에는 최소한 디렉터리와 일치하는 `name`과 비어 있지 않은 `description`이 있어야 한다.
- 선택적 `hooks`: 하나 이상의 package-relative JSON 파일을 참조한다. 파일 최상위에는
  `{"hooks":{"<Event>":[{"matcher":"...","hooks":[...]}]}}`를 사용한다. 세 번째 판은
  `type=command`이고 `async=true`를 선언하지 않은 handler만 세고 실행한다. 패키지당 실행 가능한 handler는 최대 64개,
  handler당 `timeout`은 1～10초다. `args`, `shell`, `if`, `asyncRewake` 같은 호환 확장 필드가 있으면
  해당 handler는 건너뛰고 `hookCount`에 포함하지 않으며, 그 command 경로, timeout, Windows
  override도 더 이상 검증하지 않는다. 실행을 수용한 동기 command handler의 경우 명시한 `timeout`, `commandWindows`는
  유효한 값이어야 한다. 그 밖의 알 수 없는 handler 필드는 무시되며 실행 동작이나 개수를 바꾸지 않는다. 작성할 때 이 필드에 의존하지 않는다.
  비동기 command와 다른 handler 유형 때문에 같은 패키지의
  MCP, Skill, 유효한 Hook이 무효화되지는 않는다. `matcher`는 정확한 이름이나 `|`로 구분한 정확한
  alternatives를 권장한다(쉼표 구분도 허용). matcher 총길이는 256을 넘지 않는다. `UserPromptSubmit`과 `Stop`은
  비어 있지 않은 문자열인지와 길이를 검사한 뒤 matcher 내용을 무시하므로 생략을 권장한다. 다른 이벤트는 정규식 matcher를 받지 않는다.
  도구 matcher는 대소문자를 구분하며, Aura Code 네이티브 이름(`bash`, `read`, `write`, `edit`,
  `task`)을 사용해야 하고, 호환 계층의 별칭(`Bash`, `Read`, `Write`, `Edit`, `Agent`)은 사용할 수 없다. `*`는 명시적인
  전체 일치를 뜻한다.

선택적 `hostBindings`는 `bindings/<name>.binding.json`을 참조한다. 생략하거나 `[]`이면 Host 기능을 선언하지 않은 것이다.
선언한 경우에도 경로, 중복 참조, Binding 구조, 필수 Skill의 패키지 내 참조를 엄격히 검사하며, 알 수 없는 필드는 여전히 거부한다.
이 확장은 manifest의 `schemaVersion: 1`을 바꾸지 않는다.
자세한 내용은 [Host Binding 확장](host-bindings.md)을 참고한다.

Hook command의 cwd는 Plugin package가 아니라 현재 turn workspace다. Runtime은
`PLUGIN_ROOT`(및 호환 형식에 해당하는 root 변수)를 제공한다. 패키지 안의 스크립트는 인터프리터를 명시하고 이 루트를 기준으로 참조해야 한다.
예: `bash "$PLUGIN_ROOT/scripts/cleanup.sh"`. archive는 executable bit를 보존하지 않으므로
`.sh`를 직접 실행하지 말고, 호스트 머신의 스크립트 경로도 참조하지 않는다.
Windows override는 정식 필드 `commandWindows`를 사용하며 Windows 기본 shell이 실행한다. Runtime은
shell을 시작하기 전에 `${PLUGIN_ROOT}`를 확장하므로 양쪽에서 모두 쓸 수 있다. Windows는 `%PLUGIN_ROOT%`도 받지만,
중괄호 없는 `$PLUGIN_ROOT`는 받지 않는다. Node 스크립트는
`node "%PLUGIN_ROOT%\scripts\hook.mjs"`를 사용할 수 있고, 패키지 안의 PowerShell 스크립트는
`powershell -File %PLUGIN_ROOT%\scripts\cleanup.ps1`(또는 `pwsh`)을 사용해야 한다.
실행 환경에 `node` 같은 외부 인터프리터가 반드시 설치되어 있는 것은 아니다.

`plugin.json`의 `category`는 다음 표시 문자열 중 하나여야 한다.

```text
Office
Studio
Design & Sites
Code
Business
Sales
Productivity
Science & Healthcare
Education
Other
```

`version`은 완전한 SemVer여야 하며 끝에 줄바꿈이 올 수 없다. 모든 schema의 식별자 및 경로 정규식은 전체
일치를 요구한다. JSON Schema 정규식은 명시적인 문자열 끝 단언을 사용해, `$`가 끝의 줄바꿈을 받아들이는 것을 막는다.

`exampleQueries`는 문자열 배열이며 빈 배열을 허용하고, 최대 3개, 항목당 최대 4,096자다.
각 실제 요소는 trim 후
비어 있지 않아야 한다. 선택 필드 `displayName`과 필수 필드 `author`는 모두 trim 후 비어 있지 않아야 하며, 각각 1,024
UTF-8 bytes를 넘을 수 없다. `icon`은 필수이며 기본/밝은 테마 Logo를 나타낸다. 선택 필드 `darkIcon`은 어두운 테마 Logo를 나타내며, 없으면
`icon`으로 폴백한다. 둘 다 PNG, JPEG, WebP만 허용한다.

MCP V1은 다음만 허용한다.

- `type: "stdio"`: `command`가 필수다. `command`는 PATH에 있는 인터프리터/실행 파일 이름이어야 하며
  `/`나 `\\`를 포함할 수 없다. 인자에는 POSIX, Windows drive, UNC 절대 경로를 쓸 수 없다. 패키지 안의 스크립트는 인자에
  명시적 상대 경로로 참조하며, 런타임이 package root 기준으로 해석한다.
- `type: "streamable-http"`: `url`이 필수다.
- `type: "sse"`: `url`이 필수다.

V1은 `type: "http"` alias, `auth`, OAuth, refresh 필드를 받지 않는다. 다른 형식의 호환 reader가
받아들이는 추가 입력은 이 schema에 속하지 않는다.

모든 JSON 파일은 BOM 없는 UTF-8의 JSON object다. JSON 공백과 key 순서는 런타임이 다시
canonicalize하지 않는다. 이것들은 일반 파일 바이트이므로 바뀌면 `content_digest`가 달라진다.

V1은 `name+version`마다 universal package가 하나뿐이며, OS/arch variant, 설치 스크립트,
post-install step이 없다. 패키지는 symlink, 소스 checkout의 executable bit, 플랫폼 전용 native binary에 의존할 수 없다.
스크립트가 필요하면 선언된 크로스 플랫폼 인터프리터로 명시적으로 실행해야 한다.

## 3. Universal path contract

V1은 Windows, macOS, Linux에서 동일한 파일 트리를 얻기 위해 portable ASCII path만 받는다.

- archive entry와 manifest reference는 상대 POSIX path여야 한다.
- segment는 `[A-Za-z0-9._-]+`만 허용하며, `.`과 `..` segment는 금지한다.
- 절대 경로, 드라이브 문자, UNC, 백슬래시, 빈 segment, NUL, 제어 문자를 금지한다. regular file entry와
  manifest reference는 끝의 `/`를 금지한다. ZIP directory entry가 있다면 정확히 하나의 `/`로
  끝나야 하며, reader는 이를 제거한 뒤 같은 규칙으로 검증한다.
- segment당 최대 128 bytes, 전체 path는 최대 512 bytes, segment는 최대 16개다.
- Windows reserved basename（`CON`、`PRN`、`AUX`、`NUL`、`COM1`…`COM9`、
  `LPT1`…`LPT9`, 확장자가 붙은 형태 포함) 금지.
- exact duplicate, ASCII case-insensitive collision, file/parent 유형 충돌을 모두 거부한다.
- symlink, hardlink, device, FIFO, socket 및 기타 일반 파일이 아닌 entry를 모두 거부한다.

파일 내용은 임의의 bytes일 수 있다. 텍스트 형식을 요구하는 파일은 해당 schema/validator가 UTF-8을 검증한다. 따라서
중국어 등 Unicode 내용은 유효하지만, V1 파일 이름은 portable ASCII만 사용한다. 향후 Unicode path가 필요하면
digest/path contract 버전을 새로 추가해야 하며 V1을 수정할 수 없다.

## 4. 고정 안전 상한

런타임은 대상 디렉터리에 쓰기 전에 동일한 fail-closed 검사를 실행해야 한다.

| 항목 | V1 상한 |
| --- | ---: |
| archive 원본 바이트 | 64 MiB |
| archive entries(디렉터리 포함) | 2,048 |
| regular files | 1,024 |
| 단일 파일의 압축 해제 바이트 | 16 MiB |
| 모든 regular files의 압축 해제 총바이트 | 64 MiB |
| path bytes | 512 |
| segment bytes | 128 |
| path segments | 16 |

V1 archive는 wrapper directory가 없는 ZIP이며 `STORE`(method 0)만 허용한다.

- encryption, data descriptor, ZIP64, multi-disk, archive/entry comment, extra field를 허용하지 않는다.
- directory entry는 0바이트 `STORE` entry여야 하며 digest에 포함하지 않는다. 결정적 archive는
  directory entry를 출력하지 않는다.
- `STORE`는 declared compressed size가 uncompressed size와 같도록 요구하므로, 형식 차원에서 압축 폭탄을 제거한다.
- 그래도 reader는 archive 크기, entry 수, 단일 파일 및 누적 실제 기록 바이트를 모두 검증해야 하며, central directory만 믿어서는 안 된다.
- 검증과 압축 해제는 임시 디렉터리에 쓴다. 모두 성공하고 `content_digest`를 통과한 뒤에만 원자적으로 게시한다.

## 5. `content_digest`

V1 출력 형식:

```text
sha256-tree-v1:<64 lowercase hex>
```

입력은 3, 4절의 검증을 통과한 모든 regular files다. directory, mode, mtime, uid/gid, archive
entry 순서는 digest에 반영하지 않는다. 따라서 빈 디렉터리는 결과에 영향이 없다. 파일 내용은 원본 bytes 그대로 반영한다.

알고리즘:

1. relative path를 ASCII bytes로 인코딩하고 path bytes 오름차순으로 정렬한다.
2. SHA-256을 초기화하고 다음 순서로 기록한다.

```text
ASCII "AURA-PLUGIN-CONTENT-DIGEST" + 0x00
uint32_be(1)                         # contract version
uint32_be(file_count)
for each file:
  byte 0x46                          # "F"
  uint32_be(path_byte_length)
  path_bytes
  uint64_be(content_byte_length)
  content_bytes
```

3. SHA-256 소문자 hex에 `sha256-tree-v1:` 접두사를 붙인다.

길이 필드 덕분에 path/content 경계에 모호함이 없다. 구현은 streaming 방식으로 hash를 갱신하고, 파일을 읽는 동안
누적 바이트 상한을 다시 적용해야 한다.

## 6. Deterministic archive와 `archive_sha256`

결정적 ZIP은 다음 V1 규칙으로 생성한다.

- regular files는 relative path bytes 오름차순이다.
- file entry만 쓰며 compression method는 `STORE`로 고정한다.
- `version made by`는 Unix 2.0(OS=3, version=20)으로, `version needed to extract`는
  1.0(10)으로 고정한다.
- DOS timestamp는 `1980-01-01 00:00:00`으로 고정한다.
- internal attributes는 0으로, external attributes는 Unix regular file `0100644`를
  16비트 왼쪽 시프트한 값으로 고정하며, 소스 checkout mode에 의존하지 않는다.
- path는 모두 ASCII이므로 general-purpose bit flag는 0으로 고정한다. extra field, entry comment,
  archive comment는 모두 비운다.
- archive root가 곧 package root다.

`archive_sha256`은 최종 ZIP 전체 원본 바이트의 SHA-256 소문자 64자리 hex이며 접두사가 없다. 런타임은 먼저
실제로 내려받은 bytes만 검증하면 되고 ZIP을 다시 만들 필요가 없다. `archive_sha256`을 통과한 뒤에도 entry 안전 검증과
`content_digest`를 실행해야 하며, 둘은 서로를 대체할 수 없다.

## 7. Reference vectors

[`content-digest-v1.source.json`](../../test-vectors/plugins/content-digest-v1.source.json)은 실제 파일 트리와
동등한 가상 entry로 허용 및 거부 시나리오를 기술하며, 생성 결과는 다음에 고정되어 있다.
[`content-digest-v1.expected.json`](../../test-vectors/plugins/content-digest-v1.expected.json)。

vector의 `valid`는 path/archive/digest contract가 해당 가상 파일 트리를 받아들인다는 뜻일 뿐,
Plugin manifest, Skill frontmatter, MCP schema 등의 의미 검증을 통과했다는 뜻은 아니다. 예를 들어 empty tree는
명확히 정의된 tree digest를 갖지만 사용할 수 있는 Plugin은 아니다.

유효 vectors는 빈 트리, 정렬, 빈 디렉터리, mode/mtime 무시, 빈 파일, UTF-8 내용을 다룬다. 거부 vectors는
traversal, 백슬래시, Unicode path, 대소문자/중복 충돌, Windows reserved name, symlink,
특수 파일, STORE 이외의 압축 방식, 단일 파일/누적 크기 경계를 다룬다.

어떤 언어의 구현이든 checked-in expected vectors를 직접 읽어 테스트해야 한다. 의도적으로 contract
버전을 추가하거나 의미를 바꾸지 않는 시나리오를 보충할 때에만 expected vectors를 갱신하고 diff를 review한다.

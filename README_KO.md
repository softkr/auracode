<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/wordmark-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="docs/assets/wordmark-light.svg">
    <img src="docs/assets/wordmark-light.svg" alt="Aura Code" width="180">
  </picture>
</p>

<h1 align="center">Aura Code</h1>
<p align="center">오픈소스 Agentic Coding Harness 겸 로컬 런타임 —— 대화형 터미널 TUI, Headless CLI, TypeScript 및 Python SDK, ACP 서버, Bunny 다중 작업 흐름 코디네이터를 제공합니다.</p>
<p align="center">
  <a href="#빠른-시작"><strong>설치</strong></a> ·
  <a href="#핵심-기능">핵심 기능</a> ·
  <a href="#다중-진입점과-sdk">SDK와 ACP</a> ·
  <a href="#bunny-코디네이터-미리보기">Bunny 미리보기</a> ·
  <a href="docs/README.md">문서</a> ·
  <a href="CONTRIBUTING.md">기여하기</a>
</p>
<p align="center"><a href="README.md">English</a> · <strong>한국어</strong></p>
<p align="center">
  <img src="docs/assets/source-preview.svg" alt="Source preview">
  <img src="docs/assets/bun.svg" alt="런타임: Bun 1.5.0 이상">
  <a href="LICENSE-STATUS.md"><img src="docs/assets/license.svg" alt="First-party default license: MIT"></a>
</p>

<p align="center">
  <img src="docs/assets/tui.svg" alt="작업 중인 Aura Code 화면: 표로 정리된 작업 단계, 답변, 할 일 목록, 입력창" width="840">
</p>

**Aura Code(`aura`, v0.9.0)**는 대화형 터미널 코딩 Agent와 프로세스 내장 Agentic Runtime을 하나로 합쳤습니다. BYOK로 OpenAI, Anthropic, 네이티브 Google Gemini 프로토콜 호환 모델을 연결할 수 있습니다. 터미널에서 대화형으로 개발하든, CI 파이프라인에서 일괄 처리하든, TypeScript와 Python 코드에서 호출하든, Agent Client Protocol(ACP)을 지원하는 에디터에서 쓰든, 모두 같은 세션과 도구 런타임을 공유합니다. Aura Code는 [Bun](https://bun.sh)에서 실행됩니다.

Aura Code는 어떤 벤더 계정도 요구하지 않고 텔레메트리 데이터를 보내지 않습니다. 모델은 직접 설정한 API Key 제공자 또는 ChatGPT(Codex) 로그인으로 사용합니다. 웹 검색은 계정 없이 사용할 수 있고, 그 밖의 기능은 [MCP 서버와 GitHub 플러그인](docs/examples.md#6-add-more-services)으로 추가할 수 있습니다. 서드파티 출처와 라이선스는 [서드파티 고지](THIRD_PARTY_NOTICES.md)를 참고하세요.

| 핵심 축 | 저장소에 공개된 기능 |
| --- | --- |
| **Bunny 코디네이터(미리보기)** | 여러 업무를 병렬로 다루는 “AI Chief” 장기 메인 대화. SQLite 작업 상태 장부, 구간별 컨텍스트 압축, 다중 업무 작업 흐름(`/space`), 백그라운드 위임 작업, 산출물 탐색 패널(`/library`)을 내장합니다. |
| **PTC와 컨텍스트 엔지니어링** | QuickJS WebAssembly 샌드박스 도구 오케스트레이션(`run_code`)이 기본으로 켜져 있고, 세션 단위 `store` / `load`와 스크립트 재사용을 지원하며, 사용 가능한 명령과 실패한 경로를 보존하는 캐시 친화적 자동 압축을 제공합니다. |
| **여러 진입점의 통합 런타임** | 대화형 터미널 TUI(`aura`), Headless CI 실행과 코드 리뷰(`aura exec` / `exec review`), [TypeScript](packages/code-sdk/README.md) 및 [Python](packages/code-sdk-python/README.md) SDK, ACP 에디터 서버(`aura acp`). |
| **개방형 모델, MCP, 샌드박스** | 네 가지 프로토콜 BYOK(OpenAI, Anthropic, Gemini), 멀티모달 용량 예산, 원격 MCP OAuth + `tool_search` 필요 시 공개, Plugin V1 + Hooks, 헤드리스 브라우저 `run_script`, 네이티브 시스템 샌드박스를 지원합니다. |

<p align="center"><a href="docs/architecture.md">런타임 아키텍처 경계 알아보기 →</a> · <a href="packages/tui/CHANGELOG.ko.md">변경 이력 보기 →</a></p>

## 핵심 기능

### 눈이 편한 터미널

- **바로 뜨는 첫 화면**: 두 번째 실행부터 `aura`는 앱이 다 로딩되기 전에 시작 화면을 먼저 그립니다. 그동안 입력한 글자는 입력창에 그대로 들어갑니다. 트루컬러를 지원하는 터미널이 필요합니다.
- **눈에 편한 색**: 기본 색은 한국 도자기의 백자, 청자, 황토, 청화에서 가져왔으며 형광색과 순백색을 쓰지 않습니다. 작업 단계는 한 일, 대상, 숫자를 한 줄에 표처럼 보여 줍니다.
- **적은 움직임**: 실행 중에는 스피너 대신 입력창 위의 선에서 부드러운 빛이 천천히 움직입니다. `config.yaml`의 `tui.motion: off`로 멈출 수 있습니다. [첫 화면, 색, 움직임](docs/tui-capabilities.md#first-screen-colors-and-motion)(영어)을 참고하세요.

### Agentic Harness와 프로그래밍 방식 도구 오케스트레이션(PTC)

- **QuickJS 샌드박스 도구 오케스트레이션 기본 활성화(`run_code`)**: Agent는 턴마다 도구를 한 번씩 왕복 호출할 필요 없이, 내장 QuickJS WebAssembly 샌드박스에서 JavaScript 프로그램을 작성해 `read`, `grep`, `glob`, `web_fetch` 등의 호출을 한 턴에 동시에 오케스트레이션합니다. 큰 출력의 필터링과 구조화 집계를 샌드박스 안에서 끝내고 간결한 결론만 모델 컨텍스트로 가져옵니다. 선택 기능인 세션 단위 `store` / `load`(`beta.ptcStore`)와 재사용 스크립트(`beta.ptcScripts`)로 여러 단계 작업의 컨텍스트 팽창을 더 줄일 수 있습니다. 기존의 직접 호출 방식이 필요하면 `--no-ptc`를 전달하세요.
- **캐시 친화적 컨텍스트 압축**: Token 예산에 따라 압축을 자동 실행합니다(`compactionTriggerAt`, 별도의 `compaction.model`, BYOK 프롬프트 캐시 접두사 재사용 지원). 긴 대화를 요약하면서도 바로 재사용할 수 있는 명령과 이미 배제한 실패 경로를 보존합니다. 언제든 `/context`, `/compact`, `/fork`, `/rewind`로 세션 기록을 살펴보거나 재구성할 수 있습니다.
- **복원력 높은 장시간 실행**: 통합 재시도 예산이 `Retry-After`와 속도 제한 초기화 응답 헤더를 자동으로 따르며, 끊긴 스트림 이어받기, 반복 루프 감지, 사고(thinking)가 출력 한도를 소진했을 때의 자동 간소화 재시도를 지원합니다.

### 다중 에이전트 협업, 동시 곁가지 질문, Bunny 코디네이터

- **Subagents와 24시간 백그라운드 작업**: 코드 검색, 개발, 인수 검증을 내장 하위 에이전트(`explore`, `worker`, `verifier`), 사용자 정의 Agent 또는 플러그인 하위 에이전트에 위임할 수 있습니다. 백그라운드 Shell 명령은 최대 24시간의 `timeout_ms`(`86400000` ms)를 지원하며, `/tasks`로 진행 상황을 실시간으로 볼 수 있습니다.
- **동시 곁가지 질문(`/btw`)**: 메인 작업이 오래 실행되는 동안에도 언제든 `/btw`(ACP 에디터 쪽의 `aura/session/btw` 포함)로 가장 최근에 커밋된 경계를 기준으로 곁가지 질문을 동시에 던질 수 있습니다. 메인 작업 실행을 끊지 않고 메인 대화 컨텍스트도 오염시키지 않습니다.
- **Plan, 코드 리뷰, `/goal` 목표 자율 수행**: `Shift+Tab`(또는 `/plan`, `Ctrl+O`로 전문 펼치기)으로 계획 모드를 전환하고, `/review` 또는 `aura exec review`로 로컬 Git 변경 사항을 리뷰하며, `/goal`로 Token 예산이 있는 여러 턴의 자율 목표를 설정합니다. 소스/테스트 빌드에서는 `/advisor`(`--advisor`)로 두 번째 모델을 붙여 아키텍처 트레이드오프를 검토받을 수 있습니다.
- **Bunny 코디네이터(아키텍처 미리보기)**: 다중 작업 흐름을 조율하는 “AI 비서실장” 런타임(`packages/local-runtime-v2/src/service/bunny`)이 저장소에 전부 공개되어 있습니다. SQLite 작업 상태 장부, 구간별 컨텍스트 압축, 다중 업무 작업 흐름(`/space`), 백그라운드 위임 작업과 산출물 패널(`/library`)을 내장합니다.

### 개방형 모델 생태계, 멀티모달 입력, 안전한 확장

- **네 가지 프로토콜 BYOK**: `anthropic-messages`, `openai-completions`, `openai-responses`, 네이티브 `google-generative-ai`(Gemini) 프로토콜의 사용자 지정 엔드포인트를 연결할 수 있으며, 다중 Key 순환(`options.apiKeys`)과 사용자 지정 중계 인증 헤더를 지원합니다.
- **멀티모달과 미디어 용량 예산**: 지원을 선언한 모델에서 이미지, PDF, 오디오, 비디오 입력을 처리합니다. 통합 `requestMedia` 인코딩 예산과 한도 초과 요청(HTTP 413)의 자동 하향 재시도를 내장합니다.
- **원격 MCP OAuth와 점진적 도구 공개**: `/mcp` 또는 `aura mcp login <name>`으로 원격 OAuth MCP 서버 승인을 완료합니다(사용자 설정, 프로젝트 `.mcp.json` `--project`, 로컬 플러그인 `--plugin`, SSH 환경의 `--no-browser` 콜백 붙여넣기 지원). 프로젝트 `.mcp.json`의 서버는 먼저 `aura mcp trust`로 승인해야 활성화됩니다. MCP 도구가 64개를 넘거나 Schema가 너무 크면 `tool_search`로 필요할 때 자동 로드합니다.
- **Plugin V1, Hooks, 네이티브 시스템 샌드박스**: `aura plugin add <url>`로 GitHub에서 플러그인을 설치할 수 있고 로컬 플러그인도 지원합니다([Plugin V1 패키지 형식 명세](docs/plugins/package-format-v1.md), JSON Schema, 의존성 없는 검증기 `bun run check:plugin` 공개). 동기 생명주기 [Hooks](docs/hooks.md), QuickJS `run_script`를 갖춘 통제된 탭 헤드리스 브라우저, 복구 가능한 휴지통 삭제 보호, 크로스 플랫폼 네이티브 샌드박스(`third_party/sandbox-runtime`)를 제공합니다.

어떤 기능에 네트워크가 필요한지는 [기능과 서비스 경계](docs/tui-capabilities.md)를 참고하세요.

## 다중 진입점과 SDK

모든 진입 방식은 같은 로컬 런타임과 영속 세션 저장소를 구동합니다(기본 위치는 `~/.aura`, `--profile <name>` 또는 `AURA_PROFILE`을 지정하면 `~/.aura-<name>`).

| 진입점 | 실행 명령 | 사용 상황 |
| --- | --- | --- |
| **대화형 TUI** | `aura [prompt]` | 일상적인 터미널 코딩, 계획 및 diff 검토, 대화형 권한 확인, `/btw` 곁가지 질문, 세션 관리. |
| **Headless CLI** | `aura exec [prompt]` | CI/CD 파이프라인, Shell 스크립트 일괄 처리, `--output-schema` 구조화 출력, 자동 평가. |
| **Headless 코드 리뷰** | `aura exec review` | 작업 공간의 스테이징됨, 스테이징 안 됨, 추적 안 됨 상태의 로컬 코드 변경을 자동 리뷰. |
| **TypeScript SDK** | [packages/code-sdk](packages/code-sdk/README.md) | 런타임 의존성 없음. Node.js 또는 Bun 서비스, CI 봇, 오케스트레이터에서 여러 턴의 세션을 코드로 구동. |
| **Python SDK** | [packages/code-sdk-python](packages/code-sdk-python/README.md) | Python 3.10+ 대상. 비동기(`Aura`)와 동기 블로킹(`SyncAura`) 여러 턴 세션 및 스트리밍 이벤트 인터페이스 제공. |
| **ACP 서버** | `aura acp` | Agent Client Protocol을 지원하는 에디터와 클라이언트(Zed, JetBrains, Neovim 등)에 연결. |

SDK는 아직 npm이나 PyPI에 게시되지 않았으니, 각 README의 안내에 따라 로컬 저장소에서 설치하세요.

<details>
<summary><strong>TypeScript SDK 예시</strong></summary>

```ts
import { Aura } from "@softkr/auracode-sdk";

const aura = new Aura();
const thread = aura.startThread({
  cwd: "/path/to/repo",
  permission: "smart",
});

const turn = await thread.run("실패하는 단위 테스트를 찾아 수정", {
  files: ["./ci.log"],
  timeoutMs: 10 * 60_000,
});
console.log(thread.id, turn.finalResponse, turn.usage);
```

스트리밍 읽기(`runStreamed`), 세션 이어서 실행(`resumeThread`), CLI 경로 해석 규칙은 [packages/code-sdk/README.md](packages/code-sdk/README.md)를 참고하세요.

</details>

<details>
<summary><strong>Python SDK 예시</strong></summary>

```python
import asyncio
from auracode import Aura, ThreadOptions


async def main() -> None:
    client = Aura()
    thread = client.start_thread(ThreadOptions(cwd=".", permission="smart"))

    turn = await thread.run("이 저장소의 아키텍처를 한 문장으로 요약해 줘.")
    print(turn.final_response, turn.usage)

    # thread.id를 저장해 두면 나중에 같은 작업 공간에서 세션을 재개할 수 있다
    resumed = client.resume_thread(thread.id, ThreadOptions(cwd="."))
    print((await resumed.run("최상위 packages 디렉터리의 하위 패키지를 나열해 줘.")).final_response)


asyncio.run(main())
```

동기 클라이언트 `SyncAura`와 비동기 스트리밍 생성기 `run_streamed()`도 내장되어 있습니다. [packages/code-sdk-python/README.md](packages/code-sdk-python/README.md)를 참고하세요.

</details>

<details>
<summary><strong>Headless CLI와 ACP 예시</strong></summary>

```bash
# CI에서 스트리밍 JSON으로 비대화형 작업 실행
aura exec --cwd /path/to/repo --permission smart --output-format stream-json "lint 오류 수정"

# 커밋하지 않은 로컬 변경을 자동 리뷰하고 보고서 출력
aura exec review --cwd /path/to/repo -o review-report.md

# 에디터가 실행하는 stdio ACP 서버
aura acp
```

`aura acp`는 `--profile <name>`, `contextWindow` 컨텍스트 창 설정과 사용량 보고, `session/set_model`이 포함된 구조화 `models` 카탈로그, 동시 `aura/session/btw` 곁가지 질문을 지원합니다.

</details>

## 빠른 시작

### 1. Aura Code 설치

Git과 **Bun 1.5.0 이상**이 필요하며 macOS와 Linux를 지원합니다. Windows 소스 빌드는 아직 Bun에서 테스트하지 않았습니다.

```bash
git clone https://github.com/softkr/auracode.git
cd auracode
bun install
bun run build
(cd dist && bun link)
```

`bun link`는 `aura` 명령을 Bun의 전역 `bin` 디렉터리에 넣으므로, 이 디렉터리가 `PATH`에 있는지 확인하세요. 이 명령은 로컬 저장소의 빌드 결과물을 실행하므로 저장소 디렉터리를 유지해야 합니다. 설치 확인:

```bash
aura --version
aura --help
```

macOS에서는 대신 `bun run deploy:mac`으로 저장소와 독립된 사본을 설치할 수 있습니다. [GitHub Releases](https://github.com/softkr/auracode/releases)에는 미리 빌드한 압축 파일도 있습니다.

현재 게시된 npm 패키지나 설치 프로그램은 없습니다. npm에서 `aura-code`를 설치하지 마세요. 이 이름은 관련 없는 프로젝트의 것입니다. 자세한 내용은 [설치 가이드](docs/installation.md)를 참고하세요.

### 2. API Key 추가

`aura`를 실행하고 `/provider`를 여세요. 알려진 제공자를 고르거나 직접 엔드포인트를 추가합니다. API Key 대신 ChatGPT(Codex)로 로그인하려면 `/login`을 사용하세요. 이때 계정에서 쓸 수 있는 가장 새로운 GPT 버전만 추가됩니다. 모델이나 사고 강도는 `/model`로 바꿉니다. shell에서 제공자를 추가하려면 아래를 참고하세요.

사용자 데이터는 `~/.aura`에 저장됩니다(`--profile <profile>` 또는 `AURA_PROFILE`로 프로필을 선택하면 `~/.aura-<profile>`). `AURA_DATA_DIR` 또는 `MAVIS_DATA_DIR`로 이 디렉터리를 바꿀 수 있습니다. 설정과 세션을 찾거나 정리하기 전에 [설정과 데이터](docs/installation.md#configuration-and-data)를 확인하세요.

<details>
<summary><strong>자신의 API Key 사용(BYOK: OpenAI, Anthropic, Google Gemini)</strong></summary>

먼저 현재 shell에 환경 변수 `AURA_PROVIDER_API_KEY`를 설정한 뒤 제공자를 추가하세요(예시 주소, 프로토콜 형식, 모델 이름은 실제 값으로 바꾸세요).

```bash
aura provider add --name my-provider --base-url https://example.com/v1 \
  --api-format openai-completions --model my-model \
  --api-key-env AURA_PROVIDER_API_KEY --use
aura
```

알려진 제공자(예: `https://api.anthropic.com`, `https://api.deepseek.com`)는 `--api-format`과 `--model`을 생략할 수 있습니다. 주소와 Key만 있으면 `/model`에 현재 설치 버전 기준 각 계열의 최신 모델이 표시됩니다.

지원하는 `--api-format` 프로토콜: `openai-completions`, `openai-responses`, `anthropic-messages`, `google-generative-ai`.

`--use`는 먼저 첫 번째 모델을 테스트하고, 성공하면 저장한 뒤 기본 모델로 지정합니다. 연결 테스트에 실패하면 저장하지 않습니다. `--use`를 생략하면 테스트나 기본 모델 변경 없이 저장만 합니다. 사용자 지정 모델이나 로컬 모델에는 `--context-limit 32768 --output-limit 4096`(양의 안전 정수, 반복해서 전달한 모든 `--model`에 적용)을 추가할 수 있고, 이미지 입력을 지원하면 `--support-image`를 붙일 수 있습니다. 설정된 상한은 `aura provider list --json`으로 확인합니다. 연결 확인과 단일 실행의 `--model` 재지정 방법은 [모델 예시](docs/examples.md#2-choose-your-own-model)를 참고하세요.

이 명령으로 추가한 제공자는 현재 profile의 `config.yaml`에 있는 `custom_provider` 아래에 저장됩니다(`options.apiKeys`로 다중 Key 순환 설정 가능). 서드파티 중계 엔드포인트가 Anthropic 호환 인터페이스를 제공하면서 `Authorization: Bearer` 인증을 요구하면, `config.yaml`에 사용자 지정 headers를 설정할 수 있습니다. [서드파티 중계와 사용자 지정 인증 헤더](docs/examples.md#third-party-relays-and-custom-auth-headers)를 참고하세요.

</details>

### 3. 자신의 프로젝트에서 사용

프로젝트 디렉터리에서 대화형 TUI를 바로 실행하거나, 실행할 때 작업 설명을 함께 전달하세요.

```bash
cd /path/to/your/project
aura "실패하는 테스트를 찾아 구현을 수정하고 관련 테스트를 실행해 검증해 줘."
```

`aura init .`으로 코드베이스를 분석해 프로젝트 지침 `AGENTS.md`를 생성하거나 갱신합니다. 이후 `aura --continue`로 현재 작업 공간의 가장 최근 세션을 재개하거나, `aura --session`으로 세션 선택기를 열 수 있습니다.

| 동작 | 단축키 / 슬래시 명령 |
| --- | --- |
| 메시지 보내기 또는 실행 중 현재 턴 유도 | `Enter`(또는 `/steer <message>`) |
| 작업 실행 중 후속 메시지를 대기열에 추가 | `Alt+Enter` |
| 현재 작업을 끊지 않고 곁가지 질문 동시 실행 | `/btw <question>` |
| 작업 공간의 파일이나 디렉터리 참조 | `@` |
| Plan Mode 전환 / 전체 계획 보기 | `Shift+Tab`(Plan Review에서 `Ctrl+O`) |
| 권한 모드 전환(`ask`, `auto`, `full`) | `Alt+M`(또는 `/permission`) |
| 시작 시 권한 확인 건너뛰기(이번 실행에만 적용) | `aura --dangerously-skip-permissions` |
| 로컬 변경 리뷰 / 자율 목표와 백그라운드 작업 관리 | `/review` · `/goal` · `/tasks` |
| 컨텍스트 사용량 확인, 압축, 분기, 기록 되돌리기 | `/context` · `/compact` · `/fork` · `/rewind` |
| 모델, MCP 서버, 플러그인, 환경설정 관리 | `/model` · `/mcp` · `/plugins` · `/settings` |
| 실행 중인 작업 중단 또는 패널 닫기 | `Esc` |

<details>
<summary><strong>경량 대화 모드(<code>--mode lightweight</code>)와 대화형 입문 예시</strong></summary>

**경량 대화 모드**: 로컬 파일이나 도구가 필요 없는 일반 질의응답에는 `aura --mode lightweight "DNS 캐시의 동작 원리를 설명해 줘."` 또는 `aura exec --mode lightweight "CAP 정리를 요약해 줘."`로 새 세션을 만들 수 있습니다. 경량 모드는 작업 공간 지침, Skills, memory 블록, MCP Schema, 로컬 도구를 로드하지 않습니다. 세션 모드는 루트 세션을 만들 때 고정됩니다(`--session`, `--continue`와 함께 쓸 수 없으며, 하위 에이전트, `/compact`, ACP는 표준 모드를 유지합니다).

**Pocket Pet 대화형 예시**: 프롬프트 두 개로, 의존성 없는 브라우저 펫에서 시작해 길게 눌러 일시정지하고 축하 애니메이션이 나오는 뽀모도로 타이머를 만듭니다.

```bash
git clone https://github.com/softkr/auracode.git
cd auracode
node examples/pocket-pet/setup.mjs ../my-pocket-pet
cd ../my-pocket-pet && node serve.mjs
```

브라우저에서 `http://127.0.0.1:4173`에 접속하세요(저장소 루트에서 `node examples/pocket-pet/serve.mjs finished`를 실행하고 `?demo=1`을 붙이면 10초 데모 완성본을 바로 체험할 수 있습니다). CLI가 코드를 수정하게 하려면 API Key 설정이 필요하며, 모델 호출에 비용이 발생할 수 있습니다.

[Pocket Pet 전체 튜토리얼](examples/pocket-pet) · [작은 코드 수정 예시](examples/clamp) · [모델, 검색, MCP 예시](docs/examples.md)

</details>

## Bunny 코디네이터 미리보기

이 저장소에는 **Bunny**의 소스가 `packages/local-runtime-v2/src/service/bunny`와 `packages/tui/src/tui/features/bunny`에 포함되어 있습니다. Bunny는 병렬 장기 작업을 위한 Aura Code의 코디네이터 Agent(“AI Chief”)입니다. 서로 고립된 여러 세션에서 배경을 반복해 설명하는 대신, Bunny는 오래 이어지는 하나의 메인 대화를 중심으로 작업을 구성합니다.

- **작업 상태 장부와 구간 압축**: 독립 SQLite 저장소(`bunny-store`)에 업무 공간, 목표 컨텍스트, 작업 상태를 영속화하고, 이전 대화를 제자리에서 구간별로 압축합니다.
- **업무 작업 흐름(Spaces)과 백그라운드 위임(Assignments)**: 업무별로 여러 작업 흐름을 병렬 구성하고, 시간이 걸리는 코딩과 실행은 백그라운드 작업 세션에 위임하며, 읽기 전용 보조 하위 에이전트(`explore`, `verifier`)로 결과물을 독립적으로 검증합니다.
- **전용 TUI 대화형 명령**: `/space [query | clear]`로 현재 업무를 확인하거나 전환하고, `/library`로 전달된 모든 파일을 둘러보며 해당 파일을 만든 작업 세션으로 바로 이동합니다. `/tasks`는 백그라운드 작업을 보여 주고, `/new-bunny [message]`는 장기 장부를 유지한 채 그 자리에서 새 대화 구간을 엽니다.

**Bunny 체험 방법**: Bunny는 기본으로 꺼져 있습니다. 환경 변수를 설정하면 대화형 TUI에서 Bunny 메인 대화로 들어갈 수 있습니다.

```bash
AURA_TUI_DEFAULT_AGENT=bunny aura
```

## 저장소 아키텍처와 소스 빌드

`TUI / exec / ACP → CliService → Local Applications → Session / Turn / Bunny / Agent Services → Pi / 모델 제공자 / 샌드박스 도구 체인`

| 디렉터리 경로 | 모듈 역할 |
| --- | --- |
| `packages/tui` | 대화형 터미널 UI, Headless `aura exec` / `exec review`, `aura acp` 어댑터. |
| `packages/local-runtime-v2` | 프로세스 내장 세션, 대기열, Turn 오케스트레이션, 컨텍스트 압축, Memory, Bunny 코디네이터 핵심 서비스. |
| `packages/harness`와 `packages/agent-core` | Agent 실행 메인 루프, 시스템 프롬프트 조립, Token 추정과 캐시 중단점, 스트리밍 재시도 복구 엔진. |
| `packages/agent-modules/*` | 모듈형 런타임 기능: `context-manager`, `mcp`, `permission`, `plugin-hooks`, `skills`, `goal`, `cron`, `background-task`, `runaway-guard`, `system-reminder`, `session-report`, `conversation-contract`. |
| `packages/agent-tools`와 `packages/browser-core` | 파일/검색/Shell 도구 모음, QuickJS PTC `run_code` 샌드박스 호스트, 통제된 탭 헤드리스 Chrome 자동화. |
| `packages/local-runtime` | SQLite 영속화(`bun:sqlite`), 권한 및 채널 브리지. |
| `packages/code-sdk`, `packages/code-sdk-python` | TypeScript SDK와 Python SDK. |
| `third_party/pi-mono`와 `third_party/sandbox-runtime` | Vendored 모델 프로토콜/터미널 기반 라이브러리와, 네이티브 무결성 검증을 갖춘 크로스 플랫폼 시스템 샌드박스 런타임. |

### 소스 기반 개발

[빠른 시작](#빠른-시작)이 이미 소스 빌드 방식입니다. 코드를 수정한 뒤에는 다시 빌드해 로컬 저장소를 바로 실행하세요.

```bash
bun install --frozen-lockfile
bun run build
bun run aura
```

Windows에서는 소스를 로컬 NTFS 볼륨에 두고 클라우드 동기화 디렉터리를 피하며, `bun install` 전에 `bun scripts/check-windows-source-location.mjs`를 실행하세요.

이 저장소의 현재 소스 버전은 **0.9.0**입니다(`package.json`과 `packages/tui/package.json`). 자세한 내용은 [소스 경계 설명](docs/architecture.md)을 참고하세요.

## 제거

제거하기 전에 실행 중인 Aura Code 세션(에디터의 ACP 통합 포함)을 먼저 닫고, 명령을 제거한 다음, 로컬 수정 사항을 저장한 뒤 클론한 저장소 디렉터리를 삭제하세요.

```bash
cd /path/to/auracode/dist && bun unlink
```

<details>
<summary><strong>선택: 로컬 사용자 데이터 삭제</strong></summary>

제거해도 사용자 데이터는 남습니다. 기본 디렉터리는 `~/.aura`이며 설정, Key, 세션이 저장됩니다. 먼저 [설정과 데이터](docs/installation.md#configuration-and-data)에 따라 실제 데이터 디렉터리를 확인하고 백업하세요. 아래 명령은 기본 디렉터리에만 해당합니다.

```bash
# macOS / Linux / WSL — 기본 사용자 데이터 영구 삭제
rm -rf -- "$HOME/.aura"
```

이름 있는 profile은 `~/.aura-<profile>`을 사용하며, `AURA_DATA_DIR` 또는 `MAVIS_DATA_DIR`로 다른 경로를 지정할 수 있습니다. 더 이상 필요 없다고 확인한 특정 디렉터리만 삭제하세요(와일드카드로 일괄 삭제하지 마세요).

</details>

## 문서와 기여

- **사용 가이드**: [설치와 업데이트](docs/installation.md) · [사용 예시](docs/examples.md) · [TUI 변경 이력(한국어)](packages/tui/CHANGELOG.ko.md) · [TUI 상태 표시줄 설정](packages/tui/docs/status-line-config.md)
- **플러그인과 확장**: [Plugin 개발하기](docs/plugins/README.md) · [Plugin V1 패키지 형식 명세](docs/plugins/package-format-v1.md) · [Hook 메시지 메커니즘](docs/hooks.md)
- **SDK와 ACP**: [TypeScript SDK](packages/code-sdk/README.md) · [Python SDK](packages/code-sdk-python/README.md)
- **아키텍처와 거버넌스**: [전체 문서 색인](docs/README.md) · [아키텍처와 소스 경계](docs/architecture.md) · [기능 범위와 개인정보 경계](docs/tui-capabilities.md) · [기여 가이드](CONTRIBUTING.md) · [보안 신고 정책](SECURITY.md)

프로젝트 문서는 영어가 기준이며, 이 페이지는 [영어 README](README.md)의 한국어 번역본입니다.

현재는 저장소 협업자의 코드 및 문서 Pull Request만 받습니다. 협업자가 아니지만 아이디어나 제안이 있다면, 먼저 [Issue](https://github.com/softkr/auracode/issues/new/choose)로 논의해 주세요. 보고를 제출할 때는 키, 계정 정보, 비공개 프로젝트 내용을 제거해 주세요.

## 피드백과 연락

Aura Code의 Bug, 기능 제안, 사용 문의는 [GitHub Issues](https://github.com/softkr/auracode/issues/new/choose)로 알려 주시고, `aura --version`, 실행 진입점, 최소 재현 절차를 함께 적어 주세요. 보고에서는 자격 증명과 비공개 프로젝트 내용을 제거해 주세요. 보안 취약점은 [보안 신고 안내](SECURITY.md)에 따라 비공개로 신고해 주세요.

## 라이선스

자체 작성 코드는 기본적으로 [MIT](LICENSE) 라이선스를 따르며, 파일이나 하위 패키지에 별도 라이선스 표기가 있으면 원래 라이선스를 유지합니다. 의존성과 미디어 자산의 라이선스 설명은 [서드파티 고지](THIRD_PARTY_NOTICES.md)와 [라이선스 상태](LICENSE-STATUS.md)를 참고하세요.

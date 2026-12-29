# Model System

Model System은 Local Runtime v2의 모델 owner다. 다음 두 기능 묶음을 함께 관리한다.

- resolution: 프로세스 설정, 인증 컨텍스트, Agent 모델 참조를 Agent runner가 사용하는 `LLMModelConfig`로 해석한다.
- provider management: BYOK Provider 설정, 모델 카탈로그, 연결성, 캐시, OAuth 상태를 관리한다.

두 기능 묶음은 모델 식별자, 요청 주소, 요청 헤더, thinking 프로토콜, 그리고 하나의 profile 설정 포트를 공유한다.
`initializeModelSystem`은 유일한 resolver를 만들고, 해석과 관리를 하나의 프로세스 수준 owner로 조립한다. Turn
preparation은 이 resolver를 받고, Session이 만들어진 뒤 `ModelProviderApplication`을 조립한다. Turn admission, HTTP
DTO 매핑, AgentHost lifecycle, Session persistence는 여전히 각자의 경계가 보유한다.

OpenCode Go의 공식 HTTPS 주소
`https://opencode.ai/zen/go`, `https://opencode.ai/inference/go`(models.dev가 현재 프로토콜별로 나눈 진입점)와 그 하위 경로에는 다음이 자동으로 실린다.
`x-opencode-session` 및
`User-Agent: AuraCode`. 사용자 정의 Provider 이름에 의존할 필요가 없다. 추론 요청은 Runtime이 제공한 Session
ID를 사용하며, 같은 세션에서는 Turn, 복구, 재시도를 거쳐도 유지되고 세션끼리는 격리된다. 제목 생성과 압축은 이미 해석된 요청 헤더를 그대로 쓴다. 연결 테스트와 모델 탐색에는 제품 세션이 없다. 연결 테스트 한 번은 탐침 ID를 하나 생성하고, Think
Effort 단계별로 보내는 요청이 이를 공유하며(세션 안에서 단계를 바꿔도 ID가 바뀌지 않는 것과 일치), 검사 회차는 서로 독립이다. 모델 탐색은 요청마다 따로 생성한다. 이 두 식별 필드는 header
name의 대소문자를 구분하지 않고 정적 설정을 덮어쓰며, 다른 요청 헤더는 원래 값을 유지한다. 일반 Zen
`/zen/v1`, `/inference/v1`, 프록시 주소, 기타 Provider에는 이 정책을 자동 적용하지 않는다.

## 모듈 경계

Provider ID, 출처, API 프로토콜은 [identity.ts](./identity.ts)에서 통일해 정의한다. [initialize.ts](./initialize.ts)는 profile 설정 포트를 바인딩하고 프로세스 안에서 공유하는 Model System을 조립한다.

다른 service의 프로덕션 코드는 `service/model-system/index.ts`에서만 import한다. 현재 AgentHost
preparation은 resolution capability를 소비하고, ModelProvider Controller와 Session
Application은 같은 owner의 management
capability를 소비한다. V1은 기존 구현을 그대로 쓰며 원래 계획대로 계속 퇴역시키므로, 이 디렉터리는 V1 호환 책임을 지지 않는다.

## Codex OAuth 로그인

`CodexOAuthManager.startLogin({ method })`는 `browser`(기본값)와 `device_code`를 지원하며, vendored
Pi의 OAuth 구현과 호스트 `fetch`를 재사용한다. TUI는 process-local
capability를 통해 방식 선택, 상태 조회, 로그인 취소를 한다. HTTP 진입점은 기본으로 브라우저 로그인을 사용한다.

Runtime은 현재 로그인의 `loginId`, 승인 주소, 기기 코드를 메모리에 보유한다. 기기 승인 만료 시각은 Unix
ms를 사용한다. 이 임시 데이터는 설정에 쓰지 않는다. 같은 방식의 중복 요청은 현재 승인을 재사용하고, 방식을 바꾸려면 먼저 취소해야 한다. `cancelLogin(loginId)`는
해당 시도만 취소해, 만료된 패널이 새 로그인에 영향을 주지 않게 한다.

자격 증명은 먼저 이번 승인의 메모리 저장소에 보관하고, 취소되지 않았음을 확인한 뒤에야 현재 profile의
`codex-auth.json`에 쓴다. 취소와 시간 초과는 승인 요청을 멈추고, 늦게 도착한 결과가 모델을 설정하지 못하게 한다. 기기 코드 페이지는 TUI가 표시하며 계정 token은 Runtime에 남는다.

## BYOK 모델 탐색

Anthropic Messages Provider는 먼저 프로토콜 네이티브
`<base>/v1/models`를 요청한다. 이 엔드포인트가 404 또는 405를 반환하면 차례로 `<base>/models`,
그리고 base 경로 접두사를 뺀 사이트 루트의
`/models`로 폴백해, Messages와 모델 목록을 서로 다른 곳에 둔 호환 게이트웨이를 지원한다. DeepSeek은 호환 인터페이스를
`https://api.deepseek.com`의 하위 경로에 두고 `/v1/messages`만 구현하며, 모델 목록은
`https://api.deepseek.com/models`。

폴백은 엔드포인트가 없을 때에만 일어난다. 인증 실패, 속도 제한, 서버 오류는 원래 상태 그대로 즉시 반환해 실제 장애를 경로 문제로 오인하지 않는다. 후보가 모두 없으면 일괄적으로
`models_endpoint_missing`을 반환하고, 제품 문구는 모델을 직접 추가하라고 안내하며 HTTP 상태 코드는 노출하지 않는다. 각 시도는 각각 전체 요청 시간 제한을 사용하며, 폴백으로 얻은 모델 목록과 네이티브 엔드포인트의 목록은 UI에서 차이가 없다.

## Codex OAuth 모델 탐색

로그인이 끝나면 `CodexOAuthManager`는 현재 profile의 `codex-auth.json`에서 자격 증명을 얻고, `AuthStorage`의
갱신 메커니즘과 호스트 `fetch`를 재사용해 다음을 요청한다.
`https://chatgpt.com/backend-api/codex/models?client_version=0.200.0`。
`connectivity/codex-model-discovery.ts`
이 독립된 Codex 프로토콜을 담당한다. 호환 버전은 검증된 Codex 클라이언트 프로토콜에서 가져오며 Aura Code
제품 버전과는 무관하다. 모델 ID와 사고 수준은 응답이 제공한다. OAuth 해석은 설정 가능한 사고 프로토콜을 재사용해 원격 수준을 그대로 요청에 매핑한다.
`ultra` 같은 새 수준은 Pi의 정적 수준 열거형에 의존하지 않는다.

`visibility=list` 모델만 가져오며, 그중 가장 높은 GPT 버전의 모델 전체만 남긴다(목록에 GPT 버전 번호가 없으면 모두 남긴다). ChatGPT OAuth에는 `supported_in_api`
필터링을 적용하지 않는다. 모델 이름, 사고 옵션, 입력 유형은 응답에서 가져온다. 기본 컨텍스트는 `context_window`를 쓰고, 없으면
`max_context_window`를 쓴다. 원격이 설정 가능한 최대 창만 줄 때에만 그 값으로 초기화한다. 출력 상한은 기존 설정을 유지하며, 새 모델은 Runtime의 공통 기본값을 사용한다.

모델 목록은 ID로 병합하며, 기존 정렬을 유지하고 새로 발견한 모델을 뒤에 추가한다. 저장된 필드가 최우선이며, 중첩된
`limit.context`、`limit.output`、`thinking.effortOptions`、`modalities.input/output`
각각 병합한다. 사용자가 정한 이름, 활성 상태, 기본 모델, 기타 설정도 마찬가지로 보존한다. 이전 버전이 자동으로 쓴 필드는 편집 이력이 없으므로 역시 로컬 설정으로 보존한다. 병합은 설정 트랜잭션 안에서 최신 값을 읽으며, 갱신 중에 사용자가 바꾼 내용을 덮어쓰는 것은 금지한다.

첫 OAuth가 끝나면 모델 목록을 자동으로 가져온다. 이후에는 모델 설정에서 “모델 목록 가져오기”를 눌러 직접 갱신한다. 설정을 열 때의 GET
OAuth 상태 요청은 상태만 읽고, POST `/mavis/api/provider-auth/openai-codex/models`가
모델 탐색을 실행한다. 정기 갱신이나 시간 기반 제한은 없으며, 동시 탐색 요청은 실행을 공유한다. 버튼으로 가져오는 동안 로딩 상태를 표시하고, 실패하면 바로 다시 시도할 수 있다. 기존 provider 설정은 마지막으로 성공한 영속 결과로 삼는다. 갱신에 실패하면 설정을 유지하고, 첫 탐색에 실패하면 연결 화면에서 재시도할 수 있도록 로그인 자격 증명을 보존한다. 원격 시간 초과, 오류 응답, 빈 목록이 있어도 기존 설정을 정적 목록으로 대체하지 않는다.

provider를 삭제하면 상태 조회는 삭제 결과를 유지한다. 갱신 중에 자격 증명이나 provider를 삭제해도 저장을 포기한다. 모델 하나를 직접 삭제해도 다음 원격 탐색에서 다시 추가될 수 있으므로, 계속 숨기려면 모델 활성 스위치를 사용한다.

---
name: lark-shared
version: 1.0.0
description:
  'Lark CLI 공통 기반: 앱 설정 초기화, 인증 로그인(auth login), 신원 전환(--as user/bot), 권한과
  scope 관리, Permission denied 오류 처리, 보안 규칙. 사용자가 최초 설정(`lark-cli config
  init`), 로그인 승인(`lark-cli auth login`)이 필요하거나, 권한 부족이 발생하거나, user/bot 신원 전환,
  scope 설정, 또는 lark-cli를 처음 사용할 때 트리거된다.'
---

# lark-cli 공통 규칙

이 skill은 lark-cli로 Lark 리소스를 다루는 방법과 주의 사항을 안내합니다.

> **mavis 적용 설명 (중요)**:
>
> - **Lark bot 바인딩(최초 사용, 새 컴퓨터)**: 다음 명령으로
>   `mavis im channel bind <agent> --platform feishu --app-id <appId> --app-secret <appSecret>`
>   local-runtime 네이티브 Feishu channel store에 기록합니다(진입점 `lark-tools/SKILL.md` 참고).
> - **최초 사용자 신원 승인(권장 scope 전체를 한 번에 확보)**: 사용자 신원이 필요하면 agent가
>   `lark-cli auth login --recommend`를 실행하고, UI/채팅에는 사용자가 클릭할 승인 URL만 보여 줍니다.
> - **실행 중 scope 누락이 감지된 경우**: §[Agent가 대신 인증 시작](#agent가-대신-인증-시작)의
>   canonical 템플릿대로 실행합니다(`--no-wait --json`으로 URL 확보 → 백그라운드에서 `--device-code`로 사용자 대기). **하지 말 것**: curl
>   runtime 호출, `--domain` 재사용. 권장 scope 집합에 없는 민감도 높은 scope만 이 경로를 타게 됩니다.
> - 이 파일의 나머지 부분(신원 선택 원칙, scope 개념, 업데이트 확인, 보안 규칙)은 그대로 적용되며 별도 조정이 필요 없습니다.

## 설정 초기화

mavis에서 **bot을 처음 바인딩**할 때는 local-runtime channel bind를 사용합니다(자세한 내용은
`lark-tools/SKILL.md` 참고). `lark-cli config init`은 공식 CLI
store가 아직 초기화되지 않았고 terminal에서 `lark-cli`를 직접 실행해야 할 때만 사용합니다.

> local-runtime에 Feishu bot이 바인딩되지 않은 경우에만 이 단계가 필요합니다. appId가 이미 있으면 건너뛰세요.

## 인증

### 신원 유형

두 가지 신원 유형이 있으며 `--as`로 전환합니다:

| 신원          | 식별자        | 획득 방법                                                  | 적용 상황                             |
| ------------- | ----------- | --------------------------------------------------------- | ------------------------------------ |
| user 사용자 신원 | `--as user` | `lark-cli auth login --recommend`(최초) + `--scope` 증분 | 사용자 본인의 리소스 접근(캘린더, 클라우드 공간 등) |
| bot 앱 신원  | `--as bot`  | 자동, appId + appSecret만 필요                              | 앱 수준 작업, bot 자체 리소스 접근         |

### 신원 선택 원칙

출력의 `[identity: bot/user]`는 현재 신원을 나타냅니다. bot과 user는 동작이 크게 다르므로 신원이 목표에 맞는지 확인해야 합니다:

- **Bot은 사용자 리소스를 볼 수 없음**: 사용자의 캘린더, 클라우드 공간 문서, 메일함 등 개인 리소스에 접근할 수 없습니다. 예를 들어 `--as bot`으로
  일정을 조회하면 bot 자신의 (빈) 캘린더가 반환됩니다
- **Bot은 사용자를 대신해 작업할 수 없음**: 메시지는 앱 명의로 발송되고, 만든 문서는 bot 소유가 됩니다
- **Bot 권한**: Lark 개발자 콘솔에서 scope만 활성화하면 되며 `auth login`은 필요 없습니다
- **User 권한**: 콘솔에서 scope 활성화 + 사용자의 `auth login` 승인, 두 단계를 모두 충족해야 합니다

### 권한 부족 처리

권한 관련 오류가 나면 **현재 신원 유형에 따라 다른 해결 방법을 사용하세요**.

오류 응답에는 핵심 정보가 담겨 있습니다:

- `permission_violations`: 누락된 scope 목록(N개 중 1개)
- `console_url`: Lark 개발자 콘솔의 권한 설정 링크
- `hint`: 권장 수정 명령

#### Bot 신원(`--as bot`)

오류의 `console_url`을 사용자에게 주고 콘솔에서 scope를 활성화하도록 안내하세요. bot에 `auth login`을 실행하는 것은 **금지**입니다.

#### User 신원(`--as user`)

```bash
# 최초 승인(권장 / 기본 동작): Lark가 자동 승인하는 권장 scope 전체를 한 번에 확보
lark-cli auth login --recommend

# 증분 승인: 오류가 권장 범위 밖의 민감도 높은 scope 누락을 알릴 때만 사용
lark-cli auth login --scope "<missing_scope>"
```

**규칙**:

- 최초이거나 기본 기능이 부족하면 **기본적으로 `--recommend`를 사용하세요**. 한 번에 통과하고, Lark가 자동 승인하며, 일상 domain의 80% 이상을 커버합니다.
- 실행 중 오류가 **권장 범위 밖**의 scope(
  `contact:user:search`, `search:message`, `im:message.group_msg:get_as_user` 같은 민감도 높은 scope) 누락을 분명히 알릴 때만
  `--scope` 증분을 사용하세요.
- **`--domain`은 더 이상 쓰지 마세요**. domain 단위로 신청하면 새 모듈을 쓸 때마다 승인 창이 떠서 경험이 나쁩니다. `--recommend`가
  이미 각 domain의 자주 쓰는 scope를 커버합니다.
- 여러 번 login한 scope는 누적되므로(증분 승인) `--recommend` 위에 `--scope`를 추가해도 안전합니다.
- mavis에서는 bot 바인딩을 local-runtime이 담당하고, 사용자 OAuth는 여전히 `lark-cli auth login --recommend` 또는 증분
  `--scope`로 완료합니다.

#### Agent가 대신 인증 시작

> **Hard rule**: `lark-cli auth login`
> 명령 전체를 사용자에게 붙여 주고 직접 실행하게 하는 것은 금지입니다. 당신에게 bash가 있으니 명령은 당신이 실행하고, 사용자는 브라우저에서 동의 버튼만 누릅니다.

`lark-cli`는 AI agent용 비대화형 모드를 갖추고 있습니다: `--no-wait --json`은 `verification_url` +
`device_code`를 즉시 반환하고(블로킹 없음), 이어서 백그라운드에서 `--device-code`를 실행해 사용자가 완료하기를 기다립니다. canonical 절차:

```bash
# 1) device flow를 시작해 verification_url을 바로 확보(블로킹 없음, 10분간 유효)
#    기본 scope가 없으면 --recommend, 권장 외의 민감도 높은 scope가 없으면 --scope "<name>"
RESP=$(lark-cli auth login --no-wait --json --scope "search:message")
URL=$(echo "$RESP"  | jq -r .verification_url)
CODE=$(echo "$RESP" | jq -r .device_code)

# 2) URL을 사용자에게 보내 동의를 받는다(대조하기 쉽도록 user_code도 함께 줄 수 있음)
echo "승인 링크를 클릭하세요: $URL"

# 3) 백그라운드에서 device-code를 실행해 사용자 완료를 기다리면 token이 전역 lark-cli store에 자동 저장됨
nohup lark-cli auth login --device-code "$CODE" --json \
  > /tmp/lark-auth-$$.log 2>&1 &
disown
```

❌ 잘못된 예: `lark-cli auth login --scope "..."` 명령을 사용자에게 붙여 주고 실행한 뒤 출력을 붙여 달라고 하기.

승인이 끝나면 token이 전역 lark-cli store(`~/.lark-cli/` +
`~/Library/Application Support/lark-cli/*.enc`)에 자동 저장되며, 터미널의 lark-cli가 이후 그대로 재사용합니다.

## 업데이트 확인

lark-cli 명령 실행 후 새 버전이 감지되면 JSON 출력에 `_notice.update` 필드(
`message`, `command` 등 포함)가 들어 있습니다.

**출력에서 `_notice.update`를 보면 사용자의 현재 요청을 마친 뒤 업데이트를 먼저 제안하세요**:

1. 현재 버전과 최신 버전 번호를 알립니다
2. 업데이트 실행을 제안합니다(CLI와 Skills를 함께 업데이트해야 함):
   ```bash
   npm update -g @larksuite/cli && npx skills add larksuite/cli -g -y
   ```
3. 업데이트가 끝나면 최신 Skills를 불러오도록 **AI Agent를 종료하고 다시 열라**고 알립니다

**규칙**: 업데이트 안내를 말없이 무시하지 마세요. 현재 작업이 업데이트와 무관해도 사용자 요청을 마친 뒤 덧붙여 알려야 합니다.

## 보안 규칙

- **비밀 값**(appSecret, accessToken)을 터미널에 평문으로 출력하지 마세요.
- **쓰기/삭제 작업 전에 반드시 사용자 의도를 확인하세요**.
- 위험한 요청은 `--dry-run`으로 미리 확인하세요.

# drive +create-folder(Drive 폴더 생성)

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

Lark Drive에 새 폴더를 만든다. 이 shortcut은 네이티브 `drive files create_folder`를 일상 사용에 더 적합하게 감싼 것이다: `--folder-token`은 생략할 수 있으며, 이때는 호출자의 루트 디렉터리에 만든다. `--as bot`을 쓰면 생성 성공 후 CLI가 새 폴더의 관리 가능 권한을 현재 CLI 사용자에게 자동 부여하려고 시도한다.

## 명령

```bash
# 루트 디렉터리에 폴더 생성
lark-cli drive +create-folder \
  --name "주간 보고 보관"

# 지정한 상위 폴더 아래에 하위 폴더 생성
lark-cli drive +create-folder \
  --folder-token <PARENT_FOLDER_TOKEN> \
  --name "2026-W16"

# 내부 호출 미리 보기
lark-cli drive +create-folder \
  --folder-token <PARENT_FOLDER_TOKEN> \
  --name "분석 자료" \
  --dry-run
```

## 반환값

성공하면 JSON 객체를 반환하며, 주요 필드는 다음과 같다:

- `folder_token`: 새 폴더 token. 이후 `drive +move`, `drive +upload` 등의 명령에 바로 쓸 수 있다
- `url`: 새 폴더 링크(API가 반환하는 경우)
- `name`: 폴더 이름
- `parent_folder_token`: 상위 폴더 token. 빈 문자열이면 루트 디렉터리에 생성했다는 뜻
- `permission_grant`(선택): `--as bot`일 때만 반환하며, 현재 CLI 사용자에게 관리 가능 권한을 자동 부여했는지 알려 준다

> [!IMPORTANT]
> `lark-cli drive +create-folder --as bot`처럼 폴더를 **앱 신원(bot)으로 만든** 경우, 생성 성공 후 CLI는 **현재 CLI 사용자에게 해당 폴더의 `full_access`(관리 가능 권한)를 자동 부여하려고 시도한다**.
>
> 앱 신원으로 생성하면 결과에 `permission_grant` 필드가 추가로 반환되어 승인 결과를 명확히 알려 준다.
> - `status = granted`: 현재 CLI 사용자가 해당 폴더의 관리 가능 권한을 받았다
> - `status = skipped`: 로컬에 사용할 수 있는 현재 사용자 `open_id`가 없어 자동 승인하지 않음. 사용자에게 먼저 `lark-cli auth login`을 완료하도록 안내한 뒤, AI / agent가 앱 신원(bot)으로 현재 사용자에게 계속 권한을 부여하게 할 수 있음
> - `status = failed`: 폴더는 생성됐지만 사용자 자동 승인에 실패했다. 실패 원인이 함께 오며, 나중에 다시 시도하거나 bot 신원으로 해당 폴더를 계속 처리하라고 안내한다
>
> `permission_grant.perm = full_access`는 해당 리소스에 "관리 권한"이 부여되었음을 뜻한다.
>
> **owner 이전을 임의로 실행하지 마세요.** 사용자가 owner를 자신에게 이전해야 한다면 반드시 별도로 확인하세요.

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--name` | 예 | 폴더 이름. 비워 둘 수 없으며 최대 256바이트 |
| `--folder-token` | 아니요 | 상위 폴더 token. 생략하면 호출자의 루트 디렉터리에 생성 |

## 동작 설명

- **루트 디렉터리 생성**: `--folder-token`을 전달하지 않으면 shortcut이 API에 빈 문자열 `folder_token=""`을 명시적으로 전달해, 백엔드가 "루트 디렉터리" 의미로 생성하게 한다
- **bot 자동 승인**: `--as bot`일 때만 결과에 `permission_grant`가 추가된다
- **네이티브 API도 사용 가능**: 사용자가 내부 API 필드대로 호출하라고 명확히 요청하면 `lark-cli drive files create_folder`를 계속 쓸 수 있다

## 권장 상황

- 사용자가 "Drive에 새 폴더 / 디렉터리 만들어 줘"라고 하면 `drive +create-folder`를 우선 사용한다
- 사용자가 상위 폴더 링크나 token을 주고 그 아래에 계층 디렉터리를 만들어야 하면 `--folder-token`을 전달한다
- 이후에 파일 업로드, 파일 이동, 하위 디렉터리 생성을 해야 하면 반환값의 `folder_token`을 우선 재사용한다

> [!CAUTION]
> `drive +create-folder`는 **쓰기 작업**이며, 실행 전에 반드시 사용자의 의도를 확인한다.

## 참고

- [lark-drive](../SKILL.md) -- Drive 전체 명령
- [lark-shared](../../lark-shared/SKILL.md) -- 인증과 전역 파라미터

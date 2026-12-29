# base +base-copy

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

기존 Base를 복사한다. 내용 없이 구조만 복사할 수도 있다.

## 권장 명령

```bash
lark-cli base +base-copy \
  --base-token app_xxx \
  --name "Copied Base"

lark-cli base +base-copy \
  --base-token app_xxx \
  --name "Copied Base" \
  --folder-token fld_xxx \
  --time-zone Asia/Shanghai \
  --without-content
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | 원본 Base Token |
| `--name <name>` | 아니요 | 새 Base 이름 |
| `--folder-token <token>` | 아니요 | 대상 폴더 token |
| `--time-zone <tz>` | 아니요 | 시간대, 예: `Asia/Shanghai` |
| `--without-content` | 아니요 | 구조만 복사하고 내용은 복사하지 않음 |

## API 입력 파라미터 상세

**HTTP 메서드와 경로:**

```
POST /open-apis/base/v3/bases/:base_token/copy
```

## 반환 핵심

- `base`를 반환한다.
- CLI가 `copied: true`를 추가로 표시한다.
- 결과를 답변할 때 새 Base의 접근 가능한 링크를 반드시 먼저 알려야 한다:
  - 반환 결과의 `base.url`을 우선 사용
  - 새 Base의 token도 함께 반환. 필드 이름은 실제 반환값을 따르며 흔히 `base_token` 또는 `app_token`
  - 이번 반환에 `url`이 없으면 최소한 새 Base의 이름과 token을 반환

> [!IMPORTANT]
> Base를 **앱 신원(bot)으로 복사**한 경우, shortcut은 복사에 성공한 뒤 현재 CLI 사용자에게 해당 Base의 `full_access`(관리자) 권한을 자동으로 추가하려 시도하고 출력에 `permission_grant` 필드를 덧붙인다.
>
> `permission_grant.status`의 의미는 다음과 같다:
> - `granted`: 현재 CLI 사용자가 해당 Base의 관리자 권한을 받음
> - `skipped`: Base 복사는 성공했지만 승인할 현재 CLI 사용자가 없거나 복사 결과에 승인 가능한 token이 없음
> - `failed`: Base 복사는 성공했지만 자동 승인에 실패함. 결과에 실패 원인이 포함되며, 사용자는 나중에 승인을 재시도하거나 앱 신원(bot)으로 해당 Base를 계속 처리할 수 있음
>
> 복사 결과를 답변할 때는 `base token`과 접근 가능한 링크 외에 `permission_grant` 결과도 반드시 사용자에게 명확히 알려야 한다.
>
> **그래도 owner 이전은 임의로 실행하지 마세요.** 사용자가 owner를 자신에게 옮겨야 하면 반드시 따로 확인해야 한다.

## 워크플로

> [!CAUTION]
> 이는 **쓰기 작업**이다 — 실행 전에 반드시 사용자에게 확인해야 한다.

1. 먼저 원본 Base Token을 확인한다.
2. `--name`, `--folder-token`, `--time-zone`은 모두 선택 항목이다. 사용자가 요구하지 않았으면 이 선택 파라미터를 추가로 묻지 마세요.
3. 구조만 필요하면 `--without-content`를 명시적으로 전달한다.
4. 복사에 성공하면 새 Base 이름, token, 응답에 있는 접근 가능한 링크를 정리해 반환한다.

## 참고

- [lark-base-workspace.md](lark-base-workspace.md) — base / workspace 색인 페이지
- [lark-base-base-create.md](lark-base-base-create.md) — 완전히 새 Base 생성

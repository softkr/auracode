
# sheets +create(시트 생성)

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

이 skill에 대응하는 shortcut: `lark-cli sheets +create`.

특징:

- 한 번에 시트를 만들고 URL 반환
- 선택적으로 `--headers/--data`를 주면 생성 후 첫 번째 워크시트의 A1부터 자동으로 기록

> [!CAUTION]
> 이것은 **쓰기 작업**입니다. 실행 전에 반드시 사용자 의도를 확인하세요. `--dry-run`으로 먼저 미리 볼 수 있습니다.

> [!IMPORTANT]
> `lark-cli sheets +create --as bot`처럼 시트를 **앱 신원(bot)으로 만든** 경우, 시트 생성에 성공한 뒤 CLI가 **현재 CLI 사용자에게 해당 시트의 `full_access`(관리 가능 권한)를 자동으로 부여하려고 시도합니다**.
>
> 앱 신원으로 생성하면 결과에 `permission_grant` 필드가 추가로 반환되어 승인 결과를 명확히 알려 준다.
> - `status = granted`: 현재 CLI 사용자가 해당 시트의 관리 가능 권한을 얻음
> - `status = skipped`: 로컬에 사용할 수 있는 현재 사용자 `open_id`가 없어 자동 승인하지 않음. 사용자에게 먼저 `lark-cli auth login`을 완료하도록 안내한 뒤, AI / agent가 앱 신원(bot)으로 현재 사용자에게 계속 권한을 부여하게 할 수 있음
> - `status = failed`: 시트는 생성되었지만 사용자 자동 승인에 실패. 실패 원인이 함께 제공되며, 나중에 재시도하거나 bot 신원으로 계속 처리하라는 안내가 표시됨
>
> `permission_grant.perm = full_access`는 해당 리소스에 "관리 권한"이 부여되었음을 뜻한다.
>
> **owner 이전을 임의로 실행하지 마세요.** 사용자가 owner를 자신에게 이전해야 한다면 반드시 별도로 확인하세요.

## 명령

```bash
# 가장 간단한 형태: 생성만
lark-cli sheets +create --title "창고 관리 매출 보고서"

# 생성하고 헤더 + 초기 데이터 쓰기
lark-cli sheets +create --title "창고 관리 매출 보고서" \
  --headers '["창고","집계 월","입고 금액","출고 금액","매출","매출총이익률"]' \
  --data '[["동부 1창고","2026-03",125000,98000,168000,"41.7%"]]'

# 지정한 폴더에 생성(folder_token)
lark-cli sheets +create --title "테스트 시트" --folder-token "fldbc_xxx"

# 파라미터만 미리보기(요청을 보내지 않음)
lark-cli sheets +create --title "테스트 시트" --dry-run
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--title <title>` | 예 | 시트 제목 |
| `--folder-token <token>` | 아니요 | 클라우드 공간 폴더 token(지정한 디렉터리에 생성) |
| `--headers <json>` | 아니요 | 1차원 배열 JSON(헤더. A1에 기록) |
| `--data <json>` | 아니요 | 2차원 배열 JSON(초기 데이터. 헤더 바로 다음에 기록) |
| `--dry-run` | 아니요 | 파라미터만 출력하고 요청은 실행하지 않음 |

## 출력

JSON, 포함 항목:

- `spreadsheet_token`
- `title`
- `url`
- `permission_grant`(`--as bot`일 때만 반환)

## 참고

- [lark-sheets-write](lark-sheets-write.md) — 이후 덮어쓰기
- [lark-sheets-append](lark-sheets-append.md) — 이후 이어 쓰기
- [lark-shared](../../lark-shared/SKILL.md)

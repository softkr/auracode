# base +base-get

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

Base 하나의 상세 정보를 읽는다.

## 권장 명령

```bash
lark-cli base +base-get \
  --base-token app_xxx
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base Token |

## API 입력 파라미터 상세

**HTTP 메서드와 경로:**

```
GET /open-apis/base/v3/bases/:base_token
```

## 반환 핵심

- `base`를 반환하며 보통 `base_token / name / url` 등의 정보를 포함한다.

## 함정

- ⚠️ 전달하는 값이 `workspace_token`이 아니라 `base_token`인지 먼저 확인하세요.
- ⚠️ 최초 입력이 `/wiki/...`에서 왔으면 `wiki_token`을 `--base-token`으로 바로 쓰지 마세요. `param baseToken is invalid` / `base_token invalid`가 나오면 먼저 `lark-cli wiki spaces get_node`로 `node.obj_token`을 가져온 뒤 `+base-get`을 재시도하세요.

## 참고

- [lark-base-workspace.md](lark-base-workspace.md) — base 색인 페이지

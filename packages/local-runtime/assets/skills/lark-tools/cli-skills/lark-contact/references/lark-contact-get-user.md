
# contact +get-user(사용자 정보 조회)

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

이 skill에 대응하는 shortcut: `lark-cli contact +get-user`.

두 가지 모드를 지원한다:

1. **`--user-id`를 전달하지 않음**: 현재 사용자 본인의 정보 조회(내부적으로 `GET /open-apis/authen/v1/user_info`)
2. **`--user-id`를 전달**: 지정 사용자 정보 조회(내부적으로 `GET /open-apis/contact/v3/users/{user_id}`, 기본값 `user_id_type=open_id`)

## 명령

```bash
# 모드 1: 현재 사용자 조회
lark-cli contact +get-user

# 모드 2: 지정 사용자 조회(기본값 user_id_type=open_id)
lark-cli contact +get-user --user-id ou_xxx

# user_id_type 지정
lark-cli contact +get-user --user-id 4g3f... --user-id-type user_id

# 표 출력(기본값 JSON)
lark-cli contact +get-user --user-id ou_xxx --table
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--user-id <id>` | 아니요 | 사용자 ID. 전달하지 않으면 현재 사용자 조회 |
| `--user-id-type <type>` | 아니요 | `open_id`(기본값) / `union_id` / `user_id` |
| `--table` | 아니요 | 표 출력(기본값 JSON) |

## 흔한 오류(41050)

권한이 없다는 응답(흔한 오류 코드 `41050`)이 오면, 보통 **조직 구조 공개 범위** 제한 때문이다:

- 관리자에게 현재 사용자의 조직 구조 공개 범위 조정을 요청하는 것이 좋다
- 또는 앱 신원(tenant_access_token)으로 바꿔 연락처 API를 호출한다

## 참고

- [lark-contact-search-user](lark-contact-search-user.md) — 먼저 open_id를 검색한 뒤 get
- [lark-shared](../../lark-shared/SKILL.md) — 인증과 전역 파라미터


# contact +search-user(직원 검색)

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

키워드(이름/이메일/휴대폰 번호 등)로 직원을 검색하며, 결과는 보통 친밀도순으로 정렬된다.

이 skill에 대응하는 shortcut: `lark-cli contact +search-user`(내부적으로 `GET /open-apis/search/v1/user` 호출).

## 명령

```bash
# 직원 검색(기본값 표 출력)
lark-cli contact +search-user --query "김민수"

# 페이지 나누기(다음 페이지 가져오기)
lark-cli contact +search-user --query "김민수" --page-size 50 --page-token <PAGE_TOKEN>

# 사람이 읽기 쉬운 형식으로 출력
lark-cli contact +search-user --query "김민수" --format pretty
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--query <text>` | 예 | 검색 키워드 |
| `--page-size <n>` | 아니요 | 페이지 크기(기본값 20, 최대 200) |
| `--page-token <token>` | 아니요 | 페이지 토큰(다음 페이지 요청) |
| `--format` | 아니요 | 출력 형식: json(기본값) \| pretty |

## 흔한 사용법(AI용)

- 기본 출력은 JSON이며 바로 파싱해 사용자 `open_id`를 얻을 수 있다. `--format pretty`로 사람이 읽기 쉬운 형식을 본다.
- 결과가 `has_more=true`이면 `page_token`을 계속 전달해 페이지를 넘기고, `page_size`를 무턱대고 키우지 않는다.

## 참고

- [lark-shared](../../lark-shared/SKILL.md) — 인증과 전역 파라미터

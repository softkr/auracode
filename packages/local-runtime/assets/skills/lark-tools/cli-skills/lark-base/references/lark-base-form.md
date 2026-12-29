# base form shortcuts

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

form 관련 명령 색인.

## 명령 안내

| 문서 | 명령 | 설명 |
|------|------|------|
| [lark-base-form-list.md](lark-base-form-list.md) | `+form-list` | 양식을 페이지 단위로 나열 |
| [lark-base-form-get.md](lark-base-form-get.md) | `+form-get` | 양식 상세 조회 |
| [lark-base-form-create.md](lark-base-form-create.md) | `+form-create` | 양식 생성 |
| [lark-base-form-update.md](lark-base-form-update.md) | `+form-update` | 양식 업데이트 |
| [lark-base-form-delete.md](lark-base-form-delete.md) | `+form-delete` | 양식 삭제 |

## 관련 문서

- [lark-base-form-questions.md](lark-base-form-questions.md) — 양식 질문(양식 필드) 관리

## 설명

- 모음 페이지는 목차 역할만 한다. 각 명령의 상세 설명은 해당 명령 문서를 본다.
- 모든 `+xxx-list` 호출은 직렬로 실행해야 한다. 여러 list 요청을 일괄 실행할 때도 직렬로만 실행한다.

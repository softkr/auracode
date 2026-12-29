# base table shortcuts

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

table 관련 명령 색인.

## 명령 안내

| 문서 | 명령 | 설명 |
|------|------|------|
| [lark-base-table-list.md](lark-base-table-list.md) | `+table-list` | 테이블을 페이지 단위로 나열 |
| [lark-base-table-get.md](lark-base-table-get.md) | `+table-get` | 단일 테이블의 개요, 필드, 뷰 조회 |
| [lark-base-table-create.md](lark-base-table-create.md) | `+table-create` | 테이블 생성. 필드 / 뷰 포함 가능 |
| [lark-base-table-update.md](lark-base-table-update.md) | `+table-update` | 테이블 이름 변경 |
| [lark-base-table-delete.md](lark-base-table-delete.md) | `+table-delete` | 테이블 삭제 |

## 설명

- 이 모음 페이지는 목차 역할만 한다. 어떤 table 명령이든 호출하기 전에 반드시 해당 명령의 문서를 먼저 읽는다(이 페이지는 호출 세부 사항을 제공하지 않는다).
- 모든 `+xxx-list` 호출은 직렬로 실행해야 한다. 여러 list 요청을 일괄 실행할 때도 직렬로만 실행한다.

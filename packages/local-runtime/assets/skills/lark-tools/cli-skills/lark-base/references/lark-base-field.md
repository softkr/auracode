# base field shortcuts

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

field 관련 명령 색인.

## 명령 안내

| 문서 | 명령 | 설명 |
|------|------|------|
| [lark-base-field-list.md](lark-base-field-list.md) | `+field-list` | 필드 목록을 페이지 단위로 조회 |
| [lark-base-field-get.md](lark-base-field-get.md) | `+field-get` | 단일 필드 설정 조회 |
| [lark-base-field-create.md](lark-base-field-create.md) | `+field-create` | 필드 생성 |
| [lark-base-field-update.md](lark-base-field-update.md) | `+field-update` | 필드 업데이트 |
| [lark-base-field-search-options.md](lark-base-field-search-options.md) | `+field-search-options` | 선택지 필드의 후보 값 검색 |
| [lark-base-field-delete.md](lark-base-field-delete.md) | `+field-delete` | 필드 삭제 |

## 설명

- 모음 페이지는 목차 역할만 한다. 각 명령의 상세 설명은 해당 명령 문서를 본다.
- 모든 `+xxx-list` 호출은 직렬로 실행해야 한다. 여러 list 요청을 일괄 실행할 때도 직렬로만 실행한다.
- 필드 JSON을 쓰기 전에 [lark-base-shortcut-field-properties.md](lark-base-shortcut-field-properties.md)를 먼저 읽는다.

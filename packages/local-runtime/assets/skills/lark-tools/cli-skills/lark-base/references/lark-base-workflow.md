# base workflow shortcuts

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

workflow 관련 명령 색인.

## 명령 안내

| 문서 | 명령 | 설명 |
|------|------|------|
| [lark-base-workflow-list.md](lark-base-workflow-list.md) | `+workflow-list` | Base의 모든 자동화 워크플로 나열 |
| [lark-base-workflow-get.md](lark-base-workflow-get.md) | `+workflow-get` | 단일 워크플로의 상세와 전체 구조 조회 |
| [lark-base-workflow-create.md](lark-base-workflow-create.md) | `+workflow-create` | 새 자동화 워크플로 생성 |
| [lark-base-workflow-update.md](lark-base-workflow-update.md) | `+workflow-update` | 기존 워크플로 정의 전체 교체 |
| [lark-base-workflow-enable.md](lark-base-workflow-enable.md) | `+workflow-enable` | 자동화 워크플로 활성화 |
| [lark-base-workflow-disable.md](lark-base-workflow-disable.md) | `+workflow-disable` | 자동화 워크플로 비활성화 |
| [lark-base-workflow-schema.md](lark-base-workflow-schema.md) | (데이터 구조 참고) | Workflow 생성 및 업데이트 구조 규격 |

## 설명

- 모음 페이지는 목차 역할만 한다. 각 명령의 상세 설명은 해당 명령 문서를 본다.
- **구성 전 선행 작업**: workflow를 생성하거나 업데이트하기 전에는 대개 워크플로 노드의 파라미터로 쓸 테이블(table)이나 필드(field)의 실제 ID 등을 가져와야 한다. 필요에 따라 먼저 [table 명령 색인](lark-base-table.md) 또는 [field 명령 색인](lark-base-field.md)을 참고해 구조를 확인하는 것을 권장한다.
- **Schema 구조 필독**: workflow를 생성하거나 업데이트하기 전에 반드시 [lark-base-workflow-schema.md](lark-base-workflow-schema.md)를 꼼꼼히 읽어 각 트리거와 노드 컴포넌트의 구체적인 구조를 파악한다.

# base view shortcuts

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

view 관련 명령 색인.

## 명령 안내

| 문서 | 명령 | 설명 |
|------|------|------|
| [lark-base-view-list.md](lark-base-view-list.md) | `+view-list` | 뷰를 페이지 단위로 나열 |
| [lark-base-view-get.md](lark-base-view-get.md) | `+view-get` | 뷰 기본 정보 조회 |
| [lark-base-view-create.md](lark-base-view-create.md) | `+view-create` | 뷰 생성 |
| [lark-base-view-delete.md](lark-base-view-delete.md) | `+view-delete` | 뷰 삭제 |
| [lark-base-view-rename.md](lark-base-view-rename.md) | `+view-rename` | 뷰 이름 변경 |
| [lark-base-view-get-filter.md](lark-base-view-get-filter.md) | `+view-get-filter` | 필터 구성 읽기 |
| [lark-base-view-set-filter.md](lark-base-view-set-filter.md) | `+view-set-filter` | 필터 구성 업데이트 |
| [lark-base-view-get-visible-fields.md](lark-base-view-get-visible-fields.md) | `+view-get-visible-fields` | 표시 필드 목록 읽기 |
| [lark-base-view-set-visible-fields.md](lark-base-view-set-visible-fields.md) | `+view-set-visible-fields` | 표시 필드 목록 업데이트 |
| [lark-base-view-get-group.md](lark-base-view-get-group.md) | `+view-get-group` | 그룹 구성 읽기 |
| [lark-base-view-set-group.md](lark-base-view-set-group.md) | `+view-set-group` | 그룹 구성 업데이트 |
| [lark-base-view-get-sort.md](lark-base-view-get-sort.md) | `+view-get-sort` | 정렬 구성 읽기 |
| [lark-base-view-set-sort.md](lark-base-view-set-sort.md) | `+view-set-sort` | 정렬 구성 업데이트 |
| [lark-base-view-get-timebar.md](lark-base-view-get-timebar.md) | `+view-get-timebar` | 타임라인 구성 읽기 |
| [lark-base-view-set-timebar.md](lark-base-view-set-timebar.md) | `+view-set-timebar` | 타임라인 구성 업데이트 |
| [lark-base-view-get-card.md](lark-base-view-get-card.md) | `+view-get-card` | 카드 구성 읽기 |
| [lark-base-view-set-card.md](lark-base-view-set-card.md) | `+view-set-card` | 카드 구성 업데이트 |

## AI 의사결정 전 확인

먼저 뷰 유형을 판단한 뒤 API 기능을 고른다. 지원하지 않는 기능은 호출하지 않는다.

| 뷰 유형 | 사용 가능한 기능 |
|------|------|
| `grid` | `group` `sort` `filter` |
| `kanban` | `group` `sort` `filter` `card` |
| `gallery` | `sort` `filter` `card` |
| `calendar` | `filter` `timebar` |
| `gantt` | `group` `sort` `filter` `timebar` |

## 설명

- 모음 페이지는 목차 역할만 한다. 각 명령의 상세 설명은 해당 명령 문서를 본다.
- 모든 `+xxx-list` 호출은 직렬로 실행해야 한다. 여러 list 요청을 일괄 실행할 때도 직렬로만 실행한다.

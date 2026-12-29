---
name: lark-whiteboard
version: 1.0.0
description: >
  Lark 화이트보드: Lark 클라우드 문서 안의 화이트보드를 조회하고 편집합니다. 화이트보드를 미리보기 이미지로 내보내기, 원본 노드 구조 내보내기, PlantUML/Mermaid 코드 또는 OpenAPI 네이티브 형식으로 화이트보드 내용 업데이트를 지원합니다.
  사용자가 화이트보드 내용을 보거나, 화이트보드 이미지를 내보내거나, 화이트보드를 편집해야 할 때, 또는 아키텍처, 흐름, 조직 관계, 타임라인, 인과, 비교 같은 구조화 정보를 시각적으로 표현해야 할 때 "화이트보드"를 언급했는지와 관계없이 이 skill을 사용하세요.
metadata:
  requires:
    bins: [ "lark-cli" ]
  cliHelp: "lark-cli whiteboard --help"
---

# whiteboard (v1)

**CRITICAL — 시작하기 전에 MUST 먼저 Read 도구로 [`../lark-shared/SKILL.md`](../lark-shared/SKILL.md)를 읽으세요. 인증과 권한 처리가 담겨 있습니다**

## 핵심 개념

### 화이트보드 Token

화이트보드 token은 화이트보드의 고유 식별자입니다. Lark 화이트보드는 클라우드 문서에 삽입되어 있으며, 클라우드 문서의 `docs +fetch` 결과(`<whiteboard token="xxx"/>`
태그)에서 가져오거나, `docs +update`로 화이트보드를 새로 만든 뒤의 `data.board_tokens` 필드에서 가져올 수 있습니다.

## 빠른 판단

차트를 삽입해야 할 때:

1. Lark 화이트보드를 사용할 수 있는가?
    - 가능 → 화이트보드 경로(권장! 편집·협업 가능)
    - 불가 → 이미지 경로

| 사용자 요구                             | 권장 Shortcut                                                                                                                                            |
|----------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------|
| "이 화이트보드 내용 보기"                      | [`+query --output_as image`](references/lark-whiteboard-query.md)                                                                                      |
| "화이트보드를 이미지로 내보내기"                        | [`+query --output_as image`](references/lark-whiteboard-query.md)                                                                                      |
| "화이트보드의 PlantUML/Mermaid 코드 가져오기"      | [`+query --output_as code`](references/lark-whiteboard-query.md)                                                                                       |
| "화이트보드가 PlantUML/Mermaid 코드 블록으로 구성됐는지 확인" | [`+query --output_as code`](references/lark-whiteboard-query.md)                                                                                       |
| "화이트보드의 특정 노드 색상이나 글자 수정"                 | [`+query --output_as raw`](references/lark-whiteboard-query.md) 후 [`+update`](references/lark-whiteboard-update.md)                                    |
| "PlantUML로 화이트보드 그리기"                | [`+update --input_format plantuml`](references/lark-whiteboard-update.md)                                                                              |
| "Mermaid로 화이트보드 그리기"                 | [`+update --input_format mermaid`](references/lark-whiteboard-update.md)                                                                               |
| "화이트보드에 복잡한 차트 그리기"                      | [`+update --input_format raw`](references/lark-whiteboard-update.md), whiteboard-cli 도구를 사용해야 하며 [lark-whiteboard-cli](../lark-whiteboard-cli/SKILL.md) 참조 |

## Shortcuts

| Shortcut                                          | 설명                                          |
|---------------------------------------------------|---------------------------------------------|
| [`+query`](references/lark-whiteboard-query.md)   | 화이트보드를 조회해 미리보기 이미지, 코드 또는 원본 노드 구조로 내보내기                      |
| [`+update`](references/lark-whiteboard-update.md) | 화이트보드 내용 업데이트, PlantUML, Mermaid 또는 OpenAPI 네이티브 형식 입력 지원 |

## Workflow

### 장면 1: 화이트보드 만들기

1. 작성할 화이트보드 Token(사용자 요청 또는 해당 문서에서 획득)과 작성할 내용을 확정하세요
2. [lark-whiteboard-cli](../lark-whiteboard-cli/SKILL.md)를 참조해 화이트보드 내용을 생성하세요
3. [`+update`](references/lark-whiteboard-update.md) shortcut으로 화이트보드 내용을 업데이트하세요

### 장면 2: 화이트보드 수정 또는 개선

1. 수정할 화이트보드 Token을 확정하세요 (사용자 요청 또는 해당 문서에서 획득)
2. [`+query --output_as code`](references/lark-whiteboard-query.md) shortcut으로 화이트보드 코드를 내보내, 화이트보드가 Mermaid 또는
   PlantUML로 그려졌는지 확인하세요
    1. +query --output_as code가 Mermaid / PlantUML 코드 블록을 반환했으면, 이 코드를 바탕으로 개선·수정하세요
    2. 코드 블록이 반환되지 않았으면 [`+query --output_as image`](references/lark-whiteboard-query.md)로
       화이트보드 미리보기 이미지를 가져와, 이미지 내용을 바탕으로 [lark-whiteboard-cli](../lark-whiteboard-cli/SKILL.md)를 참조해 다시 그려 개선하세요
    3. 사용자가 특정 노드의 텍스트 내용/색상만 간단히 수정하려는 경우에는 [
       `+query --output_as raw`](references/lark-whiteboard-query.md) shortcut으로 화이트보드의 네이티브 OpenAPI 형식을 내보내 이를 바탕으로 수정할 수 있습니다.
    4. 사용자의 명확한 요구가 있으면 사용자 요구를 우선하세요.
3. [`+update`](references/lark-whiteboard-update.md) shortcut으로 새 화이트보드 내용을 만드세요. 사용자 요구에 따라 [
   `docs +update`](../lark-doc/references/lark-doc-update.md)로 새 화이트보드를 만들거나, [
   `+update --overwrite`](references/lark-whiteboard-update.md)로 기존 화이트보드를 덮어써 업데이트해야 할 수 있습니다.

## lark-doc과 함께 사용하기

### 장면 1: 문서에서 화이트보드 token 가져오기

1. `lark-doc`의 [`+fetch`](../lark-doc/references/lark-doc-fetch.md)로 문서 내용을 가져오세요
2. 반환된 markdown에서 `<whiteboard token="xxx"/>` 태그를 파싱해 화이트보드 token을 기록하세요
3. 이 skill의 `+query` 또는 `+update`로 화이트보드를 읽거나 조작하세요

### 장면 2: 화이트보드를 새로 만들어 편집하기(전체 절차)

가장 흔한 사용 장면이며, **아래 단계를 모두 빠짐없이 실행해야 합니다**:

1. `lark-doc`의 [`+update`](../lark-doc/references/lark-doc-update.md)로 빈 화이트보드를 만드세요
    - markdown에 `<whiteboard type="blank"></whiteboard>`를 전달
    - **이 XML 태그는 이스케이프하지 마세요**
    - 화이트보드가 여러 개 필요하면 whiteboard 태그를 여러 번 반복

2. 응답의 `data.board_tokens`에서 새로 만든 화이트보드의 token 목록을 가져오세요
    - 각 token에 대응하는 차트 유형과 위치를 기록

3. 문서 주제에 맞춰 화이트보드마다 알맞은 내용을 설계하세요
    - 아래 "자주 쓰는 차트 템플릿과 참조 가이드"를 보고 적절한 문법 선택
    - Mermaid(권장), PlantUML 또는 [lark-whiteboard-cli](../lark-whiteboard-cli/SKILL.md)로 내용 생성

4. **화이트보드를 하나씩 업데이트**: 이 skill의 `+update` shortcut으로 각 화이트보드 내용을 편집하세요
    - 화이트보드 token을 하나도 빠뜨리지 말 것
    - 모든 화이트보드에 빈 상태가 아닌 실제 내용이 있는지 확인

### 자주 쓰는 차트 템플릿과 참조 가이드

| 차트 유형           | 권장 문법               | 상세 참조 가이드                                                                                      |
|----------------|--------------------|---------------------------------------------------------------------------------------------|
| 아키텍처 다이어그램            | whiteboard-cli DSL | [lark-whiteboard-cli/scenes/architecture.md](../lark-whiteboard-cli/scenes/architecture.md) |
| 순서도            | whiteboard-cli DSL | [lark-whiteboard-cli/scenes/flowchart.md](../lark-whiteboard-cli/scenes/flowchart.md)       |
| 조직도          | whiteboard-cli DSL | [lark-whiteboard-cli/scenes/organization.md](../lark-whiteboard-cli/scenes/organization.md) |
| 마일스톤/타임라인        | whiteboard-cli DSL | [lark-whiteboard-cli/scenes/milestone.md](../lark-whiteboard-cli/scenes/milestone.md)       |
| 피시본 다이어그램            | whiteboard-cli DSL | [lark-whiteboard-cli/scenes/fishbone.md](../lark-whiteboard-cli/scenes/fishbone.md)         |
| 비교도            | whiteboard-cli DSL | [lark-whiteboard-cli/scenes/comparison.md](../lark-whiteboard-cli/scenes/comparison.md)     |
| 플라이휠 다이어그램            | whiteboard-cli DSL | [lark-whiteboard-cli/scenes/flywheel.md](../lark-whiteboard-cli/scenes/flywheel.md)         |
| 피라미드 다이어그램           | whiteboard-cli DSL | [lark-whiteboard-cli/scenes/pyramid.md](../lark-whiteboard-cli/scenes/pyramid.md)           |
| 마인드맵/원형 차트/시퀀스 다이어그램/클래스 다이어그램 | Mermaid            | [lark-whiteboard-cli/scenes/mermaid.md](../lark-whiteboard-cli/scenes/mermaid.md)           |
| 세로 막대 차트            | whiteboard-cli DSL | [lark-whiteboard-cli/scenes/bar-chart.md](../lark-whiteboard-cli/scenes/bar-chart.md)       |
| 꺾은선 차트            | whiteboard-cli DSL | [lark-whiteboard-cli/scenes/line-chart.md](../lark-whiteboard-cli/scenes/line-chart.md)     |
| 트리 차트            | whiteboard-cli DSL | [lark-whiteboard-cli/scenes/treemap.md](../lark-whiteboard-cli/scenes/treemap.md)           |
| 퍼널 차트            | whiteboard-cli DSL | [lark-whiteboard-cli/scenes/funnel.md](../lark-whiteboard-cli/scenes/funnel.md)             |
| 스윔레인 다이어그램            | whiteboard-cli DSL | [lark-whiteboard-cli/scenes/swimlane.md](../lark-whiteboard-cli/scenes/swimlane.md)         |

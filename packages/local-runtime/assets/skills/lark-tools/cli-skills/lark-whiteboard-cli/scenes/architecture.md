# 시스템 아키텍처 다이어그램

적용 대상: 계층형 아키텍처 다이어그램, 마이크로서비스 아키텍처 다이어그램, 프런트엔드·백엔드 아키텍처 다이어그램 등 모듈 구분이 명확한 장면.

## Content 제약

- **충분히 펼치기**: 사용자가 "IM 아키텍처"라고 하면 접속 계층(Web/iOS/Android/데스크톱), 게이트웨이 계층(접속/라우팅/보안), 서비스 계층(핵심 서비스+지원 서비스 두 하위 영역), 저장 계층(MySQL/Redis/MongoDB + 괄호로 용도 설명)까지 펼친다
- 계층당 노드 3-6개. 6개를 넘으면 두 줄로 나누거나 하위 영역으로 분리한다(예: "핵심 서비스"와 "지원 서비스"를 각각 하위 frame으로)
- 계층 라벨은 짧게(2-4자). 예: "접속 계층", "게이트웨이"
- 노드마다 제목 + 짧은 설명을 둔다(예: "사용자 서비스\n가입 로그인과 권한 관리")
- 기술 컴포넌트는 괄호로 기술 스택을 밝힌다(예: "메시지 큐\n(Kafka)")
- 저장 노드는 반드시 `cylinder` 유형을 쓴다(곡률 16px 고정, `fill-container` 너비 금지, 120-200 고정 너비 사용). cylinder는 한 줄에 최대 4개(4개를 넘으면 줄을 바꾸거나 같은 종류를 합친다. 예: MySQL 여러 개를 "관계형 데이터베이스\n(MySQL)"로 병합)
- 사이드바(운영 모니터링, 인프라 등)는 사용자가 명시적으로 요구할 때만 추가하며 최대 2-3개 항목. 임의로 사이드바를 추가하지 않는다
- icon+text 조합을 쓰면 내용을 더 직관적으로 보여 주고 식별성을 높일 수 있다
- **연결선: 꼭 필요하지 않으면 그리지 않는다.** 아키텍처 다이어그램은 계층 구조 자체가 호출 방향(상위가 하위를 호출)을 표현하므로 모든 노드 쌍을 연결할 필요가 없다. 특정 호출 관계를 강조할 때만 그리며, 총 3-5개를 넘지 않는다

## Layout 선택

| 패턴                 | 적용 조건                                  | 특징                                                                                         |
| -------------------- | ----------------------------------------- | -------------------------------------------------------------------------------------------- |
| **grid(계층 띠)** | 명확한 상하 계층 관계(접속→게이트웨이→서비스→저장) | 행=계층, 각 행은 horizontal frame으로 노드 균등 분할. 왼쪽 text 라벨 + 오른쪽 계층 frame(Label-Outside 패턴) |
| **grid(격자 행렬)** | 여러 모듈이 동급, 명확한 계층 없음                    | N×M 격자 균등 분할, 칸마다 모듈 하나                                                                   |
| **혼합(섬 형태)**   | 모듈 간 그물형 상호 연결, 뚜렷한 계층 없음                | 거시적으로 `layout: "none"` + x/y로 모듈 섬을 배치하고, 미시적으로 각 섬 내부는 flex 레이아웃                     |

## Layout 규칙

- **루트 노드**: 고정 너비(1200), `height: "fit-content"`, `layout: "vertical"`, `gap: 20`, `padding: 24`
- **본문 2단**(사이드바가 있을 때): horizontal frame, `alignItems: "stretch"`, `gap: 16`
  - 왼쪽 layers-container: `width: "fill-container"`, vertical, `gap: 16`
  - 오른쪽 sidebar: 고정 너비 160-180, `height: "fill-container"`, `justifyContent: "space-between"`
- **단일 계층(Label-Outside)**: horizontal frame, 왼쪽 text 라벨(`width: 80`, `textAlign: "right"`), 오른쪽 계층 frame(`fill-container`, borderWidth/borderRadius 포함, `padding: 24`, `gap: 16`). **Label-Outside를 쓰는 이유**: 라벨을 frame 바깥에 두면 더 간결하고, frame 안에 좁은 rect를 중첩해 글자가 세로로 배열되거나 정렬이 어긋나는 문제를 피할 수 있다.
- **하위 영역**: 계층 frame 안에 horizontal wrapper를 중첩하고(`alignItems: "stretch"`로 같은 줄의 높이를 맞춤) 그 안에 vertical frame 여러 개(각 하위 영역)를 둔다. 하위 영역마다 자체 제목 text + 내용 행을 가진다. 행 안의 컴포넌트는 `width: "fill-container"`로 자동 균등 분할.
- **사이드바**: 독립된 논리 블록 frame으로 분리하고(예: "운영 모니터링"과 "인프라"를 분리) 각 블록은 `height: "fill-container"`. 바깥 `justifyContent: "space-between"`으로 왼쪽과 정렬을 맞추고, 내부에는 `justifyContent: "center"`를 설정해 내용을 가운데로 둘 수 있다.
- **행 안 라벨**: 계층 안에 여러 열을 가로지르는 특수 컴포넌트(예: 미들웨어)가 있으면 "왼쪽 작은 라벨 + 오른쪽 컴포넌트 묶음"의 가로 레이아웃을 쓸 수 있다

## 골격 예시

### 계층 띠(Label-Outside + 사이드바)

```json
{
  "version": 2,
  "nodes": [
    {
      "type": "frame",
      "id": "root",
      "x": 0, "y": 0,
      "width": 1200,
      "height": "fit-content",
      "layout": "vertical",
      "gap": 20,
      "padding": 24,
      "children": [
        {
          "type": "text",
          "id": "title",
          "width": "fill-container",
          "height": "fit-content",
          "text": "[차트 제목]",
          "fontSize": 24,
          "textAlign": "center",
          "verticalAlign": "middle"
        },
        {
          "type": "frame",
          "id": "main-container",
          "width": "fill-container",
          "height": "fit-content",
          "layout": "horizontal",
          "alignItems": "stretch",
          "gap": 16,
          "padding": 0,
          "children": [
            {
              "type": "frame",
              "id": "layers-container",
              "width": "fill-container",
              "height": "fit-content",
              "layout": "vertical",
              "alignItems": "stretch",
              "gap": 16,
              "padding": 0,
              "children": [
                {
                  "type": "frame",
                  "id": "row-layer-1",
                  "width": "fill-container",
                  "height": "fit-content",
                  "layout": "horizontal",
                  "gap": 24,
                  "padding": 0,
                  "alignItems": "center",
                  "children": [
                    {
                      "type": "text",
                      "id": "label-1",
                      "width": 80,
                      "height": "fit-content",
                      "text": "[계층 라벨]",
                      "fontSize": 20,
                      "textAlign": "right"
                    },
                    {
                      "type": "frame",
                      "id": "layer-1",
                      "width": "fill-container",
                      "height": "fit-content",
                      "borderWidth": 2,
                      "borderRadius": 8,
                      "layout": "horizontal",
                      "gap": 16,
                      "padding": 24,
                      "alignItems": "stretch",
                      "children": [
                        { "type": "rect", "id": "n-1-1", "width": "fill-container", "height": "fit-content", "text": "[노드명]", "borderRadius": 8, "borderWidth": 2, "fontSize": 14, "textAlign": "center", "verticalAlign": "middle" },
                        { "type": "rect", "id": "n-1-2", "width": "fill-container", "height": "fit-content", "text": "[노드명]", "borderRadius": 8, "borderWidth": 2, "fontSize": 14, "textAlign": "center", "verticalAlign": "middle" },
                        { "type": "rect", "id": "n-1-3", "width": "fill-container", "height": "fit-content", "text": "[노드명]", "borderRadius": 8, "borderWidth": 2, "fontSize": 14, "textAlign": "center", "verticalAlign": "middle" }
                      ]
                    }
                  ]
                },
                {
                  "type": "frame",
                  "id": "row-layer-2",
                  "width": "fill-container",
                  "height": "fit-content",
                  "layout": "horizontal",
                  "gap": 24,
                  "padding": 0,
                  "alignItems": "center",
                  "children": [
                    {
                      "type": "text",
                      "id": "label-2",
                      "width": 80,
                      "height": "fit-content",
                      "text": "[계층 라벨]",
                      "fontSize": 20,
                      "textAlign": "right"
                    },
                    {
                      "type": "frame",
                      "id": "layer-2",
                      "width": "fill-container",
                      "height": "fit-content",
                      "borderWidth": 2,
                      "borderRadius": 8,
                      "layout": "vertical",
                      "gap": 16,
                      "padding": 24,
                      "alignItems": "stretch",
                      "children": [
                        {
                          "type": "frame",
                          "id": "subareas-wrapper",
                          "width": "fill-container",
                          "height": "fit-content",
                          "layout": "horizontal",
                          "alignItems": "stretch",
                          "gap": 16,
                          "padding": 0,
                          "children": [
                            {
                              "type": "frame",
                              "id": "subarea-a",
                              "width": "fill-container",
                              "height": "fit-content",
                              "layout": "vertical",
                              "gap": 8,
                              "padding": 12,
                              "borderRadius": 8,
                              "borderWidth": 2,
                              "children": [
                                { "type": "text", "id": "title-a", "width": "fill-container", "height": "fit-content", "text": "[하위 영역명]", "fontSize": 14, "textAlign": "center", "verticalAlign": "middle" },
                                {
                                  "type": "frame",
                                  "id": "row-a-1",
                                  "width": "fill-container",
                                  "height": "fit-content",
                                  "layout": "horizontal",
                                  "gap": 8,
                                  "padding": 0,
                                  "children": [
                                    { "type": "rect", "id": "sa-1", "width": "fill-container", "height": "fit-content", "text": "[노드명]", "borderRadius": 8, "borderWidth": 2, "fontSize": 14, "textAlign": "center", "verticalAlign": "middle" },
                                    { "type": "rect", "id": "sa-2", "width": "fill-container", "height": "fit-content", "text": "[노드명]", "borderRadius": 8, "borderWidth": 2, "fontSize": 14, "textAlign": "center", "verticalAlign": "middle" }
                                  ]
                                }
                              ]
                            },
                            {
                              "type": "frame",
                              "id": "subarea-b",
                              "width": "fill-container",
                              "height": "fit-content",
                              "layout": "vertical",
                              "gap": 8,
                              "padding": 12,
                              "borderRadius": 8,
                              "borderWidth": 2,
                              "children": [
                                { "type": "text", "id": "title-b", "width": "fill-container", "height": "fit-content", "text": "[하위 영역명]", "fontSize": 14, "textAlign": "center", "verticalAlign": "middle" },
                                {
                                  "type": "frame",
                                  "id": "row-b-1",
                                  "width": "fill-container",
                                  "height": "fit-content",
                                  "layout": "horizontal",
                                  "gap": 8,
                                  "padding": 0,
                                  "children": [
                                    { "type": "rect", "id": "sb-1", "width": "fill-container", "height": "fit-content", "text": "[노드명]", "borderRadius": 8, "borderWidth": 2, "fontSize": 14, "textAlign": "center", "verticalAlign": "middle" },
                                    { "type": "rect", "id": "sb-2", "width": "fill-container", "height": "fit-content", "text": "[노드명]", "borderRadius": 8, "borderWidth": 2, "fontSize": 14, "textAlign": "center", "verticalAlign": "middle" }
                                  ]
                                }
                              ]
                            }
                          ]
                        }
                      ]
                    }
                  ]
                },
                {
                  "type": "frame",
                  "id": "row-layer-3",
                  "width": "fill-container",
                  "height": "fit-content",
                  "layout": "horizontal",
                  "gap": 24,
                  "padding": 0,
                  "alignItems": "center",
                  "children": [
                    {
                      "type": "text",
                      "id": "label-3",
                      "width": 80,
                      "height": "fit-content",
                      "text": "[계층 라벨]",
                      "fontSize": 20,
                      "textAlign": "right"
                    },
                    {
                      "type": "frame",
                      "id": "layer-3",
                      "width": "fill-container",
                      "height": "fit-content",
                      "borderWidth": 2,
                      "borderRadius": 8,
                      "layout": "horizontal",
                      "gap": 0,
                      "padding": 24,
                      "justifyContent": "space-around",
                      "children": [
                        { "type": "cylinder", "id": "db-1", "width": 140, "height": "fit-content", "text": "[저장소명]", "borderWidth": 2, "fontSize": 14, "textAlign": "center", "verticalAlign": "middle" },
                        { "type": "cylinder", "id": "db-2", "width": 140, "height": "fit-content", "text": "[저장소명]", "borderWidth": 2, "fontSize": 14, "textAlign": "center", "verticalAlign": "middle" }
                      ]
                    }
                  ]
                }
              ]
            },
            {
              "type": "frame",
              "id": "right-sidebar-wrapper",
              "width": 180,
              "height": "fill-container",
              "layout": "vertical",
              "alignItems": "stretch",
              "justifyContent": "space-between",
              "gap": 16,
              "padding": 0,
              "children": [
                {
                  "type": "frame",
                  "id": "side-block-1",
                  "width": "fill-container",
                  "height": "fill-container",
                  "layout": "vertical",
                  "alignItems": "stretch",
                  "justifyContent": "center",
                  "gap": 12,
                  "padding": 16,
                  "borderRadius": 8,
                  "borderWidth": 2,
                  "children": [
                    { "type": "text", "id": "side-title-1", "width": "fill-container", "height": "fit-content", "text": "[사이드바 모듈명]", "fontSize": 14, "textAlign": "center", "verticalAlign": "middle" },
                    {
                      "type": "frame",
                      "id": "side-items-1",
                      "width": "fill-container",
                      "height": "fit-content",
                      "layout": "vertical",
                      "gap": 8,
                      "padding": 0,
                      "children": [
                        { "type": "rect", "id": "s-1", "width": "fill-container", "height": "fit-content", "text": "[노드명]", "borderRadius": 8, "borderWidth": 2, "fontSize": 14, "textAlign": "center", "verticalAlign": "middle" },
                        { "type": "rect", "id": "s-2", "width": "fill-container", "height": "fit-content", "text": "[노드명]", "borderRadius": 8, "borderWidth": 2, "fontSize": 14, "textAlign": "center", "verticalAlign": "middle" }
                      ]
                    }
                  ]
                },
                {
                  "type": "frame",
                  "id": "side-block-2",
                  "width": "fill-container",
                  "height": "fill-container",
                  "layout": "vertical",
                  "alignItems": "stretch",
                  "justifyContent": "center",
                  "gap": 12,
                  "padding": 16,
                  "borderRadius": 8,
                  "borderWidth": 2,
                  "children": [
                    { "type": "text", "id": "side-title-2", "width": "fill-container", "height": "fit-content", "text": "[사이드바 모듈명]", "fontSize": 14, "textAlign": "center", "verticalAlign": "middle" },
                    {
                      "type": "frame",
                      "id": "side-items-2",
                      "width": "fill-container",
                      "height": "fit-content",
                      "layout": "vertical",
                      "gap": 8,
                      "padding": 0,
                      "children": [
                        { "type": "rect", "id": "s-3", "width": "fill-container", "height": "fit-content", "text": "[노드명]", "borderRadius": 8, "borderWidth": 2, "fontSize": 14, "textAlign": "center", "verticalAlign": "middle" },
                        { "type": "rect", "id": "s-4", "width": "fill-container", "height": "fit-content", "text": "[노드명]", "borderRadius": 8, "borderWidth": 2, "fontSize": 14, "textAlign": "center", "verticalAlign": "middle" }
                      ]
                    }
                  ]
                }
              ]
            }
          ]
        }
      ]
    }
  ]
}
```

### 섬 형태(그물형 상호 연결)

```json
{
  "version": 2,
  "nodes": [
    {
      "type": "frame",
      "id": "root",
      "x": 0, "y": 0,
      "width": 1200,
      "height": 800,
      "layout": "none",
      "padding": 24,
      "children": [
        {
          "type": "text",
          "id": "title",
          "x": 0, "y": 0,
          "width": 1152,
          "height": "fit-content",
          "text": "[차트 제목]",
          "fontSize": 24,
          "textAlign": "center",
          "verticalAlign": "middle"
        },
        {
          "type": "frame",
          "id": "island-a",
          "x": 40, "y": 60,
          "width": 320,
          "height": "fit-content",
          "layout": "vertical",
          "gap": 12,
          "padding": 20,
          "borderWidth": 2,
          "borderRadius": 8,
          "children": [
            { "type": "text", "id": "island-a-title", "width": "fill-container", "height": "fit-content", "text": "[모듈명]", "fontSize": 16, "textAlign": "center", "verticalAlign": "middle" },
            { "type": "rect", "id": "ia-1", "width": "fill-container", "height": "fit-content", "text": "[노드명]", "borderRadius": 8, "borderWidth": 2, "fontSize": 14, "textAlign": "center", "verticalAlign": "middle" },
            { "type": "rect", "id": "ia-2", "width": "fill-container", "height": "fit-content", "text": "[노드명]", "borderRadius": 8, "borderWidth": 2, "fontSize": 14, "textAlign": "center", "verticalAlign": "middle" }
          ]
        },
        {
          "type": "frame",
          "id": "island-b",
          "x": 440, "y": 60,
          "width": 320,
          "height": "fit-content",
          "layout": "vertical",
          "gap": 12,
          "padding": 20,
          "borderWidth": 2,
          "borderRadius": 8,
          "children": [
            { "type": "text", "id": "island-b-title", "width": "fill-container", "height": "fit-content", "text": "[모듈명]", "fontSize": 16, "textAlign": "center", "verticalAlign": "middle" },
            { "type": "rect", "id": "ib-1", "width": "fill-container", "height": "fit-content", "text": "[노드명]", "borderRadius": 8, "borderWidth": 2, "fontSize": 14, "textAlign": "center", "verticalAlign": "middle" },
            { "type": "rect", "id": "ib-2", "width": "fill-container", "height": "fit-content", "text": "[노드명]", "borderRadius": 8, "borderWidth": 2, "fontSize": 14, "textAlign": "center", "verticalAlign": "middle" }
          ]
        },
        {
          "type": "frame",
          "id": "island-c",
          "x": 240, "y": 340,
          "width": 320,
          "height": "fit-content",
          "layout": "vertical",
          "gap": 12,
          "padding": 20,
          "borderWidth": 2,
          "borderRadius": 8,
          "children": [
            { "type": "text", "id": "island-c-title", "width": "fill-container", "height": "fit-content", "text": "[모듈명]", "fontSize": 16, "textAlign": "center", "verticalAlign": "middle" },
            { "type": "rect", "id": "ic-1", "width": "fill-container", "height": "fit-content", "text": "[노드명]", "borderRadius": 8, "borderWidth": 2, "fontSize": 14, "textAlign": "center", "verticalAlign": "middle" }
          ]
        }
      ]
    },
    { "type": "connector", "connector": { "from": "ia-1", "to": "ib-1", "fromAnchor": "right", "toAnchor": "left", "lineShape": "straight", "lineWidth": 2, "endArrow": "arrow" } },
    { "type": "connector", "connector": { "from": "island-a", "to": "ic-1", "fromAnchor": "bottom", "toAnchor": "top", "lineShape": "rightAngle", "lineWidth": 2, "endArrow": "arrow" } },
    { "type": "connector", "connector": { "from": "island-b", "to": "ic-1", "fromAnchor": "bottom", "toAnchor": "top", "lineShape": "rightAngle", "lineWidth": 2, "endArrow": "arrow" } }
  ]
}
```

## 함정

- **모든 아키텍처 다이어그램에 계층 띠를 쓰기**: 여러 모듈이 동급의 그물형으로 연결되면 섬 형태를, 명확한 계층이 없으면 격자 행렬을 선택해야 한다. 정보 구조를 먼저 판단한 뒤 레이아웃을 고른다.
- **연결선이 너무 많아 교차**: 아키텍처 다이어그램은 꼭 필요하지 않으면 연결선을 그리지 않는다. 계층 구조 자체가 호출 방향을 표현하므로 모든 노드 쌍을 연결할 필요가 없다. 꼭 그려야 하면 핵심 경로 3-5개까지만.
- **계층 라벨에 frame title 사용(읽을 수 없음)**: 계층 라벨은 반드시 독립 text 노드를 frame 바깥에 두고(Label-Outside 패턴), frame 내부에 넣지 않는다.
- **cylinder에 fill-container 너비 사용**: cylinder 곡률은 16px 고정이고 너비에 따라 확대되지 않으므로 고정 너비(120-200)를 써야 한다.
- **사이드바 논리 혼합**: "운영 모니터링"과 "인프라"는 반드시 독립 frame이어야 하며, 하나의 긴 띠로 합치면 안 된다.
- **루트 노드에 고정 너비가 없음**: 루트 frame은 명확한 너비(예: 1200)가 있어야 한다. 없으면 하위 노드의 `fill-container`를 계산할 수 없다.

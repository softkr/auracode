# 스윔레인 다이어그램(Swimlane)

적용 대상: 역할/시스템을 넘나드는 엔드 투 엔드 흐름(사용자/게이트웨이/서비스/저장소/콜백), 다중 레인 협업 흐름, 시스템 상호작용 흐름도.

두 가지 방향을 지원한다:
- **수평 스윔레인**: 레인은 가로 띠(위에서 아래로 배열), 흐름은 왼쪽에서 오른쪽으로 진행
- **수직 스윔레인**: 레인은 세로 열(왼쪽에서 오른쪽으로 배열), 흐름은 위에서 아래로 진행

## Content 제약

- 레인 수(lanes)는 3-7 권장. 7개를 넘으면 가독성이 크게 떨어진다. 더 필요하면 같은 종류를 우선 합치거나 두 그림으로 나눈다
- 단계 수(stages)는 4-8 권장. 8개를 넘으면 인접 단계를 우선 합치거나 “대표 단계”로 바꾼다
- 단계마다 레인당 “주 단계 카드”는 최대 1개. 같은 단계에 여러 단계가 필요하면 한 칸 안에서 세로로 쌓는다(2-3개가 상한)
- 노드 텍스트는 1-2줄 위주. 긴 글은 `\n`으로 직접 줄 바꿈해 한 줄이 너무 길어 카드가 넓어지지 않게 한다
- 꼭 필요한 연결선만 그린다: 스윔레인 다이어그램의 구조가 이미 “어느 역할/시스템에 속하는지 + 발생 순서”를 표현하므로, 연결선은 레인 간 상호작용, 핵심 인과 관계, 비동기 이벤트 흐름에만 쓴다

## Layout 선택

| 패턴 | 적용 조건 | 특징 |
|------|---------|------|
| **수평 스윔레인** | 기본 권장. 흐름이 자연스럽게 왼→오른쪽으로 진행 | lanes=행, stages=열; 레인이 달라도 같은 단계는 x를 엄격히 정렬 |
| **수직 스윔레인** | 사용자가 세로 버전을 명확히 요구하거나 캔버스가 세로 스크롤 읽기에 더 적합할 때 | lanes=열, stages=행; 레인이 달라도 같은 단계는 y를 엄격히 정렬 |

## Layout 규칙

### 공통 규칙(두 방향 모두 적용)

1. **그리드 정렬이 최우선**: 레인이 달라도 같은 단계는 엄격히 정렬해야 한다(수평은 x, 수직은 y 정렬). 정렬은 “공유 단계 눈금자(stage ruler / stage slots)”로 구현하며, 눈대중이나 노드별 임의 좌표 입력에 의존하지 않는다
2. **실제 노드만 생성**: 레인 간 단계를 엄격히 정렬하기 위해 모든 단계에 투명한 **stage cell**을 일괄 유지한다. 실제 단계의 cell 안에만 카드 노드를 만들고, 단계 인덱스로 해당 슬롯에 매핑한다
3. **레인 컨테이너에 배경색 금지**: 각 레인은 눈에 보이는 그룹 컨테이너이며 테두리로만 그룹을 표현한다(옅은 회색의 가는 점선 `borderDash: "dashed"`, `borderWidth: 1`, `borderColor: "#DEE0E3"`로 통일 권장). 시각적 잡음을 줄이기 위해 **어떤 유색 배경도 레인 바탕색으로 쓰면 안 된다**. 시각적 투명을 유지하도록 `fillColor: "transparent"`를 명시해야 한다
4. **단계 카드**: `rect` 사용. 분명한 시각 층위를 위해 카드는 **반드시 옅은 배경색으로 채우고**(`references/style.md`의 옅은 팔레트 참조, 예: 아주 옅은 테마색), 테두리는 해당 테마 주색(`borderWidth: 1-2`), 글자는 가독성을 위해 짙은 색(예: `#1F2329`)을 사용한다. 둥근 모서리는 통일하고, 너비와 높이는 읽기를 우선해 너무 좁아 줄 바꿈이 많아지지 않게 한다
5. **간격**: connector 연결선이 있으면 카드 사이 주축 간격은 반드시 `gap >= 40`. 연결선에 글자(`label`)가 있으면 충분한 읽기 공간을 위해 주축 간격은 반드시 `gap >= 64`.

### 하위 노드 정렬

- **같은 단계는 엄격히 정렬**: 모든 레인이 같은 stage slots 세트를 재사용한다. 카드 자체 너비나 눈대중으로 정렬하지 않는다
- **카드 너비 일치**: 같은 레인의 단계 카드는 너비를 통일해야 한다. 통일된 고정 너비를 쓰거나 같은 슬롯 너비를 엄격히 재사용하는 것을 권장
- **stack 컨테이너 통일 사용**: 내용이 있는 단계는 `layout: "vertical"` stack frame(카드 1-3개 세로 쌓기)을 일괄 사용한다. 빈 단계는 stack/카드를 만들지 않되 투명 cell은 남겨 정렬을 보장
- **세로 가운데 정렬하되 정렬은 유지**: stage cell은 기본 `alignItems: "stretch"`이며, `justifyContent: "center"`로 카드를 cell 안 가운데에 두어 좌우 경계를 엄격히 맞춘다
- **바탕색으로 행/열을 구분하지 않음**: 단계 그리드는 기본적으로 배경색이 필요 없다. “약한” 행/열 경계 힌트가 필요하면 stage cell에 1px 가는 테두리를 우선 추가한다(`fillColor: "transparent"`는 유지해 시각적으로 투명)

### Flex 그리드 모드(기본)

- lane body는 Flex 레이아웃 사용: 수평 스윔레인은 `layout: "horizontal"`, 수직 스윔레인은 `layout: "vertical"`
- 단계마다 **stage cell**(자리 차지 셀)을 생성한다. 빈 단계의 cell은 투명하게 남기고, cell 안에서는 `layout: "vertical"` stack으로 카드 1-3개를 담는다
- 공통 매개변수: `slotWidth: 180-220`(수평 스윔레인 cell 너비), `slotHeight: 64-104`(수직 스윔레인 cell 높이 권장 구간), `gap: 40-56`(연결선이 있으면 반드시 ≥40), `stackGap: 8`, `lanePadding: 16`
- 정렬 규칙: 모든 레인이 같은 `slotWidth/slotHeight/gap`을 재사용. 같은 단계는 각 레인에서 같은 cell 인덱스를 써서 엄격한 정렬 보장
- 크기 의미: lane body의 `width/height`는 `"fit-content"`(Yoga 자동 맞춤), 카드는 `height: "fit-content"`, Flex 컨테이너 안에는 하위 노드 `x/y`를 쓰지 않음
- 콘텐츠 밀도: 카드 글은 1-2줄, 같은 단계 쌓기 상한은 2-3. 상한을 넘으면 인접 단계로 나누거나 글을 줄이는 것을 우선

### 레인 간 간격(lanesGap)

- 루트 컨테이너가 모든 레인을 담음: 수평 스윔레인은 `layout: "vertical"`, 수직 스윔레인은 `layout: "horizontal"`
- 레인 간 주축 간격 `lanesGap`을 고정(`64-80` 권장). 간격이 넓으면 레인 간 연결선(특히 글자가 있을 때)에 여백이 늘어 겹침이 덜해 보인다
- 각 레인은 루트 컨테이너의 하위 frame이며, 내부에는 위의 Flex 그리드 stage cell 레이아웃을 사용
- `lanesGap`은 `lanePadding/stackGap`과 독립적이며, lane 내용의 증감이 레인 간 간격에 영향을 주면 안 됨
- 4px 기준선 정렬: `lanesGap`, `lanePadding`, cell 크기는 4의 배수 정렬 권장

### 수평 스윔레인(lanes=행, stages=열)

- 루트 컨테이너: `layout: "vertical"`, `gap: lanesGap` 고정, `alignItems: "stretch"`, 제목은 맨 위
- 각 레인: 눈에 보이는 frame(그룹 컨테이너) 하나, 내부는 `layout: "horizontal"`로 두 부분으로 나눔:
  - 왼쪽 lane label: 고정 너비 text(예: 100-140), 세로 가운데, 왼쪽 정렬(`textAlign: "left"`). title은 단계 카드보다 눈에 띄어야 하며, `fontSize: 18-20` + `fontWeight: "bold"` + 레인 테두리와 같은 `textColor`로 구현하는 것을 우선
  - 오른쪽 lane body: `layout: "horizontal"`, 전체 단계 **stage cell** 배열을 포함. cell 너비는 `slotWidth`로 고정, 인접 cell 간 `gap` 통일, 빈 단계 cell은 투명하게 유지
- 단계 카드: 카드 너비 통일(예: 160-220)을 권장하고, 모든 레인에서 같은 `slotWidth / gap`을 재사용해 레인 간 단계의 x 정렬을 엄격히 보장

### 수직 스윔레인(lanes=열, stages=행)

- 루트 컨테이너: `layout: "horizontal"`, `gap: lanesGap` 고정, `alignItems: "stretch"`, 제목은 맨 위
- 각 레인: 눈에 보이는 frame(그룹 컨테이너) 하나, 내부 `layout: "vertical"`:
  - 상단 lane label: 반드시 별도의 `lane label frame`에 두며, label frame은 `width: "fill-container"`, `alignItems: "center"`, `justifyContent: "center"`를 사용하고 `paddingTop`으로 레인 윗변과의 gap을 확보(`12-16` 권장, 4px 기준선에 맞춤. 예: `padding: [12, 8, 8, 8]`). 내부 text는 `width: "fill-container"` + `textAlign: "center"`로 title이 레인 전체 상단에서 **가로 가운데**에 오게 함
  - lane body: `layout: "vertical"`, 전체 단계 **stage cell** 배열을 포함. cell 높이는 `slotHeight`로 고정, 인접 cell 간 `gap` 통일, 빈 단계 cell은 투명하게 유지
  - 내용 가운데 정렬: stage cell에는 `alignItems: "center"` + `justifyContent: "center"`를 권장해 카드가 각 cell 안에서 가로/세로 가운데에 오게 함. 카드 너비는 `slotWidth`를 넘지 않게(또는 고정 너비) 해, `"fill-container"`로 늘어나 “가운데가 아닌 것처럼 보이는” 일을 방지
- 단계 카드: 카드 높이 통일 또는 `slotHeight / gap` 통일을 권장해 레인 간 단계의 y 정렬을 엄격히 보장
- 레인 바깥 컨테이너에는 `fillColor: "transparent"`, `borderDash: "dashed"`, `borderWidth: 1`, `borderColor: "#DEE0E3"`(옅은 회색 통일)를 명시해야 한다. 그렇지 않으면 가상 frame으로 컴파일되어 렌더링되지 않음
- 높이 통일(Flex 자동 맞춤, 선택): 루트 컨테이너에 `alignItems: "stretch"`를 쓰고, 각 레인의 바깥 frame에 `height: "fill-container"`를 사용. 레인 내부는 그대로 lane label + lane body 구조 유지

예시:

```json
{
  "version": 2,
  "nodes": [
    {
      "type": "frame",
      "id": "lanes-root",
      "x": 40, "y": 40,
      "layout": "horizontal",
      "gap": 64,
      "alignItems": "stretch",
      "children": [
        {
          "type": "frame",
          "id": "lane-left",
          "layout": "vertical",
          "width": "fit-content",
          "height": "fill-container",
          "fillColor": "transparent",
          "borderDash": "dashed",
          "borderWidth": 1,
          "borderColor": "#DEE0E3",
          "children": [
            { "type": "frame", "id": "lane-left-label-wrap", "layout": "vertical", "width": "fill-container", "height": "fit-content",
              "alignItems": "center", "justifyContent": "center", "padding": [12, 8, 8, 8], "children": [
                { "type": "text", "id": "lane-left-label", "text": "Lane Left", "width": "fill-container", "height": "fit-content",
                  "textAlign": "center", "verticalAlign": "middle", "fontSize": 18, "fontWeight": "bold", "textColor": "#5178C6" }
              ] },
            { "type": "frame", "id": "lane-left-body", "layout": "vertical",
              "gap": 64, "padding": 16,
              "children": [
                { "type": "frame", "id": "stage-1-cell-left", "layout": "vertical", "width": 220, "height": 80, "alignItems": "center", "justifyContent": "center",
                  "children": [{ "type": "rect", "id": "c-s1", "width": 200, "height": "fit-content", "fillColor": "#E1EAFA", "borderColor": "#5178C6", "borderWidth": 2, "borderRadius": 8 }] },
                { "type": "frame", "id": "stage-2-cell-left", "layout": "vertical", "width": 220, "height": 80, "alignItems": "center", "justifyContent": "center", "children": [] }
              ] }
          ]
        },
        {
          "type": "frame",
          "id": "lane-right",
          "layout": "vertical",
          "width": "fit-content",
          "height": "fill-container",
          "fillColor": "transparent",
          "borderDash": "dashed",
          "borderWidth": 1,
          "borderColor": "#DEE0E3",
          "children": [
            { "type": "frame", "id": "lane-right-label-wrap", "layout": "vertical", "width": "fill-container", "height": "fit-content",
              "alignItems": "center", "justifyContent": "center", "padding": [12, 8, 8, 8], "children": [
                { "type": "text", "id": "lane-right-label", "text": "Lane Right", "width": "fill-container", "height": "fit-content",
                  "textAlign": "center", "verticalAlign": "middle", "fontSize": 18, "fontWeight": "bold", "textColor": "#8569CB" }
              ] },
            { "type": "frame", "id": "lane-right-body", "layout": "vertical",
              "gap": 64, "padding": 16,
              "children": [
                { "type": "frame", "id": "stage-1-cell-right", "layout": "vertical", "width": 220, "height": 80, "alignItems": "center", "justifyContent": "center", "children": [] },
                { "type": "frame", "id": "stage-2-cell-right", "layout": "vertical", "width": 220, "height": 80, "alignItems": "center", "justifyContent": "center",
                  "children": [{ "type": "rect", "id": "d-s2", "width": 200, "height": "fit-content", "fillColor": "#EAE6F3", "borderColor": "#8569CB", "borderWidth": 2, "borderRadius": 8 }] }
              ] }
          ]
        }
      ]
    },
    { "type": "connector", "connector": { "from": "c-s1", "to": "d-s2",
      "lineShape": "polyline", "lineColor": "#BBBFC4", "lineWidth": 2, "endArrow": "arrow" } }
  ]
}
```

### 레인 배색(기본 팔레트)

- **레인 테두리**: 모든 레인 바깥 컨테이너는 옅은 회색의 가는 점선으로 통일(`borderColor: "#DEE0E3"`, `borderWidth: 1`, `borderDash: "dashed"`).
- **레인 제목**: `references/style.md`의 클래식 팔레트에서 레인마다 다른 테마색을 배정하고, 레인 title의 `textColor`에 그 테마색을 사용.
- **콘텐츠 노드(rect)**: "옅은 바탕색 + 테마색 테두리" 전략을 사용. `fillColor`는 해당 레인 테마색에 대응하는 아주 옅은 색(예: 옅은 파랑, 옅은 보라), `borderColor`는 해당 테마색, 글자 `textColor`는 짙은 색 `#1F2329`로 통일.
- **연결선(connector)**: 연결선 색은 회색 `#BBBFC4`로 고정하며 레인 색을 따라 바꾸지 않음. 연결선에 글자(`label`)가 있으면, 글자가 테두리에 겹쳐 읽기 어려워지지 않도록 연결선 글자에 순백 배경(`labelFillColor: "#FFFFFF"`)을 설정해 바탕 무늬를 가려야 함.

주의: "가상 frame"을 만들지 마세요(`references/schema.md`의 설명 참조). lane 바깥은 컴파일 시 생략되지 않도록 눈에 보이는 속성을 반드시 가져야 합니다.


## 연결선 규칙(connectors.md 강제 참조)

스윔레인 다이어그램의 모든 연결선 선택과 작성법은 `references/connectors.md`를 엄격히 따라야 하며, 특히 다음을 지키세요:
- `connector`는 반드시 `WBDocument.nodes` 최상위에 두고 `children`에 중첩할 수 없음
- 기본적으로 자동 우회 우선 사용: `lineShape: "polyline"` / `"rightAngle"`, `waypoints`는 쓰지 않음
- `lineShape`를 지정하지 않으면 기본으로 `"rightAngle"` 사용
- 꼭 필요할 때만 앵커 방향을 강제하며, 앵커 선택은 노드의 상대 위치와 일치해야 함
- 연결선이 있으면 카드 간격은 반드시 `gap >= 40`. 연결선에 글자(`label`)가 있으면 주축 간격은 반드시 `gap >= 64`
- 글자가 있는 연결선은 바탕 무늬를 가리도록 `labelFillColor: "#FFFFFF"`를 반드시 설정

스윔레인 다이어그램 맥락에서의 적용 제약:
- **기본적으로 앵커를 쓰지 않고** 엔진의 자동 추론에 맡긴다. "왼→오른쪽 진행 / 위→아래 진행"을 강제해야 할 때만 쓴다
- "비동기/이벤트 흐름/푸시"(SSE/Chunk 등)를 표현해야 할 때: `lineStyle: "dashed"`를 쓰고 `label`로 의미를 설명. 나머지 매개변수는 connectors.md를 따름
- "레이아웃 전용이고 최적화로 제거될 수 있는 가상 frame"에는 연결하지 말고, 가능한 한 구체적인 단계 카드의 노드 id에 연결(`references/schema.md`의 가상 frame 함정 참조)

## 골격 예시

> 예시는 레이아웃의 구조와 정렬 방법을 보여 준다. 실제 노드 스타일은 현재 레이아웃 규칙을 만족하는 전제에서 `references/style.md`를 참조한다

- 수평 스윔레인 예시:

```json
{
  "version": 2,
  "nodes": [
    {
      "type": "frame",
      "id": "lanes-root",
      "x": 40,
      "y": 40,
      "layout": "vertical",
      "gap": 64,
      "alignItems": "stretch",
      "padding": 0,
      "width": "fit-content",
      "height": "fit-content",
      "children": [
        {
          "type": "frame",
          "id": "lane-a",
          "layout": "horizontal",
          "gap": 64,
          "padding": 16,
          "width": "fit-content",
          "height": "fill-container",
      "fillColor": "transparent",
      "borderDash": "dashed",
      "borderWidth": 1,
      "borderColor": "#DEE0E3",
          "children": [
        {
          "type": "text",
          "id": "lane-a-label",
          "text": "Lane A",
          "width": 120,
          "height": "fit-content",
          "textAlign": "left",
          "verticalAlign": "middle",
          "fontSize": 18,
          "fontWeight": "bold",
          "textColor": "#5178C6"
        },
        {
          "type": "frame",
          "id": "stage-1-cell-a",
          "layout": "vertical",
          "gap": 8,
          "padding": 0,
          "width": 200,
          "height": "fit-content",
          "fillColor": "transparent",
          "alignItems": "stretch",
          "justifyContent": "center",
          "children": [
                {
                  "type": "rect",
                  "id": "a-s1",
                  "width": "fill-container",
                  "height": "fit-content",
                  "fillColor": "#E1EAFA",
                  "borderColor": "#5178C6",
                  "borderWidth": 2,
                  "borderRadius": 8,
                  "text": "[단계 1 노드]",
                  "fontSize": 14,
                  "textColor": "#1F2329",
                  "textAlign": "center",
                  "verticalAlign": "middle"
                }
              ]
            },
        {
          "type": "frame",
          "id": "stage-2-cell-a",
          "layout": "vertical",
          "gap": 8,
          "padding": 0,
          "width": 200,
          "height": "fit-content",
          "fillColor": "transparent",
          "alignItems": "stretch",
          "justifyContent": "center",
          "children": []
        }
          ]
        },
        {
          "type": "frame",
          "id": "lane-b",
          "layout": "horizontal",
          "gap": 64,
          "padding": 16,
          "width": "fit-content",
          "height": "fill-container",
      "fillColor": "transparent",
      "borderDash": "dashed",
      "borderWidth": 1,
      "borderColor": "#DEE0E3",
          "children": [
        {
          "type": "text",
          "id": "lane-b-label",
          "text": "Lane B",
          "width": 120,
          "height": "fit-content",
          "textAlign": "left",
          "verticalAlign": "middle",
          "fontSize": 18,
          "fontWeight": "bold",
          "textColor": "#8569CB"
        },
        {
          "type": "frame",
          "id": "stage-1-cell-b",
          "layout": "vertical",
          "gap": 8,
          "padding": 0,
          "width": 200,
          "height": "fit-content",
          "fillColor": "transparent",
          "alignItems": "stretch",
          "justifyContent": "center",
          "children": []
        },
        {
          "type": "frame",
          "id": "stage-2-cell-b",
          "layout": "vertical",
          "gap": 8,
          "padding": 0,
          "width": 200,
          "height": "fit-content",
          "fillColor": "transparent",
          "alignItems": "stretch",
          "justifyContent": "center",
          "children": [
                {
                  "type": "rect",
                  "id": "b-s2",
                  "width": "fill-container",
                  "height": "fit-content",
                  "fillColor": "#EAE6F3",
                  "borderColor": "#8569CB",
                  "borderWidth": 2,
                  "borderRadius": 8,
                  "text": "[단계 2 노드]",
                  "fontSize": 14,
                  "textColor": "#1F2329",
                  "textAlign": "center",
                  "verticalAlign": "middle"
                }
              ]
            }
          ]
        }
      ]
    },
    {
      "type": "connector",
      "connector": {
        "from": "a-s1",
        "to": "b-s2",
        "lineShape": "polyline",
        "lineColor": "#BBBFC4",
        "lineWidth": 2,
        "endArrow": "arrow",
        "label": "[레인 간 상호작용]",
        "labelFillColor": "#FFFFFF"
      }
    }
  ]
}
```

- 수직 스윔레인 예시: 위의 "수직 스윔레인" 참조

- 모든 레인에서 `slotWidth/slotHeight/gap`을 통일하고, 단계마다 자리 차지용 **stage cell**을 생성(빈 단계 cell은 투명하게 유지)
- Flex 컨테이너 안에는 하위 노드 `x/y`를 쓰지 않음. 정렬은 cell 인덱스와 통일된 크기로 구현
- 실제 단계만 해당 cell 안에 카드를 생성. 빈 단계는 카드를 만들지 않되 그리드가 온전하도록 cell은 유지
- 연결선은 `nodes` 최상위에 두고 구체적인 단계 카드 id에 연결하며, `lane-*-body` 같은 레이아웃 컨테이너에는 연결하지 않음
- **수평 스윔레인**: 루트 컨테이너는 `layout: "vertical"`로 `lanesGap` 고정; lane body는 `layout: "horizontal"`; cell은 고정 너비 `slotWidth`; 주축 `gap` 통일
- **수직 스윔레인**: 루트 컨테이너는 `layout: "horizontal"`로 `lanesGap` 고정; lane body는 `layout: "vertical"`; cell은 고정 높이 `slotHeight`; 주축 `gap` 통일
- **레인 title**: title은 단계 카드보다 눈에 띄게 하되 글꼴 크기, 굵기, 글자색으로만 강조. 레인 title에 배경 띠를 추가하지 않음

## 함정

- **레인마다 재사용하는 stage slots가 다름**: 같은 단계가 어긋남. `slotWidth / slotHeight / gap`은 모든 레인에서 통일해야 함
- **connector를 children에 넣음**: schema 오류가 나거나 연결되지 않음(connectors.md 참조)
- **보조 컨테이너를 눈에 보이는 요소로 그림**: lane body 등 지지용 frame은 `fillColor: "transparent"`를 유지하고, 레인 그룹 컨테이너 외에는 테두리를 추가하지 않음
- **waypoints를 너무 일찍 손으로 작성**: 먼저 엔진의 자동 우회에 맡기고, 꼭 필요할 때만 waypoints로 직접 제어
- **연결선 과다**: connectors.md의 연결선 수 전략에 따라 줄여야 함. 그렇지 않으면 레인 간 선이 서로 가려 읽을 수 없음

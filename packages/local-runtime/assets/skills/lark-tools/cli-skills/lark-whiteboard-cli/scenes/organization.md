# 조직도

적용 대상: 회사 조직 구조, 모듈 의존 트리, 분류 계층 트리 등 트리형 계층 구조 장면.

## Content 제약

- 계층 ≤ 4
- 부모 노드마다 하위 노드 ≤ 5개
- 잎 노드는 의미가 있어야 함(숫자만 채우려고 빈 노드를 추가하지 않음)
- 긴 글은 `\n`으로 직접 줄 바꿈(예: "개발 책임자\n(CTO)")

## Layout 선택

| 패턴 | 적용 조건 | 특징 |
|------|---------|------|
| **tree(가운데 펼침)** | 명확한 종속 관계가 있는 계층 구조 | 루트 노드 가운데, 하위 노드 가로 배열, 층별로 펼침. 각 "부모+자식"은 vertical frame으로 감쌈(서브트리 모듈) |
| **grid(행렬식)** | 여러 부서가 동급이고 부서마다 내부 세분이 있음 | 부서를 가로 균등 분할, 부서 내부는 vertical 목록 |

## Layout 규칙

다음 규칙을 어기면 연결선이 꼬이거나 레이아웃이 무너진다:

1. **서브트리 감싸기 패턴(핵심)**: 부모 노드와 그 하위 노드 묶음을 `layout: "vertical"` + `alignItems: "center"` frame 하나로 감싼다. 모든 부모 노드를 한 층에, 모든 하위 노드를 다른 층에 두는 것은 **금지**. *위반 결과: 부모 노드와 하위 노드 묶음의 중심이 어긋나 직교 연결선이 합쳐지지 못하고 평행선 두 개로 갈라진다.*
2. **같은 층 노드는 같은 높이 권장**: 같은 층 노드의 `height`를 통일(예: 60-70)해 연결선의 가로 주축이 곧게 되도록 한다. 글 길이 차이가 크면 `fit-content`를 써도 되지만 같은 층의 글 줄 수가 비슷해야 한다. *위반 결과: 같은 층 노드의 높낮이가 달라 rightAngle 연결선의 가로 꺾임이 어지러워진다.*
3. **세로 간격 >= 60**: 부모-자식 간 세로 `gap: 60`. *위반 결과: 연결선 엔진이 꺾고 합칠 공간이 부족해 선이 도형을 관통하거나 일찍 갈라진다.*
4. **잎 컨테이너는 짝수 너비**: 잎 노드를 담는 가로 frame의 너비는 직접 계산해야 한다(하위 노드 너비 합 + gap × (n-1)). 예: 120px 노드 2개 + 20px gap = `width: 260`. 또는 `fill-container`로 자동 균등 분할. *위반 결과: 부모 노드 중심과 하위 노드 묶음 중심이 픽셀 단위로 어긋난다.*
5. **같은 층 형제 간 가로 gap: 20-40**
6. 최소 글꼴 크기 14px
7. 연결선: 모든 부모-자식 연결선은 `lineShape: "rightAngle"`(버스 스타일), `fromAnchor: "bottom"`, `toAnchor: "top"` 필수. *위반 결과: 조직도 특유의 버스 시각 효과를 잃는다.*
8. 잎 노드가 눌려 겹치지 않도록 루트 frame 너비를 충분히(예: 1200-1600) 확보
9. 계층별로 fontSize, borderWidth, 색을 단계적으로 구분(예: Root 짙은 회색 → L1 옅은 파랑 → L2 옅은 초록 → L3 옅은 보라)
10. 긴 글은 `\n`으로 직접 줄 바꿈(예: "인프라 본부\n(클라우드 네이티브 포함)")하고 노드 높이가 충분히 담을 수 있게 한다

## 골격 예시

### 트리형 펼침(서브트리 감싸기 패턴)

```json
{
  "version": 2,
  "nodes": [
    {
      "type": "frame",
      "width": 1200,
      "height": "fit-content",
      "layout": "vertical",
      "gap": 48,
      "padding": 40,
      "alignItems": "center",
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
          "type": "rect",
          "id": "root-node",
          "width": 240,
          "height": "fit-content",
          "borderWidth": 3,
          "borderRadius": 8,
          "text": "[루트 노드명]",
          "fontSize": 18,
          "padding": 12
        },
        {
          "type": "frame",
          "width": "fill-container",
          "height": "fit-content",
          "layout": "horizontal",
          "gap": 40,
          "padding": 0,
          "alignItems": "stretch",
          "children": [
            {
              "type": "frame",
              "width": "fill-container",
              "height": "fit-content",
              "layout": "vertical",
              "gap": 48,
              "padding": 0,
              "alignItems": "center",
              "children": [
                {
                  "type": "rect",
                  "id": "child-a",
                  "width": 200,
                  "height": "fit-content",
                  "borderWidth": 2,
                  "borderRadius": 8,
                  "text": "[하위 노드명]",
                  "fontSize": 16,
                  "padding": 10
                },
                {
                  "type": "frame",
                  "width": "fill-container",
                  "height": "fit-content",
                  "layout": "horizontal",
                  "gap": 40,
                  "padding": 0,
                  "alignItems": "stretch",
                  "children": [
                    { "type": "rect", "id": "leaf-a1", "width": "fill-container", "height": "fit-content", "borderWidth": 1, "borderRadius": 8, "text": "[잎 노드명]", "fontSize": 14, "padding": 8 },
                    { "type": "rect", "id": "leaf-a2", "width": "fill-container", "height": "fit-content", "borderWidth": 1, "borderRadius": 8, "text": "[잎 노드명]", "fontSize": 14, "padding": 8 }
                  ]
                }
              ]
            },
            {
              "type": "frame",
              "width": "fill-container",
              "height": "fit-content",
              "layout": "vertical",
              "gap": 48,
              "padding": 0,
              "alignItems": "center",
              "children": [
                {
                  "type": "rect",
                  "id": "child-b",
                  "width": 200,
                  "height": "fit-content",
                  "borderWidth": 2,
                  "borderRadius": 8,
                  "text": "[하위 노드명]",
                  "fontSize": 16,
                  "padding": 10
                },
                {
                  "type": "frame",
                  "width": "fill-container",
                  "height": "fit-content",
                  "layout": "horizontal",
                  "gap": 40,
                  "padding": 0,
                  "alignItems": "stretch",
                  "children": [
                    { "type": "rect", "id": "leaf-b1", "width": "fill-container", "height": "fit-content", "borderWidth": 1, "borderRadius": 8, "text": "[잎 노드명]", "fontSize": 14, "padding": 8 },
                    { "type": "rect", "id": "leaf-b2", "width": "fill-container", "height": "fit-content", "borderWidth": 1, "borderRadius": 8, "text": "[잎 노드명]", "fontSize": 14, "padding": 8 }
                  ]
                }
              ]
            }
          ]
        }
      ]
    },
    { "type": "connector", "connector": { "from": "root-node", "to": "child-a", "fromAnchor": "bottom", "toAnchor": "top", "lineShape": "rightAngle", "lineWidth": 2 } },
    { "type": "connector", "connector": { "from": "root-node", "to": "child-b", "fromAnchor": "bottom", "toAnchor": "top", "lineShape": "rightAngle", "lineWidth": 2 } },
    { "type": "connector", "connector": { "from": "child-a", "to": "leaf-a1", "fromAnchor": "bottom", "toAnchor": "top", "lineShape": "rightAngle", "lineWidth": 2 } },
    { "type": "connector", "connector": { "from": "child-a", "to": "leaf-a2", "fromAnchor": "bottom", "toAnchor": "top", "lineShape": "rightAngle", "lineWidth": 2 } },
    { "type": "connector", "connector": { "from": "child-b", "to": "leaf-b1", "fromAnchor": "bottom", "toAnchor": "top", "lineShape": "rightAngle", "lineWidth": 2 } },
    { "type": "connector", "connector": { "from": "child-b", "to": "leaf-b2", "fromAnchor": "bottom", "toAnchor": "top", "lineShape": "rightAngle", "lineWidth": 2 } }
  ]
};

fs.writeFileSync('diagram.json', JSON.stringify(doc, null, 2));
```

## 함정

- **부모·자식 층 분리(치명적 오류)**: 같은 수준의 부모 노드를 모두 horizontal frame 하나에, 하위 노드를 모두 다른 곳에 두지 않는다. 반드시 `alignItems: "center"` vertical frame으로 각 부모 노드와 그 하위 노드를 함께 감싼다.
- **같은 층 노드의 높낮이 불균등**: 같은 층 노드는 높이가 같아야(또는 글 줄 수가 비슷해야) 한다. 그렇지 않으면 rightAngle 연결선의 가로 꺾임이 어지러워진다.
- **세로 간격 부족**: 부모-자식 간 gap은 >= 60이어야 한다. 부족하면 연결선 엔진이 꺾어 합칠 수 없다. 80도 쓰지 않는다. 3-4층이면 세로로 과하게 늘어난다.
- **트리 펼침 대신 선형 체인으로 만듦**: 부모 노드의 하위 노드는 가로로 펼쳐야 하며 단일 체인으로 만들지 않는다.
- **연결선에 straight 혼용**: 모든 부모-자식 연결선은 `lineShape: "rightAngle"`, `fromAnchor: "bottom"`, `toAnchor: "top"` 필수.
- **잎 노드 글꼴 12px는 안 보임**: 최소 글꼴 크기 14px.
- **모든 노드가 같은 크기와 스타일**: 계층별로 fontSize, borderWidth, 색에 차이를 둬야 한다(루트>자식>잎).

# 비교도 / 매트릭스

적용 대상: 방안 비교, 기능 매트릭스, 기술 선정 등 여러 선택지를 여러 차원으로 비교하는 장면.

## Content 제약

- **칸마다 내용을 충실하게**: 키워드 하나만 쓰지 말고 구체적인 설명을 준다(예: 단순히 "지원"이 아니라 "MVCC 다중 버전 동시성 제어, 행 수준 잠금 지원")
- 칸마다 내용 길이가 달라도 되지만, 칸당 5줄을 넘지 않는다
- 긴 글(15자 초과)은 `textAlign: "left"` 사용(가운데 정렬하지 않음)
- 첫 행은 제목 행(대상 이름), 첫 열은 차원 라벨 열
- 차원은 최소 4개로, 비교 차원을 충분히 펼친다

## Layout 선택

| 패턴 | 적용 조건 | 특징 |
|------|---------|------|
| **엄격한 grid(기본)** | 모든 비교 장면 | 머리글 행 + 데이터 행, 각 행은 horizontal frame, 행 안 rect 균등 분할 |
| **카드형 비교(대안)** | 차원이 적을 때(2-3개) | 대상마다 독립 카드 하나, 카드 안에 각 차원을 세로로 나열. 카드는 가로 균등 분할: 바깥 `layout: "horizontal"`, 카드마다 `width: "fill-container"` |

## Layout 규칙

- 가장 바깥 frame: `layout: "vertical"`, 고정 `width`(예: 1000), `height: "fit-content"`
- 각 행: horizontal frame, `width: "fill-container"`, `alignItems: "stretch"`
- 행 안의 칸은 모두 `width: "fill-container"`로 열 너비 균등 분할
- 행 간 `gap >= 12`(8은 너무 좁으니 쓰지 않음)
- 행 안의 열 간 `gap: 8-12`
- 제목 행: 짙은 바탕에 흰 글자(구체 색은 style이 제어)
- 열마다 같은 색 테두리로 시각적 일관성 유지
- 칸은 `height: "fit-content"`, 고정 height를 쓰지 않음

## 골격 예시

### 3열 4행 표

```json
{
  "version": 2,
  "nodes": [
    {
      "type": "frame",
      "width": 1000,
      "height": "fit-content",
      "layout": "vertical",
      "gap": 12,
      "padding": 0,
      "children": [
        {
          "type": "text",
          "id": "title",
          "width": "fill-container",
          "height": "fit-content",
          "text": "[비교도 제목]",
          "fontSize": 24,
          "textAlign": "center",
          "verticalAlign": "middle"
        },
        {
          "type": "frame",
          "id": "header-row",
          "width": "fill-container",
          "height": "fit-content",
          "layout": "horizontal",
          "gap": 8,
          "padding": 0,
          "alignItems": "stretch",
          "children": [
            { "type": "rect", "id": "h-dim", "width": "fill-container", "height": "fit-content", "text": "[차원]", "fontSize": 15, "textAlign": "center", "verticalAlign": "middle", "borderRadius": 0, "borderWidth": 2 },
            { "type": "rect", "id": "h-col-1", "width": "fill-container", "height": "fit-content", "text": "[대상A]", "fontSize": 15, "textAlign": "center", "verticalAlign": "middle", "borderRadius": 8, "borderWidth": 2 },
            { "type": "rect", "id": "h-col-2", "width": "fill-container", "height": "fit-content", "text": "[대상B]", "fontSize": 15, "textAlign": "center", "verticalAlign": "middle", "borderRadius": 8, "borderWidth": 2 },
            { "type": "rect", "id": "h-col-3", "width": "fill-container", "height": "fit-content", "text": "[대상C]", "fontSize": 15, "textAlign": "center", "verticalAlign": "middle", "borderRadius": 8, "borderWidth": 2 }
          ]
        },
        {
          "type": "frame",
          "id": "data-row-1",
          "width": "fill-container",
          "height": "fit-content",
          "layout": "horizontal",
          "gap": 8,
          "padding": 0,
          "alignItems": "stretch",
          "children": [
            { "type": "rect", "id": "d1-dim", "width": "fill-container", "height": "fit-content", "text": "[차원1]", "fontSize": 14, "textAlign": "center", "verticalAlign": "middle", "borderRadius": 8, "borderWidth": 2 },
            { "type": "rect", "id": "d1-c1", "width": "fill-container", "height": "fit-content", "text": "[...]", "fontSize": 14, "textAlign": "center", "verticalAlign": "middle", "borderRadius": 8, "borderWidth": 2 },
            { "type": "rect", "id": "d1-c2", "width": "fill-container", "height": "fit-content", "text": "[...]", "fontSize": 14, "textAlign": "center", "verticalAlign": "middle", "borderRadius": 8, "borderWidth": 2 },
            { "type": "rect", "id": "d1-c3", "width": "fill-container", "height": "fit-content", "text": "[...]", "fontSize": 14, "textAlign": "center", "verticalAlign": "middle", "borderRadius": 8, "borderWidth": 2 }
          ]
        },
        {
          "type": "frame",
          "id": "data-row-2",
          "width": "fill-container",
          "height": "fit-content",
          "layout": "horizontal",
          "gap": 8,
          "padding": 0,
          "alignItems": "stretch",
          "children": [
            { "type": "rect", "id": "d2-dim", "width": "fill-container", "height": "fit-content", "text": "[차원2]", "fontSize": 14, "textAlign": "center", "verticalAlign": "middle", "borderRadius": 8, "borderWidth": 2 },
            { "type": "rect", "id": "d2-c1", "width": "fill-container", "height": "fit-content", "text": "[...]", "fontSize": 14, "textAlign": "center", "verticalAlign": "middle", "borderRadius": 8, "borderWidth": 2 },
            { "type": "rect", "id": "d2-c2", "width": "fill-container", "height": "fit-content", "text": "[...]", "fontSize": 14, "textAlign": "center", "verticalAlign": "middle", "borderRadius": 8, "borderWidth": 2 },
            { "type": "rect", "id": "d2-c3", "width": "fill-container", "height": "fit-content", "text": "[...]", "fontSize": 14, "textAlign": "center", "verticalAlign": "middle", "borderRadius": 8, "borderWidth": 2 }
          ]
        },
        {
          "type": "frame",
          "id": "data-row-3",
          "width": "fill-container",
          "height": "fit-content",
          "layout": "horizontal",
          "gap": 8,
          "padding": 0,
          "alignItems": "stretch",
          "children": [
            { "type": "rect", "id": "d3-dim", "width": "fill-container", "height": "fit-content", "text": "[차원3]", "fontSize": 14, "textAlign": "center", "verticalAlign": "middle", "borderRadius": 8, "borderWidth": 2 },
            { "type": "rect", "id": "d3-c1", "width": "fill-container", "height": "fit-content", "text": "[...]", "fontSize": 14, "textAlign": "center", "verticalAlign": "middle", "borderRadius": 8, "borderWidth": 2 },
            { "type": "rect", "id": "d3-c2", "width": "fill-container", "height": "fit-content", "text": "[...]", "fontSize": 14, "textAlign": "center", "verticalAlign": "middle", "borderRadius": 8, "borderWidth": 2 },
            { "type": "rect", "id": "d3-c3", "width": "fill-container", "height": "fit-content", "text": "[...]", "fontSize": 14, "textAlign": "center", "verticalAlign": "middle", "borderRadius": 8, "borderWidth": 2 }
          ]
        }
      ]
    }
  ]
}
```

## 함정

- **행 간격 8px는 너무 좁음**: 행 간 gap은 최소 12. 8은 행과 행이 시각적으로 붙는다.
- **긴 글 가운데 정렬**: 한 줄을 넘는 글은 `textAlign: "left"`로 바꾼다. 가운데 정렬한 여러 줄 글은 읽기 어렵다.
- **열이 너무 많아 각 열이 좁아짐**: 비교 대상은 ≤ 5열(차원 열 포함)을 권장하며, 넘으면 차원을 합치거나 여러 표로 나눈다.
- **열 너비 불균등**: 모든 데이터 열은 `width: "fill-container"`로 균등 분할하고, 특정 열에 고정 너비를 주지 않는다.
- **행 높이 불균등**: 각 행 frame은 반드시 `alignItems: "stretch"`. 그렇지 않으면 같은 행의 칸이 글 줄 수에 따라 높이가 제각각이 된다.
- **차원 라벨 열 누락**: 첫 열에 차원 이름을 두고, 제목 행(차원 열)은 데이터 열과 다른 시각 처리를 한다.
- **칸에 고정 height 사용**: 칸은 반드시 `height: "fit-content"`. 고정 높이는 글자를 잘라 먹는다.

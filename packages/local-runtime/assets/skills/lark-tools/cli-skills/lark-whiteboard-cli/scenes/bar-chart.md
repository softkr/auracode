# 세로 막대 차트

## Content 제약

- 데이터 점 ≤ 12
- 같은 데이터 계열은 같은 색 사용(막대마다 다른 색을 쓰지 않음)
- Y축에는 반드시 단위 표기(예: "만 원", "명")

## Layout 선택

- **스크립트로 좌표 생성**(권장): .js 스크립트로 막대 위치와 높이를 계산하고, 스크립트가 JSON 파일을 출력하면 `npx -y @larksuite/whiteboard-cli@^0.2.0`을 호출해 렌더링
- **절대 위치 직접 작성**: 간단한 막대 차트(막대 ≤ 5개)는 좌표를 직접 작성해도 됨

## Layout 규칙

- 화이트보드 좌표계는 Y축 아래 방향이 양수이므로, 차트의 "바닥 원점"이 가장 큰 Y값을 가지며 막대가 위로 자랄수록 Y가 감소
- 막대는 같은 너비와 간격으로, 바닥을 X축에 맞춤
- 막대 높이: `height = (value / maxValue) * chartHeight`
- 막대 Y좌표: `y = originY - height`
- 좌표축은 connector 직선, 끝에 화살표(endArrow: "arrow")
- 눈금선은 점선 connector(lineStyle: "dashed", endArrow: "none")
- 눈금 표시의 짧은 가로선 connector(endArrow: "none")
- 값 표기는 막대 꼭대기 위에 배치
- 범주 라벨은 X축 아래에 막대 가운데에 맞춰 배치

## 좌표와 크기 계산 가이드

화이트보드 좌표계는 **X축 오른쪽이 양수, Y축 아래가 양수**다. 따라서 차트의 "바닥 원점"이 실제로는 가장 큰 Y좌표를 가지며, 도형이 위로 자랄수록 Y좌표는 계속 감소한다.

1. **차트 영역 결정**:
   - 차트 영역의 높이 `chartHeight`와 너비 `chartWidth` 설정
   - 왼쪽 아래 원점 `(originX, originY)` 설정
   - 예: originX=80, originY=480, chartWidth=1000, chartHeight=400
2. **Y축 매핑(높이 계산)**:
   - 데이터의 최댓값 `maxValue` 찾기
   - maxValue를 "깔끔한 눈금"으로 올림(예: 데이터 최댓값이 190 → maxValue는 200)
   - 막대 높이: `height = (value / maxValue) * chartHeight`
   - 막대 Y좌표: `y = originY - height`
3. **X축 매핑(너비와 X좌표 계산)**:
   - chartWidth를 데이터 개수로 균등 분할: `slotWidth = chartWidth / barCount`
   - 막대 간격 `barGap` 설정(slotWidth의 25%-30% 권장)
   - 막대 너비: `barWidth = slotWidth - barGap`
   - i번째 막대의 X좌표: `x = originX + i * slotWidth + barGap / 2`
4. **Y축 눈금 계산**:
   - 0부터 maxValue까지를 4-6개 눈금으로 균등 분할
   - 각 눈금의 Y좌표: `gridY = originY - (tickValue / maxValue) * chartHeight`
   - 눈금 표시: (originX-10, gridY)에서 (originX, gridY)까지의 짧은 가로선
   - 격자선: (originX, gridY)에서 (originX+chartWidth, gridY)까지의 점선

## 전체 JSON 예시

아래 예시: 막대 3개, 데이터 [120, 200, 150], maxValue=200, originX=80, originY=480, chartWidth=900, chartHeight=400.

- slotWidth = 900 / 3 = 300
- barGap = 80, barWidth = 220
- 눈금: 0, 50, 100, 150, 200(50마다 한 칸, gridInterval = 80px)

```json
{
  "version": 2,
  "nodes": [
    { "type": "rect", "x": 0, "y": 0, "width": 1100, "height": 580 },

    { "type": "text", "x": 80, "y": 10, "width": 900, "height": "fit-content",
      "text": "분기별 매출액 비교", "fontSize": 24, "textAlign": "center" },

    { "type": "text", "x": 10, "y": 40, "width": 60, "height": "fit-content",
      "text": "만 원", "fontSize": 12, "textAlign": "center" },

    { "type": "connector", "connector": {
      "from": { "x": 80, "y": 480 }, "to": { "x": 80, "y": 55 },
      "lineShape": "straight", "lineWidth": 2, "endArrow": "arrow"
    }},
    { "type": "connector", "connector": {
      "from": { "x": 80, "y": 480 }, "to": { "x": 1000, "y": 480 },
      "lineShape": "straight", "lineWidth": 2, "endArrow": "arrow"
    }},

    { "type": "connector", "connector": {
      "from": { "x": 70, "y": 480 }, "to": { "x": 80, "y": 480 },
      "lineShape": "straight", "lineWidth": 1,
      "startArrow": "none", "endArrow": "none"
    }},
    { "type": "text", "x": 20, "y": 470, "width": 50, "height": 20,
      "text": "0", "fontSize": 12, "textAlign": "right" },

    { "type": "connector", "connector": {
      "from": { "x": 70, "y": 400 }, "to": { "x": 80, "y": 400 },
      "lineShape": "straight", "lineWidth": 1,
      "startArrow": "none", "endArrow": "none"
    }},
    { "type": "text", "x": 20, "y": 390, "width": 50, "height": 20,
      "text": "50", "fontSize": 12, "textAlign": "right" },
    { "type": "connector", "connector": {
      "from": { "x": 80, "y": 400 }, "to": { "x": 980, "y": 400 },
      "lineShape": "straight", "lineWidth": 1, "lineStyle": "dashed",
      "startArrow": "none", "endArrow": "none"
    }},

    { "type": "connector", "connector": {
      "from": { "x": 70, "y": 320 }, "to": { "x": 80, "y": 320 },
      "lineShape": "straight", "lineWidth": 1,
      "startArrow": "none", "endArrow": "none"
    }},
    { "type": "text", "x": 20, "y": 310, "width": 50, "height": 20,
      "text": "100", "fontSize": 12, "textAlign": "right" },
    { "type": "connector", "connector": {
      "from": { "x": 80, "y": 320 }, "to": { "x": 980, "y": 320 },
      "lineShape": "straight", "lineWidth": 1, "lineStyle": "dashed",
      "startArrow": "none", "endArrow": "none"
    }},

    { "type": "connector", "connector": {
      "from": { "x": 70, "y": 240 }, "to": { "x": 80, "y": 240 },
      "lineShape": "straight", "lineWidth": 1,
      "startArrow": "none", "endArrow": "none"
    }},
    { "type": "text", "x": 20, "y": 230, "width": 50, "height": 20,
      "text": "150", "fontSize": 12, "textAlign": "right" },
    { "type": "connector", "connector": {
      "from": { "x": 80, "y": 240 }, "to": { "x": 980, "y": 240 },
      "lineShape": "straight", "lineWidth": 1, "lineStyle": "dashed",
      "startArrow": "none", "endArrow": "none"
    }},

    { "type": "connector", "connector": {
      "from": { "x": 70, "y": 160 }, "to": { "x": 80, "y": 160 },
      "lineShape": "straight", "lineWidth": 1,
      "startArrow": "none", "endArrow": "none"
    }},
    { "type": "text", "x": 20, "y": 150, "width": 50, "height": 20,
      "text": "200", "fontSize": 12, "textAlign": "right" },
    { "type": "connector", "connector": {
      "from": { "x": 80, "y": 160 }, "to": { "x": 980, "y": 160 },
      "lineShape": "straight", "lineWidth": 1, "lineStyle": "dashed",
      "startArrow": "none", "endArrow": "none"
    }},

    { "type": "rect", "id": "bar-0", "x": 120, "y": 240,
      "width": 220, "height": 240, "borderRadius": 4 },
    { "type": "text", "x": 120, "y": 215,
      "width": 220, "height": 20,
      "text": "120", "fontSize": 14, "textAlign": "center" },
    { "type": "text", "x": 120, "y": 490,
      "width": 220, "height": 30,
      "text": "Q1", "fontSize": 14, "textAlign": "center" },

    { "type": "rect", "id": "bar-1", "x": 420, "y": 80,
      "width": 220, "height": 400, "borderRadius": 4 },
    { "type": "text", "x": 420, "y": 55,
      "width": 220, "height": 20,
      "text": "200", "fontSize": 14, "textAlign": "center" },
    { "type": "text", "x": 420, "y": 490,
      "width": 220, "height": 30,
      "text": "Q2", "fontSize": 14, "textAlign": "center" },

    { "type": "rect", "id": "bar-2", "x": 720, "y": 180,
      "width": 220, "height": 300, "borderRadius": 4 },
    { "type": "text", "x": 720, "y": 155,
      "width": 220, "height": 20,
      "text": "150", "fontSize": 14, "textAlign": "center" },
    { "type": "text", "x": 720, "y": 490,
      "width": 220, "height": 30,
      "text": "Q3", "fontSize": 14, "textAlign": "center" }
  ]
}
```

좌표 유도 검증:
- bar-0 (120): height = (120/200)*400 = 240, y = 480-240 = 240
- bar-1 (200): height = (200/200)*400 = 400, y = 480-400 = 80
- bar-2 (150): height = (150/200)*400 = 300, y = 480-300 = 180
- bar-0 x = 80 + 0*300 + 80/2 = 120, bar-1 x = 80 + 1*300 + 40 = 420, bar-2 x = 80 + 2*300 + 40 = 720

## 함정

- 단일 계열에 여러 색 사용(비전문적): 같은 데이터 계열의 모든 막대는 같은 색을 써야 함
- Y축 단위 표기가 없어 읽는 사람이 값의 의미를 이해할 수 없음
- 막대 간격이 불균일(스크립트에서 barGap을 일괄 계산해야 함)
- Y축 눈금 표시와 눈금선에 실수로 화살표가 붙음
- 좌표축에 화살표를 빠뜨림

# 꺾은선 차트

## Content 제약

- 데이터 점 ≤ 15
- Y축에는 반드시 단위 표기(예: "만 원", "%")
- 꺾은선 계열 ≤ 3(넘으면 너무 빽빽해 알아보기 어려움)

## Layout 선택

- **스크립트로 좌표 생성**(권장): .js 스크립트로 데이터 점 좌표와 꺾은선 경로를 계산하고, 스크립트가 JSON 파일을 출력하면 `npx -y @larksuite/whiteboard-cli@^0.2.0`을 호출해 렌더링

## Layout 규칙

- 화이트보드 좌표계는 Y축 아래 방향이 양수이므로, 차트의 "바닥 원점"이 가장 큰 Y값을 가지며 데이터 점이 위에 분포할수록 Y가 감소
- 데이터 점은 작은 ellipse로 표시(width: 12, height: 12)
- 꺾은선은 connector straight로 인접 데이터 점을 연결, endArrow: "none"
- 좌표축은 connector 직선, 끝에 화살표(endArrow: "arrow")
- 눈금선은 점선 connector(lineStyle: "dashed", endArrow: "none")
- 눈금 표시의 짧은 가로선 connector(endArrow: "none")
- 값 표기는 데이터 점 위에 배치
- 범주 라벨은 X축 아래에 데이터 점 가운데에 맞춰 배치

## 좌표와 크기 계산 가이드

화이트보드 좌표계는 **X축 오른쪽이 양수, Y축 아래가 양수**다. 차트의 "바닥 원점"이 가장 큰 Y좌표를 가지며, 데이터 점이 위에 분포할수록 Y좌표는 감소한다.

1. **차트 영역 결정**:
   - 차트 영역의 높이 `chartHeight`와 너비 `chartWidth` 설정
   - 왼쪽 아래 원점 `(originX, originY)` 설정
   - 예: originX=80, originY=480, chartWidth=900, chartHeight=400
2. **Y축 범위 자동 맞춤**:
   - 데이터의 최솟값 `dataMin`과 최댓값 `dataMax` 찾기
   - yMin이 꼭 0일 필요는 없음: 데이터가 80-120에 몰려 있으면 Y축을 0부터 시작할 때 꺾은선이 위쪽 좁은 영역에 몰림
   - 권장: yMin = 적절한 눈금으로 내림(예: dataMin=82 → yMin=80), yMax = 올림(예: dataMax=118 → yMax=120)
   - 데이터 변동이 아주 작으면(예: 98-102), 꺾은선이 너무 평평하지 않도록 범위를 적절히 넓힘
3. **데이터 점 좌표 계산**:
   - X좌표: 사용 가능한 너비 안에 균등 분포. `pointX = originX + (i / (pointCount - 1)) * chartWidth`
   - Y좌표: 비례로 높이에 매핑. `pointY = originY - ((value - yMin) / (yMax - yMin)) * chartHeight`
   - ellipse 배치: `ellipseX = pointX - 6, ellipseY = pointY - 6`(원 중심을 데이터 점에 맞춤)
4. **연결 로직**:
   - connector straight로 인접 데이터 점 연결
   - `from` = 점[i]의 (pointX, pointY), `to` = 점[i+1]의 (pointX, pointY)
   - startArrow: "none", endArrow: "none"
5. **Y축 눈금 계산**:
   - yMin부터 yMax까지를 4-5개 눈금으로 균등 분할
   - 각 눈금의 Y좌표: `gridY = originY - ((tickValue - yMin) / (yMax - yMin)) * chartHeight`

## 전체 JSON 예시

아래 예시: 데이터 점 4개, 데이터 [120, 200, 150, 180], yMin=100, yMax=220, originX=80, originY=480, chartWidth=900, chartHeight=400.

- 눈금: 100, 130, 160, 190, 220(30마다 한 칸)
- 점0 (120): pointX=80, pointY=480-((120-100)/120)*400=480-66.7=413
- 점1 (200): pointX=80+300=380, pointY=480-((200-100)/120)*400=480-333.3=147
- 점2 (150): pointX=80+600=680, pointY=480-((150-100)/120)*400=480-166.7=313
- 점3 (180): pointX=80+900=980, pointY=480-((180-100)/120)*400=480-266.7=213

```json
{
  "version": 2,
  "nodes": [
    { "type": "rect", "x": 0, "y": 0, "width": 1100, "height": 580 },

    { "type": "text", "x": 80, "y": 10, "width": 900, "height": "fit-content",
      "text": "분기별 매출액 추세", "fontSize": 24, "textAlign": "center" },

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
      "text": "100", "fontSize": 12, "textAlign": "right" },

    { "type": "connector", "connector": {
      "from": { "x": 70, "y": 380 }, "to": { "x": 80, "y": 380 },
      "lineShape": "straight", "lineWidth": 1,
      "startArrow": "none", "endArrow": "none"
    }},
    { "type": "text", "x": 20, "y": 370, "width": 50, "height": 20,
      "text": "130", "fontSize": 12, "textAlign": "right" },
    { "type": "connector", "connector": {
      "from": { "x": 80, "y": 380 }, "to": { "x": 980, "y": 380 },
      "lineShape": "straight", "lineWidth": 1, "lineStyle": "dashed",
      "startArrow": "none", "endArrow": "none"
    }},

    { "type": "connector", "connector": {
      "from": { "x": 70, "y": 280 }, "to": { "x": 80, "y": 280 },
      "lineShape": "straight", "lineWidth": 1,
      "startArrow": "none", "endArrow": "none"
    }},
    { "type": "text", "x": 20, "y": 270, "width": 50, "height": 20,
      "text": "160", "fontSize": 12, "textAlign": "right" },
    { "type": "connector", "connector": {
      "from": { "x": 80, "y": 280 }, "to": { "x": 980, "y": 280 },
      "lineShape": "straight", "lineWidth": 1, "lineStyle": "dashed",
      "startArrow": "none", "endArrow": "none"
    }},

    { "type": "connector", "connector": {
      "from": { "x": 70, "y": 180 }, "to": { "x": 80, "y": 180 },
      "lineShape": "straight", "lineWidth": 1,
      "startArrow": "none", "endArrow": "none"
    }},
    { "type": "text", "x": 20, "y": 170, "width": 50, "height": 20,
      "text": "190", "fontSize": 12, "textAlign": "right" },
    { "type": "connector", "connector": {
      "from": { "x": 80, "y": 180 }, "to": { "x": 980, "y": 180 },
      "lineShape": "straight", "lineWidth": 1, "lineStyle": "dashed",
      "startArrow": "none", "endArrow": "none"
    }},

    { "type": "connector", "connector": {
      "from": { "x": 70, "y": 80 }, "to": { "x": 80, "y": 80 },
      "lineShape": "straight", "lineWidth": 1,
      "startArrow": "none", "endArrow": "none"
    }},
    { "type": "text", "x": 20, "y": 70, "width": 50, "height": 20,
      "text": "220", "fontSize": 12, "textAlign": "right" },
    { "type": "connector", "connector": {
      "from": { "x": 80, "y": 80 }, "to": { "x": 980, "y": 80 },
      "lineShape": "straight", "lineWidth": 1, "lineStyle": "dashed",
      "startArrow": "none", "endArrow": "none"
    }},

    { "type": "connector", "connector": {
      "from": { "x": 80, "y": 413 }, "to": { "x": 380, "y": 147 },
      "lineShape": "straight", "lineWidth": 3,
      "startArrow": "none", "endArrow": "none"
    }},
    { "type": "connector", "connector": {
      "from": { "x": 380, "y": 147 }, "to": { "x": 680, "y": 313 },
      "lineShape": "straight", "lineWidth": 3,
      "startArrow": "none", "endArrow": "none"
    }},
    { "type": "connector", "connector": {
      "from": { "x": 680, "y": 313 }, "to": { "x": 980, "y": 213 },
      "lineShape": "straight", "lineWidth": 3,
      "startArrow": "none", "endArrow": "none"
    }},

    { "type": "ellipse", "id": "pt-0", "x": 74, "y": 407,
      "width": 12, "height": 12 },
    { "type": "text", "x": 55, "y": 383,
      "width": 50, "height": 20,
      "text": "120", "fontSize": 14, "textAlign": "center" },
    { "type": "text", "x": 50, "y": 490,
      "width": 60, "height": 30,
      "text": "Q1", "fontSize": 14, "textAlign": "center" },

    { "type": "ellipse", "id": "pt-1", "x": 374, "y": 141,
      "width": 12, "height": 12 },
    { "type": "text", "x": 355, "y": 117,
      "width": 50, "height": 20,
      "text": "200", "fontSize": 14, "textAlign": "center" },
    { "type": "text", "x": 350, "y": 490,
      "width": 60, "height": 30,
      "text": "Q2", "fontSize": 14, "textAlign": "center" },

    { "type": "ellipse", "id": "pt-2", "x": 674, "y": 307,
      "width": 12, "height": 12 },
    { "type": "text", "x": 655, "y": 283,
      "width": 50, "height": 20,
      "text": "150", "fontSize": 14, "textAlign": "center" },
    { "type": "text", "x": 650, "y": 490,
      "width": 60, "height": 30,
      "text": "Q3", "fontSize": 14, "textAlign": "center" },

    { "type": "ellipse", "id": "pt-3", "x": 974, "y": 207,
      "width": 12, "height": 12 },
    { "type": "text", "x": 955, "y": 183,
      "width": 50, "height": 20,
      "text": "180", "fontSize": 14, "textAlign": "center" },
    { "type": "text", "x": 950, "y": 490,
      "width": 60, "height": 30,
      "text": "Q4", "fontSize": 14, "textAlign": "center" }
  ]
}
```

좌표 유도 검증:
- 점0 (Q1, 120): pointX = 80 + (0/3)*900 = 80, pointY = 480 - ((120-100)/120)*400 = 413
- 점1 (Q2, 200): pointX = 80 + (1/3)*900 = 380, pointY = 480 - ((200-100)/120)*400 = 147
- 점2 (Q3, 150): pointX = 80 + (2/3)*900 = 680, pointY = 480 - ((150-100)/120)*400 = 313
- 점3 (Q4, 180): pointX = 80 + (3/3)*900 = 980, pointY = 480 - ((180-100)/120)*400 = 213
- ellipse 배치: ellipseX = pointX - 6, ellipseY = pointY - 6

## 함정

- Y축 범위가 부적절: 데이터가 80-120에 몰려 있는데 Y축을 0~120으로 두면 꺾은선이 위쪽 좁은 영역에 몰리므로, yMin을 데이터 최솟값 가까이 설정해야 함
- Y축 단위 표기가 없어 읽는 사람이 값의 의미를 이해할 수 없음
- 데이터 점이 너무 빽빽하면 표기가 서로 가림(10개를 넘으면 하나 걸러 표기 검토)
- 꺾은선 구간에 endArrow: "none" 설정을 잊으면 기본으로 화살표가 붙음
- 다중 계열에서 꺾은선 색이 비슷해 구분하기 어려움. 대비가 큰 다른 색 계열을 써야 함

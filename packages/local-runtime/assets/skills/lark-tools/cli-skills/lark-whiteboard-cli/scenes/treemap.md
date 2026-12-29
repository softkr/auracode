# 트리맵 (Treemap)

## Content 제약

- 분류 3-5개, 분류당 하위 항목 2-4개
- 전체 면적 비율은 미리 계산해야 함: 각 직사각형 면적 = 부모 직사각형 면적 * (해당 항목 값 / 동급 합계 값)
- 모든 잎 노드 라벨에는 값이 들어가야 함(예: "{{LABEL}} ({{VALUE}})")

## Layout 선택

- **스크립트로 좌표 생성**(권장): Treemap은 정확한 면적 비율 계산이 필요하므로, .js 스크립트로 직사각형을 재귀 분할하고 스크립트가 JSON 파일을 출력하면 `npx -y @larksuite/whiteboard-cli@^0.2.0`을 호출해 렌더링
- 좌표를 손으로 암산하는 방식은 부적합

## Layout 규칙

- 교차 분할법(Slice-and-Dice) 사용: 홀수 층은 width를 가로 분할, 짝수 층은 height를 세로 분할
- 부모 직사각형 안에는 제목용 상단 공간 30-40px를 확보해야 하며, 하위 직사각형은 y + 35부터 배치
- 하위 노드는 부모 직사각형 범위 안에 완전히 들어가야 함
- 가로 분할 시: 하위 width = 부모 width * (하위 값 / 부모 총값), 하위 x는 차례로 누적
- 세로 분할 시: 하위 height = (부모 height - 35) * (하위 값 / 부모 총값), 하위 y는 차례로 누적(부모 라벨용 35px 차감에 주의)

### 면적 비율 계산 규칙

1. **면적은 값에 엄격히 비례**: 모든 계층의 노드는 직사각형 면적 `width * height`가 값에 비례해야 함
2. **홀수 층은 가로 분할**(예: 첫 번째 층 분류):
   - 부모 직사각형의 `height`와 `y` 좌표를 모든 하위 노드에 전달(라벨 확보 공간 차감 후)
   - 하위 노드 값이 부모 노드에서 차지하는 비율로 부모 직사각형의 `width`를 분할: `하위width = 부모width * (하위 값 / 부모 총값)`
   - 하위 노드의 `x` 좌표는 오른쪽으로 차례로 누적
3. **짝수 층은 세로 분할**(예: 두 번째 층 하위 항목):
   - 부모 직사각형의 `width`와 `x` 좌표를 모든 하위 노드에 전달
   - 하위 노드 값이 부모 노드에서 차지하는 비율로 부모 직사각형의 `height`를 분할: `하위height = 부모height * (하위 값 / 부모 총값)`
   - 하위 노드의 `y` 좌표는 아래로 차례로 누적
4. **층층이 재귀**: 가로와 세로 분할 방향을 계속 번갈아 가며, 모든 잎 노드에 정확한 좌표와 너비·높이가 배정될 때까지 반복

### 부모 라벨 확보 공간

잎이 아닌 모든 노드의 직사각형은 상단에 분류 라벨용 30-40px를 반드시 확보한다. 하위 직사각형은 부모 직사각형의 `y + 35`부터 배치하며, 사용 가능한 높이는 `부모height - 35`다.

예: 부모 직사각형 `{ x: 40, y: 40, height: 700 }`이면:
- 부모 라벨은 `y: 46`에 배치(위 여백 6px)
- 하위 직사각형은 `y: 75`부터 배치(40 + 35)
- 하위 직사각형의 사용 가능 높이는 `700 - 35 = 665`

## 골격 예시

2층 treemap: 분류 3개(하드웨어 40, 소프트웨어 35, 서비스 25), 각각 하위 항목 2개.

루트 직사각형 1100x700, 첫 번째 층은 width를 가로 분할, 두 번째 층은 height를 세로 분할.

```json
{
  "version": 2,
  "nodes": [
    {
      "type": "rect",
      "id": "root",
      "x": 40, "y": 40,
      "width": 1100, "height": 700,
      "borderWidth": 2, "borderRadius": 6
    },
    {
      "type": "text",
      "x": 48, "y": 46,
      "width": 1084, "height": 24,
      "text": "{{ROOT_TITLE}}",
      "fontSize": 14
    },

    {
      "type": "rect",
      "id": "cat-A",
      "x": 40, "y": 75,
      "width": 440, "height": 665,
      "borderWidth": 2, "borderRadius": 6
    },
    {
      "type": "text",
      "x": 48, "y": 81,
      "width": 424, "height": 24,
      "text": "{{CAT_A}}",
      "fontSize": 14
    },
    {
      "type": "rect",
      "id": "cat-A-item-1",
      "x": 40, "y": 110,
      "width": 440, "height": 380,
      "borderRadius": 4
    },
    {
      "type": "text",
      "x": 48, "y": 116,
      "width": 424, "height": 24,
      "text": "{{ITEM_A1}} (24)",
      "fontSize": 14
    },
    {
      "type": "rect",
      "id": "cat-A-item-2",
      "x": 40, "y": 490,
      "width": 440, "height": 250,
      "borderRadius": 4
    },
    {
      "type": "text",
      "x": 48, "y": 496,
      "width": 424, "height": 24,
      "text": "{{ITEM_A2}} (16)",
      "fontSize": 14
    },

    {
      "type": "rect",
      "id": "cat-B",
      "x": 480, "y": 75,
      "width": 385, "height": 665,
      "borderWidth": 2, "borderRadius": 6
    },
    {
      "type": "text",
      "x": 488, "y": 81,
      "width": 369, "height": 24,
      "text": "{{CAT_B}}",
      "fontSize": 14
    },
    {
      "type": "rect",
      "id": "cat-B-item-1",
      "x": 480, "y": 110,
      "width": 385, "height": 380,
      "borderRadius": 4
    },
    {
      "type": "text",
      "x": 488, "y": 116,
      "width": 369, "height": 24,
      "text": "{{ITEM_B1}} (20)",
      "fontSize": 14
    },
    {
      "type": "rect",
      "id": "cat-B-item-2",
      "x": 480, "y": 490,
      "width": 385, "height": 285,
      "borderRadius": 4
    },
    {
      "type": "text",
      "x": 488, "y": 496,
      "width": 369, "height": 24,
      "text": "{{ITEM_B2}} (15)",
      "fontSize": 14
    },

    {
      "type": "rect",
      "id": "cat-C",
      "x": 865, "y": 75,
      "width": 275, "height": 665,
      "borderWidth": 2, "borderRadius": 6
    },
    {
      "type": "text",
      "x": 873, "y": 81,
      "width": 259, "height": 24,
      "text": "{{CAT_C}}",
      "fontSize": 14
    },
    {
      "type": "rect",
      "id": "cat-C-item-1",
      "x": 865, "y": 110,
      "width": 275, "height": 399,
      "borderRadius": 4
    },
    {
      "type": "text",
      "x": 873, "y": 116,
      "width": 259, "height": 24,
      "text": "{{ITEM_C1}} (15)",
      "fontSize": 14
    },
    {
      "type": "rect",
      "id": "cat-C-item-2",
      "x": 865, "y": 509,
      "width": 275, "height": 231,
      "borderRadius": 4
    },
    {
      "type": "text",
      "x": 873, "y": 515,
      "width": 259, "height": 24,
      "text": "{{ITEM_C2}} (10)",
      "fontSize": 14
    }
  ]
}
```

면적 비율 검증(첫 번째 층 width 가로 분할):
- 하드웨어 40/100 * 1100 = 440, 소프트웨어 35/100 * 1100 = 385, 서비스 25/100 * 1100 = 275
- 하위 직사각형은 y=75부터 시작, 사용 가능 높이 665

## 함정

- **부모 라벨이 하위 직사각형에 가려짐**(가장 심각): 하위 직사각형은 y + 35(부모 직사각형 상단 기준)부터 배치해 부모 분류 라벨 공간을 남겨야 함
- **분류 라벨이 안 보임**: 분류 라벨 text 노드는 하위 직사각형 rect 노드보다 먼저 추가해야 함(z-index가 뒤인 노드가 위층)
- **면적 비율이 틀림**: 반드시 스크립트로 비율을 미리 계산하고 암산하지 말 것
- **배색 구분 없음**: 최상위 분류마다 다른 배경색(팔레트에서 선택)을 써야 하며, 모든 하위 노드는 해당 색 계열을 상속

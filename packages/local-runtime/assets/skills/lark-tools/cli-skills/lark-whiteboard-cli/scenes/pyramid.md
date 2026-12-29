# 피라미드 다이어그램 (Pyramid)

## Content 제약

- 계층 3-6개, 아래에서 위로 너비 감소
- 층마다 짧은 라벨 하나(키워드나 짧은 구)
- 긴 문구는 피라미드 옆으로 빼고 도형 안에는 핵심 짧은 문구만 둔다

## Layout 선택

vertical frame + 층마다 너비 감소. gap 4px로 촘촘하게 유지.

## Layout 규칙

- 바깥 frame은 `layout: "vertical"` + `alignItems: "center"` 사용
- 모든 층의 너비는 스크립트로 계산해 **완벽하게 동일한 기울기(직선 가장자리)**를 보장해야 한다. 눈대중 너비를 손으로 쓰지 말 것!
- children 배열의 첫 번째 요소가 꼭대기 층(가장 좁음), 마지막이 바닥 층(가장 넓음).
- 꼭대기 층은 보통 `triangle`(`topWidth: 0`), 중간과 바닥 층은 `trapezoid`를 사용.
- gap은 보통 4px로 설정해 촘촘한 피라미드 느낌을 유지.

> **엄격한 기울기 알고리즘(반드시 스크립트에서 구현)**:
> 피라미드의 옆변이 완벽한 직선이 되려면 **너비 증가분이 높이 및 gap과 엄격히 연동되어야 한다**.
> 1. 전체 너비 확장 계수 `angleK` 설정(권장값 1.5~2.5, 높이가 1px 늘 때마다 총 너비가 늘어나는 픽셀 수).
> 2. 현재 층의 밑너비 공식: `width = topWidth + (height * angleK)`
> 3. 다음 층의 윗너비 공식(gap으로 인한 추가 확장을 고려해야 함): `nextTopWidth = width + (gap * angleK)`

## 스크립트 구성 템플릿

반드시 `node`로 스크립트를 실행해 JSON을 생성해야 한다.

```javascript
import fs from 'fs';

// 1. 기본 매개변수 설정
const GAP = 4;
const ANGLE_K = 2; // 기울기 계수: 높이가 1px 늘 때마다 너비 2px 증가
const LAYER_HEIGHT = 80;

const data = [
  { text: "꼭대기 핵심", fillColor: "#1F2329", textColor: "#FFFFFF" },
  { text: "중간층 B", fillColor: "#DFF5E5", textColor: "#1F2329" },
  { text: "중간층 A", fillColor: "#EAE2FE", textColor: "#1F2329" },
  { text: "가장 아래 기반", fillColor: "#F0F4FC", textColor: "#1F2329" }
];

let currentTopWidth = 0; // 꼭대기가 뾰족하면 초깃값 0
const children = data.map((layer, index) => {
  // 2. 공식으로 현재 층의 밑너비 계산
  const currentBottomWidth = currentTopWidth + (LAYER_HEIGHT * ANGLE_K);
  
  const node = {
    type: currentTopWidth === 0 ? "triangle" : "trapezoid",
    width: currentBottomWidth,
    topWidth: currentTopWidth,
    height: LAYER_HEIGHT,
    text: layer.text,
    textAlign: "center",
    fillColor: layer.fillColor,
    borderColor: layer.fillColor,
    borderWidth: 2,
    fontSize: 16,
    textColor: layer.textColor
  };

  // 3. 핵심: 다음 층의 윗너비 계산. gap의 확장분도 반드시 포함해야 함!
  currentTopWidth = currentBottomWidth + (GAP * ANGLE_K);
  
  return node;
});

const output = {
  version: 2,
  nodes: [
    {
      type: "frame",
      layout: "vertical",
      alignItems: "center",
      gap: GAP,
      padding: 40,
      children: children
    }
  ]
};

fs.writeFileSync('diagram.json', JSON.stringify(output, null, 2));
```

## 함정

- **임의로 늘어나는 너비를 손으로 쓰지 말 것**: 피라미드 옆변이 꺾은선이 되어 곧지 않게 된다. 반드시 위 `angleK` 공식으로 계산한다.
- **gap으로 인한 확장 계산 누락**: 다음 층의 `topWidth`가 위층의 `width`와 단순히 같으면, gap이 있을 때 이음새에 톱니 모양 꺾임이 생긴다. `gap * angleK`를 더해야 한다.
- **위에서 아래 배열 오류**: children 배열의 첫 번째가 꼭대기 층(가장 좁음), 마지막이 바닥 층(가장 넓음)이며 너비가 차례로 증가한다.
- **꼭대기 삼각형의 글자 넘침**: 꼭대기 삼각형 내부의 사용 가능 공간은 아주 작다. 짧은 문구는 `\n`으로 직접 줄 바꿈하고, 긴 문구는 피라미드 옆으로 뺀다(바깥을 horizontal frame으로 감싸 왼쪽에 피라미드, 오른쪽에 설명 글)
- **역피라미드 오용**: 사용자가 "역피라미드", "퍼널 차트" 또는 "위에서 아래로 줄어드는 구조"를 요청하면 이 파일을 쓰지 **말고** `scenes/funnel.md`로 전환한다

## 확장

- **보조 설명**: 옆에 글 설명을 붙여야 하면 가장 바깥을 `layout: "horizontal"` frame으로 감싸 피라미드를 왼쪽에, 설명 글(vertical로 배열한 text 노드)을 오른쪽에 둔다
- **배색**: 층마다 팔레트에서 다른 색을 골라 구분한다(예: 파랑→보라→초록→노랑 순)

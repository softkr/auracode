# 퍼널 차트 (Funnel)

## Content 제약

- 단계 3-6개
- 단계마다 라벨 + 값 한 줄(예: "{{STAGE_NAME}} ({{PERCENTAGE}})")
- 문구는 가급적 짧게. 긴 문구는 퍼널 옆으로 빼고 도형 안에는 핵심 짧은 문구만 둔다

## Layout 선택

절대 위치. `trapezoid` / `triangle` 노드를 넓은 것부터 좁은 순으로 배열하고, height는 `fit-content`를 사용.

## Layout 규칙

- 바깥 frame은 `layout: "vertical"` + `alignItems: "center"`로 가운데 정렬
- 모든 층의 너비는 스크립트로 계산해 **완벽하게 동일한 기울기(직선 가장자리)**를 보장해야 한다. 눈대중 너비를 손으로 쓰지 말 것!
- 층 간 gap 0-8px(빽빽하게 쌓아야 보기 좋음), 위에서 아래로 너비 감소. children 배열의 첫 번째 요소가 가장 위층(가장 넓음)임에 주의
- 모든 도형 노드에 `"vFlip": false`를 반드시 설정(엔진은 기본적으로 위로 뒤집는데 퍼널은 아래를 향해야 함)
- 주의: `vFlip: false`이고 역피라미드 구조이므로 `topWidth`가 실제로 제어하는 것은 퍼널 각 층의 **아래쪽 좁은 변**이다. 맨 아래층은 `triangle`(`topWidth: 0`)로 뾰족하게 좁히거나, `trapezoid`를 계속 써서 평평한 바닥을 유지할 수 있다.

> **엄격한 기울기 알고리즘(반드시 스크립트에서 구현)**:
> 퍼널의 옆변이 완벽한 직선이 되려면 **너비 감소가 높이 및 gap과 엄격히 연동되어야 한다**.
> 1. 전체 너비 수축 계수 `angleK` 설정(권장값 1.5~2.5, 높이가 1px 늘 때마다 총 너비가 줄어드는 픽셀 수).
> 2. 위에서 아래로 좁아지므로 공식은 뺄셈: `bottomWidth(즉 topWidth 속성) = currentWidth - (height * angleK)`
> 3. 다음 층의 윗너비 공식(gap으로 인한 추가 수축을 고려해야 함): `nextLayerWidth = bottomWidth - (gap * angleK)`

## 스크립트 구성 템플릿

반드시 `node`로 스크립트를 실행해 JSON을 생성해야 한다.

```javascript
import fs from 'fs';

// 1. 기본 매개변수 설정
const GAP = 4;
const ANGLE_K = 2; // 기울기 계수: 높이가 1px 내려갈 때마다 너비 2px 감소
const LAYER_HEIGHT = 80;

const data = [
  { text: "노출 (100%)", fillColor: "#F0F4FC", textColor: "#1F2329" },
  { text: "클릭 (50%)", fillColor: "#EAE2FE", textColor: "#1F2329" },
  { text: "장바구니 (20%)", fillColor: "#DFF5E5", textColor: "#1F2329" },
  { text: "구매 (5%)", fillColor: "#1F2329", textColor: "#FFFFFF" }
];

// 첫 번째 층의 초기 너비 계산(맨 아래층이 0 또는 평평한 바닥까지 줄도록 보장)
// 역산 공식: startWidth = 마지막 층 밑너비 + 모든 높이 소모분 + 모든 gap 소모분
const totalHeightLoss = data.length * LAYER_HEIGHT * ANGLE_K;
const totalGapLoss = (data.length - 1) * GAP * ANGLE_K;
// 맨 아래층을 뾰족하게 설정(밑너비 0)
let currentWidth = 0 + totalHeightLoss + totalGapLoss;

const children = data.map((layer, index) => {
  // 2. 공식으로 현재 층의 밑너비 계산(노드의 topWidth 속성에 해당)
  const currentBottomWidth = currentWidth - (LAYER_HEIGHT * ANGLE_K);
  
  const node = {
    type: currentBottomWidth <= 0 ? "triangle" : "trapezoid",
    width: currentWidth,
    // 주의: 퍼널에서 topWidth는 아래쪽 좁은 변을 뜻함! <=0이면 triangle 사용
    topWidth: Math.max(0, currentBottomWidth), 
    height: LAYER_HEIGHT,
    vFlip: false, // 반드시 false
    text: layer.text,
    textAlign: "center",
    fillColor: layer.fillColor,
    borderColor: layer.fillColor,
    borderWidth: 2,
    fontSize: 16,
    textColor: layer.textColor
  };

  // 3. 핵심: 다음 층의 윗너비 계산. gap의 안쪽 수축량을 반드시 빼야 함!
  currentWidth = currentBottomWidth - (GAP * ANGLE_K);
  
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

- **임의로 줄어드는 너비를 손으로 쓰지 말 것**: 퍼널 옆변이 꺾은선이 되어 곧지 않게 된다. 반드시 위 `angleK` 공식으로 계산한다.
- **gap으로 인한 수축 계산 누락**: 다음 층의 `width`가 위층의 `topWidth`와 단순히 같으면, gap이 있을 때 이음새에 톱니 모양 꺾임이 생긴다. `gap * angleK`를 빼야 한다.
- **vFlip 미설정**: `"vFlip": false`를 빠뜨리면 사다리꼴이 위로 뒤집혀 퍼널 모양이 잘못됨
- **맨 아래층의 글자 넘침**: 아래층일수록 좁아 공간이 작다. 짧은 문구는 `\n`으로 줄 바꿈하고, 긴 문구는 퍼널 옆으로 뺀다(바깥을 `layout: "horizontal"` frame으로 감싸 한쪽에 퍼널, 다른 쪽에 설명 글)

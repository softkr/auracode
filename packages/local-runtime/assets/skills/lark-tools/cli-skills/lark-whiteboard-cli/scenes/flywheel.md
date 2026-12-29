# 성장 플라이휠 다이어그램 (Flywheel)

> **반드시 스크립트로 JSON을 생성해야 합니다.** 플라이휠 다이어그램은 단계 라벨 위치의 극좌표 계산과 SVG 원환 분할이 필요하며, JSON을 직접 손으로 쓰면 동심 원환 구조를 올바르게 구현할 수 없습니다. 아래 스크립트 템플릿을 사용하세요.

## Content 제약

- 단계 4-6개, 단계마다 짧은 라벨(title + 선택적 subtitle/desc)
- 중앙에 플라이휠 주제 제목 배치

## Layout 선택

- **스크립트로 좌표 생성**(필수): .js 스크립트에서 극좌표로 단계 라벨 위치와 SVG 원환 분할을 계산하고, 스크립트가 JSON 파일을 출력하면 `npx -y @larksuite/whiteboard-cli@^0.2.0`을 호출해 렌더링

## Layout 규칙

- 동심원 가림 방식으로 원환 구성: 큰 원(바탕색) + 작은 원(흰색 마스크) + 중앙 글자
- nodes 배열 순서가 z-index를 결정: 큰 원 -> 작은 원 -> 중앙 글자 -> SVG 분할 -> 외곽 카드
- 단계 라벨은 원환 바깥에 균등 분포하며, 각 라벨에서 원 중심까지의 거리는 동일
- SVG polyline으로 원환을 잘라 구간 + 화살표 방향감을 형성
- 단계가 많으면 반지름을 동적으로 키우고, 화살표 꺾임각을 줄이고, 글자 컨테이너를 좁혀야 함

### 동심원 가림 방식 상세

큰 원(플라이휠의 바탕색)을 그린 뒤 정중앙에 작은 원(흰색 `#FFFFFF` 채움)을 그린다. 큰 원과 작은 원 모두 `borderWidth: 0`으로 설정해, 겹쳐 가려서 원환을 만든다.

nodes 배열의 레이어 순서(반드시 엄격히 준수):

1. **바닥 큰 원** (`type: 'ellipse'`, 색 채움, `borderWidth: 0`)
2. **마스크 작은 원** (`type: 'ellipse'`, 흰색 채움, `borderWidth: 0`)
3. **중앙 글자** — 반드시 두 원 뒤에 추가. 그렇지 않으면 흰색 작은 원에 가려짐
4. **SVG 분할 화살표** — 원환 위에 덮어 흰색 굵은 polyline으로 구간을 자름
5. **외곽 단계 카드** — 극좌표로 위치 계산

### SVG 화살표 선으로 구간 자르기

큰 원 영역을 가득 채우는 `svg` 노드를 삽입하고, 극좌표로 각 구간 경계의 좌표를 계산해 `<polyline>`으로 배경색과 같은 굵은 선(흰색, 너비 20px+)을 그린다. 선은 안쪽 원 가장자리에서 큰 원 가장자리까지 관통하며, 관통하면서 일정 각도로 꺾여(`da` 인자) 시각적으로 원환을 "끊고" 화살표 방향감을 만든다.

### 외곽 글자 둘러싸기 레이아웃

- 극좌표 `x = cx + R * cos(θ)`로 각 구간의 중심 각도를 계산
- 계산한 좌표점에 `frame` 컨테이너를 배치(`layout: 'vertical'`)
- 외곽 글자 컨테이너 내부의 `text` 노드는 `width: 'fill-container'`를 쓸 수 없으며, 고정 width를 지정하고 `height: 'fit-content'`와 함께 써야 함

### 동적 확대 최적화(단계 수 >= 8이면 필수)

단계가 많으면(8개, 12개 또는 16개 이상) 반드시 동적으로 조정한다:

- **캔버스와 원환 반지름 확대**: 노드가 많을수록 외곽 글자를 담을 더 긴 원주가 필요하다. `rOut`과 `rIn`을 적절히 키우고(예: 16단계면 `rOut`을 400+로 설정 가능), 경계를 넘지 않도록 `cx`/`cy`도 함께 키운다
- **화살표 분할 각도 축소**: 구간이 늘면 구간당 끼인각이 작아지므로, 기본 꺾임각을 유지하면 틈이 너무 커진다. `da`를 줄여야 한다(예: `da = 4`)
- **외곽 글자 컨테이너 좁히기**: `boxWidth`를 좁히고 글꼴 크기를 줄여 인접 텍스트 상자가 서로 덮지 않게 한다

## 골격 예시

이 장면은 반드시 .js 스크립트로 생성한다. Agent는 `stages` 배열과 `centerTitle`/`centerSubtitle`만 수정하면 되며, 나머지 좌표는 모두 자동 계산된다.

```javascript
const { writeFileSync } = require('fs');

// ══════════════════════════════════════════════════════════════
// 여기만 수정 -- 사용자가 요구한 단계 데이터와 중앙 제목 입력
// ══════════════════════════════════════════════════════════════

const centerTitle = '{{CENTER_TITLE}}';
const centerSubtitle = '{{CENTER_SUBTITLE}}'; // 선택, 필요 없으면 빈 문자열로 둠

const stages = [
  { title: '{{STAGE_1}}', subtitle: '{{SUB_1}}', desc: '{{DESC_1}}' },
  { title: '{{STAGE_2}}', subtitle: '{{SUB_2}}', desc: '{{DESC_2}}' },
  { title: '{{STAGE_3}}', subtitle: '{{SUB_3}}', desc: '{{DESC_3}}' },
  { title: '{{STAGE_4}}', subtitle: '{{SUB_4}}', desc: '{{DESC_4}}' },
];

// ══════════════════════════════════════════════════════════════
// 아래는 자동 계산 로직으로 수정할 필요 없음
// ══════════════════════════════════════════════════════════════

// --- 레이아웃 매개변수 ---
const numSegments = stages.length;
const cx = 600, cy = 450; // 캔버스 중심
const rOut = 240, rIn = 160; // 바깥·안쪽 원 반지름
const textDist = rOut + 40; // 원 중심에서 글자까지의 거리
const boxWidth = 220; // 외곽 글자 카드 너비
const boxHeight = 80; // 추정 높이(오프셋 계산용)
const da = 8; // 화살표 꺾임각

const nodes = [];

// --- 레이어 1: 바닥 큰 원(원환 바탕색) ---
nodes.push({
  type: 'ellipse',
  x: cx - rOut, y: cy - rOut,
  width: rOut * 2, height: rOut * 2,
  borderWidth: 0,
});

// --- 레이어 2: 마스크 작은 원(흰색) ---
nodes.push({
  type: 'ellipse',
  x: cx - rIn, y: cy - rIn,
  width: rIn * 2, height: rIn * 2,
  borderWidth: 0,
});

// --- 레이어 3: 중앙 글자(반드시 두 원 뒤) ---
nodes.push({
  type: 'text',
  x: cx - rIn, y: cy - (centerSubtitle ? 30 : 20),
  width: rIn * 2, height: 'fit-content',
  text: [{ content: centerTitle, bold: true, fontSize: 32 }],
  textAlign: 'center',
});
if (centerSubtitle) {
  nodes.push({
    type: 'text',
    x: cx - rIn, y: cy + 20,
    width: rIn * 2, height: 'fit-content',
    text: [{ content: centerSubtitle, fontSize: 18 }],
    textAlign: 'center',
  });
}

// --- 레이어 4: SVG 분할 화살표 ---
let svg = `<svg viewBox="0 0 ${rOut * 2} ${rOut * 2}" xmlns="http://www.w3.org/2000/svg">`;
for (let i = 0; i < numSegments; i++) {
  const a = -90 + i * (360 / numSegments);
  const rad = (a * Math.PI) / 180;
  const radMid = ((a + da) * Math.PI) / 180;
  const R1 = rIn - 5, R2 = rOut + 5, Rm = (rIn + rOut) / 2;
  const x1 = rOut + R1 * Math.cos(rad), y1 = rOut + R1 * Math.sin(rad);
  const x2 = rOut + Rm * Math.cos(radMid), y2 = rOut + Rm * Math.sin(radMid);
  const x3 = rOut + R2 * Math.cos(rad), y3 = rOut + R2 * Math.sin(rad);
  svg += `<polyline points="${x1},${y1} ${x2},${y2} ${x3},${y3}" stroke="#FFFFFF" stroke-width="20" fill="none" stroke-linejoin="round" stroke-linecap="round" />`;
}
svg += `</svg>`;
nodes.push({
  type: 'svg',
  x: cx - rOut, y: cy - rOut,
  width: rOut * 2, height: rOut * 2,
  svg: { code: svg },
});

// --- 레이어 5: 외곽 단계 카드(극좌표로 위치 계산) ---
for (let i = 0; i < numSegments; i++) {
  const stage = stages[i];
  const a = -90 + (360 / numSegments) / 2 + i * (360 / numSegments);
  const rad = (a * Math.PI) / 180;
  const tx = cx + textDist * Math.cos(rad);
  const ty = cy + textDist * Math.sin(rad);

  // 동적 오프셋: 각도에 따라 텍스트 상자를 바깥으로 밀어냄
  let offsetX = 0, offsetY = 0;
  if (Math.cos(rad) > 0.1) offsetX = 0;
  else if (Math.cos(rad) < -0.1) offsetX = -boxWidth;
  else offsetX = -boxWidth / 2;
  if (Math.sin(rad) > 0.1) offsetY = 0;
  else if (Math.sin(rad) < -0.1) offsetY = -boxHeight;
  else offsetY = -boxHeight / 2;

  const textW = boxWidth - 24; // 카드 padding 12 * 2
  nodes.push({
    type: 'frame',
    x: tx + offsetX, y: ty + offsetY,
    width: boxWidth, height: 'fit-content',
    layout: 'vertical', gap: 8, padding: 12,
    alignItems: 'start',
    borderWidth: 2, borderRadius: 8,
    children: [
      { type: 'text', width: textW, height: 'fit-content',
        text: [{ content: stage.title, bold: true, fontSize: 18 }], textAlign: 'left' },
      { type: 'text', width: textW, height: 'fit-content',
        text: [{ content: stage.subtitle, fontSize: 14 }], textAlign: 'left' },
      { type: 'text', width: textW, height: 'fit-content',
        text: [{ content: stage.desc, fontSize: 12 }], textAlign: 'left' },
    ],
  });
}

// --- 차트 제목 ---
nodes.push({
  type: 'text',
  x: cx - rOut - 100, y: 30,
  width: (rOut + 100) * 2, height: 'fit-content',
  text: [{ content: centerTitle, bold: true, fontSize: 24 }],
  textAlign: 'center',
});

writeFileSync('diagram.json', JSON.stringify({ version: 2, nodes }, null, 2));
```

## 함정

- **중앙 글자가 SVG에 가려짐**: 중앙 글자 노드는 큰 원과 작은 원 뒤, SVG 앞에 추가해 z-index를 올바르게 해야 함
- **방향 표시 화살표 없음**: SVG polyline 분할선은 각도 꺾임(da 인자)이 있어야 시계/반시계 방향의 화살표 느낌이 남
- **라벨 위치 비대칭**: 외곽 카드는 극좌표 공식 `x = cx + R * cos(θ)`로 균등 분포해야 하며, 손으로 배치하면 안 됨
- **외곽 글자 컨테이너 교착**: `layout: 'vertical'` frame 내부의 text 노드는 `width: 'fill-container'`를 쓸 수 없고 고정 width를 지정해야 함

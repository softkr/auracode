# 피시본 다이어그램(특성 요인도)

> **반드시 스크립트로 JSON을 생성해야 합니다.** 피시본 다이어그램의 가지 각도와 원인 잔뼈 좌표는 삼각 함수 계산이 필요하며, JSON을 직접 손으로 쓰면 노드가 겹치거나 연결선이 도형을 관통하기 쉽습니다. 아래 스크립트 템플릿을 사용하세요.

## Content 제약

- 분류 4-6개
- 분류당 원인 ≤ 4
- 전체 원인 ≤ 20(넘으면 반드시 분류를 합침)

## Layout 선택

- **스크립트로 좌표 생성**(필수): .js 스크립트에서 삼각 함수로 피시본 좌표를 계산하고, 스크립트가 JSON 파일을 출력하면 `npx -y @larksuite/whiteboard-cli@^0.2.0`을 호출해 렌더링

## Layout 규칙

- 주 뼈대는 수평 중앙에 두고 왼쪽에서 오른쪽으로 뻗음
- 분류 노드는 spineX 순으로 왼쪽에서 오른쪽으로 배열, 홀수(1, 3, 5번째...)는 위, 짝수(2, 4번째...)는 아래
- 분류별 원인은 사선(가지 뼈)을 따라 같은 간격으로 배열
- 물고기 머리(중심 문제)는 오른쪽에 ellipse로
- 주 뼈대 연결선은 물고기 머리를 향해 화살표를 두고, 가지 뼈와 원인 잔뼈 연결선은 endArrow: "none"
- 원인 잔뼈는 원인 상자 오른쪽까지 수평으로 뻗으며, Y좌표를 정확히 맞춤

## 골격 예시

**위아래 교차**: 분류 라벨은 spineX 순으로 왼쪽에서 오른쪽으로 배열하고, 홀수(1, 3, 5번째...)는 위, 짝수(2, 4번째...)는 아래.

**시각적 동일 색 계열**: 같은 가지의 분류 라벨, 연결선, 그 아래 모든 원인 노드는 반드시 같은 색 계열(예: 같은 배경색과 테두리색 조합)을 써서 그림 스타일의 통일과 논리의 연속성을 유지한다. 색 배열을 미리 정의해 가지마다 순환 사용하면 된다.

### 좌표 계산 스크립트 템플릿(반드시 이 알고리즘을 엄격히 따라 생성)

아래 Node.js 스크립트 템플릿은 완전한 동적 레이아웃 알고리즘을 담고 있어, 분류와 원인이 몇 개든 자동으로 맞춰 겹침 없는 피시본 다이어그램을 생성한다:

```javascript
const fs = require('fs');

const nodes = [];

// 1. 데이터 정의 (사용자 요구에 따라 채움)
const categories = [
  { id: "c0", text: "프런트엔드 코드", reasons: ["압축되지 않은 리소스", "중복 요청", "큰 이미지 지연 로딩 없음"] },
  { id: "c1", text: "백엔드 서비스", reasons: ["데이터베이스 느린 쿼리", "캐시 무효화", "동시 요청 과다"] },
  { id: "c2", text: "네트워크 환경", reasons: ["CDN 설정 오류", "DNS 해석 지연", "대역폭 제한", "네트워크 지터"] }
];

// 2. 동적 레이아웃 계산
const catWidth = 120;
const catHeight = 40;
const reasonWidth = 140; // 긴 글에 맞게 원인 상자 너비 조정
const reasonHeight = 32;
const lineLength = 20; // 원인 잔뼈 연결선의 수평 연장 길이
const paddingX = 40; // 같은 쪽 노드 사이의 수평 안전 간격

// 미리 준비한 가지 색 계열 배열(가지 뼈 분류와 구체 원인은 같은 색 계열 유지)
const branchColors = [
  { fill: "#E8F3FF", stroke: "#1664FF" }, // 파란색 계열
  { fill: "#E6FFED", stroke: "#00B42A" }, // 초록색 계열
  { fill: "#FFF7E8", stroke: "#FF7D00" }, // 주황색 계열
  { fill: "#FFECE8", stroke: "#F5319D" }, // 분홍색 계열
  { fill: "#F2E8FF", stroke: "#722ED1" }, // 보라색 계열
  { fill: "#E8FFFF", stroke: "#14C9C9" }  // 청록색 계열
];

let maxSpineY_up = 0;
let maxSpineY_down = 0;

// 1단계: 각 category의 내부 크기와 상대 경계 상자 계산
categories.forEach((cat, index) => {
  const isTop = index % 2 === 0;
  const numReasons = cat.reasons.length;

  // 원인 잔뼈가 세로로 겹치지 않도록 가지 높이를 동적으로 계산
  // 원인마다 reasonHeight + 상하 간격(약 16) 필요
  const requiredY = (numReasons + 1) * (reasonHeight + 16);
  const branchDY = Math.max(160, requiredY);
  const branchDX = -branchDY * 0.7; // 일정한 기울기를 유지하며 왼쪽으로 연장

  cat.isTop = isTop;
  cat.branchDX = branchDX;
  cat.branchDY = branchDY;

  // 배경 높이와 주 뼈대 Y좌표 계산에 쓸 최대 가지 높이 기록
  if (isTop) maxSpineY_up = Math.max(maxSpineY_up, branchDY + catHeight + 40);
  else maxSpineY_down = Math.max(maxSpineY_down, branchDY + catHeight + 40);

  // 해당 분류의 상대 경계 상자 극값 계산(spineX 앵커 기준)
  // 가장 왼쪽은 분류 상자나 원인 상자가 결정할 수 있음
  cat.minX = Math.min(branchDX - catWidth / 2, branchDX - lineLength - reasonWidth);
  // 가장 오른쪽은 주 뼈대 부착점 0 또는 분류 상자의 오른쪽
  cat.maxX = Math.max(0, branchDX + catWidth / 2);
});

// 2단계: 주 뼈대 위 각 category의 절대 X좌표(spineX) 계산
let currentSpineX = 100; // 초기 오프셋
for (let i = 0; i < categories.length; i++) {
  const cat = categories[i];
  let startX = currentSpineX;

  // 수평 겹침을 막기 위해 같은 쪽의 이전 category와 거리를 유지해야 함
  if (i >= 2) {
    const prevSameSideCat = categories[i - 2];
    const requiredX = prevSameSideCat.spineX + prevSameSideCat.maxX - cat.minX + paddingX;
    startX = Math.max(startX, requiredX);
  }

  // 왼쪽의 가장 긴 가지가 캔버스 왼쪽 경계를 넘지 않도록 함
  if (startX + cat.minX < 50) {
    startX = 50 - cat.minX;
  }

  cat.spineX = startX;
  // 매번 조금씩 앞으로 밀어 반대쪽 노드도 약간 어긋나게 함
  currentSpineX = startX + 80;
}

// 3단계: 전체 캔버스 크기 계산
const lastCat = categories[categories.length - 1];
const spineY = maxSpineY_up + 50; // 주 뼈대 Y좌표를 동적으로 도출
const totalWidth = lastCat.spineX + 350; // 오른쪽에 물고기 머리 공간 확보
const totalHeight = spineY + maxSpineY_down + 50;

// 4. 노드 데이터 생성
// 배경
nodes.push({ type: "rect", x: 0, y: 0, width: totalWidth, height: totalHeight, fillColor: "#FFFFFF", borderWidth: 0 });

// 물고기 머리
const headWidth = 180;
const headHeight = 80;
const headX = totalWidth - headWidth - 40;
const headY = spineY - headHeight / 2;
nodes.push({ type: "ellipse", id: "head", x: headX, y: headY, width: headWidth, height: headHeight, text: "핵심 문제" });

// 주 뼈대 연결선
const firstSpineX = categories[0].spineX + categories[0].minX;
nodes.push({
  type: "connector",
  connector: { from: { x: firstSpineX, y: spineY }, to: "head", toAnchor: "left", lineShape: "straight", endArrow: "arrow" }
});

// 순회하며 분류와 원인 잔뼈 생성
categories.forEach((cat, index) => {
  const isTop = cat.isTop;
  const branchDY = cat.branchDY;
  const branchDX = cat.branchDX;
  const color = branchColors[index % branchColors.length];

  // 분류 라벨
  const catX = cat.spineX + branchDX - catWidth / 2;
  const catY = spineY + (isTop ? -branchDY - catHeight : branchDY);

  nodes.push({
    type: "rect", id: cat.id, x: catX, y: catY, width: catWidth, height: catHeight, text: cat.text,
    fillColor: color.fill, strokeColor: color.stroke
  });
  // 가지 뼈 연결선
  nodes.push({
    type: "connector",
    connector: { from: { x: cat.spineX, y: spineY }, to: cat.id, toAnchor: isTop ? "bottom" : "top", lineShape: "straight", endArrow: "none", lineColor: color.stroke }
  });

  // 원인 잔뼈
  cat.reasons.forEach((reason, rIndex) => {
    // 선형 보간으로 가지 뼈 위에 균등 분포
    const t = (rIndex + 1) / (cat.reasons.length + 1);
    const attachX = cat.spineX + branchDX * t;
    const attachY = spineY + (isTop ? -branchDY : branchDY) * t;

    // 핵심 정렬: 원인 상자가 연결선 왼쪽에 완전히 놓이고 Y좌표 중심이 정확히 맞도록 함
    const boxX = attachX - lineLength - reasonWidth;
    const boxY = attachY - reasonHeight / 2;

    const rId = `${cat.id}-r${rIndex}`;
    nodes.push({
      type: "rect", id: rId, x: boxX, y: boxY, width: reasonWidth, height: reasonHeight, text: reason,
      fillColor: color.fill, strokeColor: color.stroke
    });
    // 원인 잔뼈 연결선
    nodes.push({
      type: "connector",
      connector: { from: { x: attachX, y: attachY }, to: rId, toAnchor: "right", lineShape: "straight", endArrow: "none", lineColor: color.stroke }
    });
  });
});

fs.writeFileSync('diagram.json', JSON.stringify({ version: 2, nodes }, null, 2));
```

## 연결선 형식과 주의점

모든 connector는 `{ "type": "connector", "connector": { ... } }` 형식을 사용한다.
**주의: 주 뼈대를 제외한 다른 모든 연결선(가지 뼈, 원인 잔뼈)은 반드시 `"endArrow": "none"`을 설정해야 합니다. 그렇지 않으면 기본으로 화살표가 붙어 방향이 혼란스러워집니다.**

가지 뼈: 주 뼈대 위의 절대 좌표 점 → 분류 라벨 노드:

```json
{
  "version": 2,
  "nodes": [
    { "type": "rect", "x": 0, "y": 0, "width": "__totalWidth__", "height": "__totalHeight__" },

    { "type": "ellipse", "id": "head", "x": "__headX__", "y": "__headY__",
      "width": 180, "height": 80, "text": "[중심 문제]" },

    { "type": "connector", "connector": {
      "from": { "x": "__spineStartX__", "y": "__spineY__" },
      "to": "head", "toAnchor": "left",
      "lineShape": "straight", "endArrow": "arrow"
    }},

    { "type": "rect", "id": "c0", "x": "__catX__", "y": "__catY__",
      "width": 120, "height": 40, "text": "[분류A]" },
    { "type": "connector", "connector": {
      "from": { "x": "__spineX0__", "y": "__spineY__" },
      "to": "c0", "toAnchor": "bottom",
      "lineShape": "straight", "endArrow": "none"
    }},

    { "type": "rect", "id": "c0-r0", "x": "__reasonX__", "y": "__reasonY__",
      "width": 140, "height": 32, "text": "[원인1]" },
    { "type": "connector", "connector": {
      "from": { "x": "__attachX__", "y": "__attachY__" },
      "to": "c0-r0", "toAnchor": "right",
      "lineShape": "straight", "endArrow": "none"
    }}
  ]
}
```

위 골격은 분류 하나(위쪽) + 원인 하나의 패턴을 보여 준다. 전체 피시본 다이어그램은 이 패턴을 위아래 번갈아 반복한다. 분류마다 원인이 여러 개일 수 있으며, 가지 뼈 위에 균등 보간해 배치한다.

## 함정

- **코드 생성**: 겹침 방지 동적 알고리즘이 있는 스크립트로 좌표를 계산해 JSON을 출력해야 한다.
- **가지 뼈 겹침 방지**: 같은 쪽의 인접한 가지 뼈와 원인 상자는 어떤 교차도 없어야 한다.
- **높이 자동 맞춤**: 원인이 많으면 모든 잔뼈를 담도록 가지 뼈가 자동으로 길어진다.
- **원인 잔뼈 수평**: 원인 상자 오른쪽의 부착점은 연결선 시작점과 Y좌표가 같아야 한다.
- **화살표 없음**: 모든 분류의 가지 연결선과 잔뼈 연결선은 화살표를 꺼야 한다.
- **동일 색 계열**: 같은 가지 뼈, 분류 라벨 노드, 원인 잔뼈 노드와 연결선은 같은 색 계열을 써서 시각적 연속성을 유지해야 한다.

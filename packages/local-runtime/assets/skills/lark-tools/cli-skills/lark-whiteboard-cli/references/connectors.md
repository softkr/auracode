# 연결선 시스템

## 연결선 전략

| 연결선 수 | 전략 |
|--------|------|
| ≤8 | 하나씩 그림 |
| 9-15 | 대표 연결선(계층마다 노드 1-2개를 골라 다음 계층에 연결)|
| >15 | 계층 대 계층 연결, 또는 단순화된 그룹으로 후퇴 |

노드 하나에 연결선이 3개 이상이면: 들어오는 선은 top, 나가는 선은 bottom, 같은 쪽의 여러 선은 서로 다른 방향으로 분산.

---

## connector는 반드시 루트 nodes 배열에 둘 것

```typescript
// 오류: connector를 frame children 안에 둠
{ type: 'frame', children: [
  { type: 'connector', ... }  // Schema 오류가 나거나 연결되지 않음!
]}

// 올바름: connector를 루트 nodes 배열에 둠
const doc: WBDocument = {
  version: 2,
  nodes: [
    { type: 'frame', id: 'box', ... },
    { type: 'connector', ... },  // 반드시 최상위 frame과 같은 레벨
  ],
};
```

---

## 화살표 기본값

- `endArrow`를 생략하면 기본값은 `'arrow'`(즉, 연결선 끝에 기본으로 화살표가 있음).
- `startArrow`를 생략하면 기본값은 `'none'`(즉, 연결선 시작 쪽에는 기본으로 화살표가 없음).

---

## 연결선 요령

```typescript
// 자동 우회(권장): 노드 id만 지정하고(엔진이 최적의 출선 방향을 자동 추론) polyline 또는 rightAngle 형태를 사용
// waypoints를 넘기지 않으면 엔진이 장애물을 자동으로 피해 꺾은선을 생성한다.
{ type: 'connector', connector: {
  from: 'a', to: 'b', // fromAnchor와 toAnchor도 생략해 엔진이 최단 경로를 찾게 할 수 있음
  lineShape: 'polyline', lineColor: '#000000', lineWidth: 2, endArrow: 'arrow' }}

// 정확한 좌표(주석 화살표용)
{ type: 'connector', connector: {
  from: { x: 150, y: 200 }, to: 'b', toAnchor: 'left',
  lineShape: 'curve', lineColor: '#BBBFC4', lineWidth: 2,
  lineStyle: 'dashed', endArrow: 'triangle' }}

// 경로점 waypoints 수동 제어(고정 경로를 강제해야 하거나 자동 라우팅이 기대와 다를 때만 사용)
// 주의: waypoints를 주면 엔진은 그 점을 엄격히 따르며 자동 장애물 회피를 하지 않는다.
{ type: 'connector', connector: {
  from: { x: 300, y: 140 }, to: { x: 300, y: 340 },
  waypoints: [{ x: 350, y: 140 }, { x: 350, y: 340 }],
  lineShape: 'polyline', lineColor: '#000000', lineWidth: 2, endArrow: 'arrow' }}

// 좌표축/수직선 그리기(반드시 straight 사용. 눈금 글자가 자동 회피를 일으켜 선이 휘는 것을 방지)
{ type: 'connector', connector: {
  from: { x: 100, y: 400 }, to: { x: 600, y: 400 },
  lineShape: 'straight', lineColor: '#000000', lineWidth: 2, endArrow: 'arrow' }}
```

> [!IMPORTANT]
> **1. 형태 선택 요건(핵심)**, `lineShape` 유형을 명확히 해야 합니다:
> - **`'polyline'`(둥근 꺾은선)**: **기본 우선 선택**. 순서도, 아키텍처 다이어그램 등 대부분의 장면에 적합. 엔진의 **자동 우회 및 장애물 회피** 기능을 지원(`from`과 `to`만 지정하면 됨).
> - **`'rightAngle'`(직각 꺾은선)**: "버스/직각 규약"이 명시적으로 필요하거나 트리 계층을 엄격히 정렬해야 하는 장면에 적합. 마찬가지로 **자동 우회 및 회피**를 지원.
> - **`'straight'`(직선)**: 자동 회피의 영향을 받지 않으며, **좌표축, 수직선, 기하 도형 테두리, 직접 가리키는 관계**처럼 선이 완전히 곧아야 하고 우회나 휨이 허용되지 않는 장면에 적합.
> - **`'curve'`(곡선)**: 우아한 계층 간 연결(S자 곡선), 자유롭게 뻗는 마인드맵 가지, 주석 화살표에 적합.
> - **주의**: 지금 그리는 차트 유형과 맥락에 따라 가장 알맞은 `lineShape`를 선택해야 합니다. 무작정 모두 `polyline`을 쓰지 말고, 예를 들어 좌표계를 그릴 때는 반드시 `straight`로 바꾸세요.
> **2. 간격 요건**: connector로 연결한 카드 사이의 gap은 ≥ 40이어야 합니다. 그렇지 않으면 화살표가 틈에 끼어 잘 보이지 않습니다.
> **3. 최상위 제약**: `connector`는 반드시 `WBDocument.nodes`에 직접 두어야 하며, `children` 안에 중첩하는 것은 **엄금**입니다. 데이터 끝에 연결선을 모아 선언하는 것을 권장합니다.
>
> [!TIP]
> **자동 우회 vs 수동 제어**
> - **자동 우회를 우선 활용**: `'polyline'`과 `'rightAngle'`은 엔진이 경로를 자동 계획하고 장애물을 피합니다(`fromAnchor`와 `toAnchor`도 생략 가능하며, 엔진이 최적의 출선 방향을 추론). 가장 권장하는 방식입니다.
> - **waypoints를 직접 계산할 때**: **꼭 필요할 때만**(예: 자동 라우팅이 기대와 다르거나, 특정 요소를 피해 특정 모양으로 지나가야 할 때) `waypoints`로 좌표열을 직접 지정합니다.
>
> **연결선 라벨**
> - **연결선 설명 글**: 설명이 필요하면 `label`로 표기합니다.

---

## 앵커 방향 규칙

앵커(top/right/bottom/left)는 연결선이 노드의 어느 변에서 출발하는지를 나타내며, 방향의 의미는 CSS border의 네 변과 같다.

**주의: 지금은 자동 우회 기능이 앵커를 생략해도 엔진이 추론해 주므로, 아래 규칙은 주로 출선 방향을 강제하고 싶거나 직선/곡선을 쓰는 경우에 적용된다.**

앵커는 두 노드의 상대 위치에 따라 고른다: 대상이 아래면 `fromAnchor: 'bottom'` + `toAnchor: 'top'`, 대상이 오른쪽이면 `fromAnchor: 'right'` + `toAnchor: 'left'`. 앵커를 직접 지정했다면 노드의 실제 상대 위치와 맞아야 하며, 그렇지 않으면 연결선이 반대 방향으로 돌아갈 수 있다.

**자주 쓰는 앵커 바인딩 패턴**:
- **같은 계층의 가로 진행**(대상이 정오른쪽): `fromAnchor: "right"` -> `toAnchor: "left"`
- **수직 하강 진행**(대상이 정아래): `fromAnchor: "bottom"` -> `toAnchor: "top"`
- **계층을 건너는 사선 진행**(대상이 왼쪽 아래 또는 오른쪽 아래): 우선 선택은 **`fromAnchor: "bottom"` -> `toAnchor: "top"`**. 선분 자체에 중력 경향이 있어 아래에서 나와 다음 계층 위로 휘어 들어가면 파이프라인의 S자 곡선과 완벽히 맞아 가장 우아하고 매끄러운 계층 간 곡선이 그려진다. 좌우 앵커로 서로 건너 잇는 것은 **피한다**.
- **역류 회수**(아래에서 퍼져 위의 원점을 다시 가리킴): 우선 선택은 **`fromAnchor: "top"` -> `toAnchor: "bottom"`**에 `lineStyle: "dashed"`를 함께 사용.

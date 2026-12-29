# 레이아웃 시스템

## 레이아웃 결정

> 키워드로 레이아웃을 추측하지 마세요. 먼저 정보 구조를 분석한 뒤 레이아웃 전략을 정하세요.
> 이 파일은 공통 레이아웃 원칙과 골격 템플릿을 설명합니다. 필드 의미는 `references/schema.md`, 전체 장면 패턴은 각 `scenes/*.md`를 보세요.

총원칙: **주 레이아웃을 먼저 정하고 하위 레이아웃을 정한다.**

**빠른 판단**:
- **Flex**: 계층별로 나누고 영역별로 배열
- **Dagre**: 관계망이 촘촘하고 흐름 체인이 주도
- **절대 위치**: 공간 위치가 정보를 담음(지리적 방위, 토폴로지 좌표, 물리 패널 등), 스크립트로 좌표 계산
- **기본 선택**: 확신이 없으면 **Flex** 우선


**Dagre 판형 통일 원칙**:
1. Dagre는 **토폴로지 관계**를 해결하는 것이지, 캔버스를 자동으로 채워 주는 것이 아니다.
2. Dagre를 하위 컨테이너로 중첩하면 기본적으로 불투명 노드(Opaque Node)가 되며, 먼저 내부 토폴로지로 자신의 경계 상자를 계산한 뒤 원자 노드로서 부모 레이아웃에 참여한다. 연결선이 경계를 관통해야 하면 `layout: "dagre"` + `layoutOptions: { isCluster: true }`를 선언해야 한다.
3. 혼합 레이아웃에서 Flex는 영역 분할과 계층에, Dagre는 국소적인 복잡한 관계에 더 적합하다. 다만 Dagre가 주 레이아웃이라면 그림 전체의 주 토폴로지를 그대로 맡겨도 된다.
4. Dagre를 고르기 전에 세 가지를 먼저 본다: **가장 긴 체인의 방향, 분기의 대칭 여부, 긴 회귀 간선/재시도 루프의 유무**. 어느 하나라도 균형이 깨지면 그것이 경계 상자를 비뚤게 부풀린다.
5. 긴 회귀 간선, 실패 재시도, 계층 간 복귀 같은 관계는 우선 국소 범위로 모으고, 필요하면 국소 흐름 영역이나 우회 설명으로 분리해, 간선 하나가 Dagre 전체 너비를 터뜨리지 않게 한다.
6. Dagre 결과물이 부모 컨테이너에서 눈에 띄게 한쪽에 여백이 생기거나, 가로세로가 불균형하거나, 내용이 아주 작은 부분만 차지하면, 그대로 전달하지 말고 반드시 `rankdir`을 조정하거나 토폴로지를 재구성하거나 부모 계층에 대칭 정보 영역을 보충해야 한다.

**코드를 읽고 아키텍처 다이어그램 그리기**: 디렉터리 구조 스캔(계층별 분할 → Flex; 기능 모듈별 분할 → 의존 방향 확인) → import를 grep(단방향→Flex; 그물형→ Dagre 또는 Flex + Dagre) → 확신이 없으면 → 기본 Flex.

> **flex 컨테이너 안의 `x/y`는 완전히 무시됩니다!**

❌ 치명적 오류:
```json
{ "type": "frame", "layout": "vertical", "children": [
  { "type": "rect", "x": 100, "y": 0, "text": "서울" },
  { "type": "rect", "x": 540, "y": 0, "text": "부산" }
]}
```
✅ 올바름: `layout: "none"`을 쓰거나 최상위 nodes에 두고 x/y 사용.

> **`layout: "none"`(절대 위치) 컨테이너는 반드시 명확한 고정 너비와 높이가 있어야 합니다!**

❌ 치명적 오류:
```json
{ "type": "frame", "layout": "none", "width": "fit-content", "height": "fit-content", "children": [
  { "type": "rect", "x": 0, "y": 0, "text": "영역A" },
  { "type": "rect", "x": 500, "y": 0, "text": "영역B" }
]}
```
✅ 올바름: 절대 위치 컨테이너에는 반드시 명확한 고정 너비와 높이를 준다:
```json
{ "type": "frame", "layout": "none", "width": 1064, "height": 680, "children": [
  { "type": "rect", "x": 0, "y": 0, "text": "영역A" },
  { "type": "rect", "x": 554, "y": 0, "text": "영역B" }
]}
```

**구성 방식**:

| 레이아웃 유형               | 방법                                                                          |
| ---------------------- | ----------------------------------------------------------------------------- |
| 순수 Flex / Dagre        | JSON 직접 작성                                                                   |
| 혼합 레이아웃 (Flex가 Dagre를 감쌈) | JSON 직접 작성(바깥에서 영역을 먼저 나누고 국소 복잡 관계는 Dagre에 맡김; 중첩되면 기본적으로 불투명 노드) |
| 기하 좌표에 크게 의존하는 그림   | 스크립트로 JSON 생성(node xxx.js)                                                |
| 정밀한 회피가 필요한 특수 선   | 스크립트 + `--layout` 2단계                                                      |

---

## 그리드 방법론

핵심 개념: **먼저 그리드를 그리고, 그다음 내용을 채운다**.

먼저 세 가지 질문에 답한다:
1. **정보를 몇 행 몇 열로 나누는가?** 그룹마다 한 행 또는 한 열
2. **칸 크기는?** 균등 폭인가, 주종이 있는가?
3. **행과 열의 간격은?** 영역 사이 24-32px, 같은 영역 안 12-16px

---

## 레이아웃 패턴 선택

| 패턴 | 적용 장면                     | DSL 매핑                                                 |
| ---- | ---------------------------- | -------------------------------------------------------- |
| grid | 아키텍처 다이어그램, 비교표, 카드 월, 칸반 | vertical frame에 horizontal frame 중첩                     |
| flow | 복잡한 순서도, 마이크로서비스 상호작용       | `layout: "dagre"`, 엔진이 그물형 연결선 배치를 자동 계산            |
| tree | 조직 구조, 모듈 의존성           | `layout: "dagre"`에 `rankdir: "TB"` 또는 루트 노드를 가운데 둔 Flex |
| free | 지리 위치 레이아웃, 물리 패널 재현   | `layout: "none"` + x/y                                   |

대부분의 차트는 grid 또는 flow 패턴을 쓴다. 노드 좌표 자체에 강한 의미가 있을 때(예: 지도)만 free를 쓴다.

> 위는 모두 레이아웃 전략의 이름이며, DSL의 `layout` 속성 값은 `'horizontal'`, `'vertical'`, `'none'`, `'dagre'` 네 가지만 지원한다.

---

## DSL과 CSS Flexbox 속성 매핑

| DSL 속성                         | 대응하는 CSS 사고 모델                                | 제한                                                                       |
| -------------------------------- | -------------------------------------------------- | -------------------------------------------------------------------------- |
| `layout: 'horizontal'`           | `flex-direction: row`                              | layout을 쓰지 않으면 = 절대 위치                                                     |
| `layout: 'vertical'`             | `flex-direction: column`                           | 위와 같음                                                                       |
| `layout: 'none'`                 | `position: absolute`(하위 노드는 x/y 사용)               | 하위 노드는 `fill-container`를 쓸 수 없음; 컨테이너는 고정 너비와 높이 필수                          |
| `layout: 'dagre'`                | Mermaid / DOT와 비슷한 방향 그래프 레이아웃                    | 너비와 높이는 `fit-content`만 지원; 토폴로지로 경계 상자를 먼저 계산한 뒤 부모 레이아웃에 참여; 중첩 시 기본적으로 불투명 노드 |
| `width/height: 'fill-container'` | `flex: 1`(주축) / `align-self: stretch`(교차축) | 상위 요소에 확정된 크기가 있어야 함                                                         |
| `width/height: 'fit-content'`    | `width/height: auto`                               | —                                                                          |
| `alignItems`                     | CSS `align-items`와 동일                               | `'start'`/`'center'`/`'end'`/`'stretch'`만 가능(flex- 접두사 없음)               |
| `justifyContent`                 | CSS `justify-content`와 동일                           | `'start'`/`'center'`/`'end'`/`'space-between'`/`'space-around'`만 가능         |
| `gap`                            | CSS `gap`과 동일                                       | 반드시 명시(쓰지 않으면 노드가 붙음)                                               |
| `padding`                        | CSS `padding`과 동일                                   | 반드시 명시. `number` / `[v,h]` / `[t,r,b,l]` 지원                          |

`alignItems`의 기본값은 `'start'`다(CSS Flexbox 기본값은 `stretch`). 같은 높이의 카드가 필요하면 반드시 `alignItems: 'stretch'`를 명시한다.
DSL 문법은 엄격한 화이트리스트이므로 네이티브 CSS 속성을 쓸 수 없다(`alignSelf`, `flexWrap`, `margin` 등 미지원).

---

## DSL 주의 사항

1. **frame에는 반드시 layout 속성을 쓴다**. 쓰지 않으면 하위 노드가 모두 왼쪽 위에 쌓인다.

2. **fill-container 교착 함정**: `fill-container`를 쓸 때는 상위 체인에 고정 너비(또는 높이)가 있어야 한다. 없으면 `fit-content`와 교착되어 크기가 0으로 퇴화한다.
   잘못된 예:
   ```json
   { "type": "frame", "layout": "horizontal", "width": "fit-content", "children": [
     { "type": "rect", "width": "fill-container" }
   ]}
   ```
   올바른 예:
   ```json
   { "type": "frame", "layout": "horizontal", "width": 1200, "children": [
     { "type": "rect", "width": "fill-container" }
   ]}
   ```
3. **Dagre에 고정 너비·높이의 바깥 틀을 씌우지 않는다**: Dagre 결과물의 크기는 토폴로지가 결정하므로 미리 알 수 없다. 부모 컨테이너는 `fit-content`로 자동 맞춤하거나 Dagre를 최상위 컨테이너로 두고, 고정 픽셀로 가두지 않는다.
4. **`layout: 'none'` 컨테이너는 고정 너비와 높이가 필수**이며 `fit-content`로 쓰지 않는다. 그렇지 않으면 하위 노드의 절대 위치가 흐트러지기 쉽다.
5. **글자가 있는 노드의 높이는 fit-content**: 엔진은 overflow를 지원하지 않아 높이를 고정하면 글자가 잘린다.
6. **Shape 노드에는 안쪽 여백이 있다**: rect/ellipse/diamond/triangle은 각 변 12px; cylinder는 세로 +42px.
7. **flex-wrap 미지원**: 줄 바꿈이 필요하면 중첩 frame으로 흉내 낸다.
8. **레이어 순서**: 배열에서 뒤에 있는 노드일수록 레이어가 높다. 겹쳐서 주석을 달려면 배열 마지막에 둔다.

---

## 레이아웃 선택 가이드

| 표현하려는 관계             | 배열 방법                   | DSL 작성법                                                                     |
| -------------------------- | ------------------------ | ---------------------------------------------------------------------------- |
| 선후 순서, 위에서 아래로의 계층     | 세로 쌓기                 | `layout: 'vertical'`                                                         |
| 병렬, 동등한 중요도, 비교 가능     | 가로 균등 분할                 | `layout: 'horizontal'` + `alignItems: 'stretch'` + `width: 'fill-container'` |
| 영역에 이름이 있고 이름이 옆에 있음     | 측면 라벨 + 내용 나란히        | 가로 frame: [text(라벨), frame(내용)]                                        |
| 여러 큰 영역이 각각 독립       | 영역을 세로로 배열             | 세로 frame이 여러 색상 frame을 감쌈                                                  |
| 한 줄에 다 안 들어가 줄 바꿈 필요 | 가로 frame 중첩으로 줄 바꿈 흉내  | 세로 frame이 여러 가로 frame을 감쌈                                                  |
| 복잡한 그물형 관계, 토폴로지     | **Dagre 방향 그래프 자동 배치** | `layout: 'dagre'` + `layoutOptions.edges`                                    |
| 노드 위치 자체에 의미가 있음(지도) | 절대 위치                 | `layout: 'none'` + x/y                                                       |

이들은 자유롭게 중첩해 조합할 수 있다. 예: 세로 쌓기(제목) + 영역 세로 배열(여러 계층) + 각 계층 안 가로 균등 분할(노드).

---

## 레이아웃 예시

### 세로 쌓기(제목 + 내용)

```json
{
  "type": "frame", "layout": "vertical", "gap": 28, "padding": 32,
  "width": 1200, "height": "fit-content",
  "children": [
    { "type": "text", "width": "fill-container", "height": "fit-content",
      "text": "차트 제목", "fontSize": 24, "textAlign": "center" },
    ...내용...
  ]
}
```

### 가로 균등 분할(병렬 요소)

```json
{
  "type": "frame", "layout": "horizontal", "gap": 16, "padding": 0,
  "width": "fill-container", "height": "fit-content",
  "alignItems": "stretch",
  "children": [
    { "type": "rect", "width": "fill-container", "height": "fit-content",
      "textAlign": "center", "verticalAlign": "middle", "text": "A" },
    { "type": "rect", "width": "fill-container", "height": "fit-content",
      "textAlign": "center", "verticalAlign": "middle", "text": "B" }
  ]
}
```

`alignItems: 'stretch'` + `width: 'fill-container'` = 같은 너비와 높이.

### 측면 라벨 + 내용

```json
{
  "type": "frame", "layout": "horizontal", "gap": 24, "padding": 0,
  "width": "fill-container", "height": "fit-content",
  "alignItems": "center",
  "children": [
    { "type": "text", "width": 160, "height": "fit-content",
      "text": "영역 이름", "fontSize": 20, "textColor": "#1F2329", "textAlign": "right" },
    { "type": "frame", "width": "fill-container", "height": "fit-content",
      ...영역 내용...
    }
  ]
}
```

frame의 `title` 속성을 라벨로 쓰지 않는다 — 아주 작은 제목 표시줄로 렌더링되어 읽을 수 없다.

### 영역 세로 배열

내용을 몇 개의 큰 영역으로 나누고, 영역마다 다른 색으로 구분한다(색은 style 파일의 팔레트에서 선택):

```json
{
  "type": "frame", "layout": "vertical", "gap": 28, "padding": 0,
  "width": "fill-container", "height": "fit-content",
  "children": [
    { "type": "frame", "borderRadius": 8,
      "layout": "horizontal", "gap": 16, "padding": 20, ...영역1... },
    { "type": "frame", "borderRadius": 8,
      "layout": "horizontal", "gap": 16, "padding": 20, ...영역2... }
  ]
}
```

### 줄 바꿈 흉내

한 줄에 다 들어가지 않으면 가로 frame 여러 개로 나눈다:

```json
{
  "type": "frame", "layout": "vertical", "gap": 8, "padding": 0,
  "children": [
    { "type": "frame", "layout": "horizontal", "gap": 8, "padding": 0,
      "children": [item1, item2, item3, item4] },
    { "type": "frame", "layout": "horizontal", "gap": 8, "padding": 0,
      "children": [item5, item6] }
  ]
}
```

## 복잡한 토폴로지의 혼합 레이아웃 (Dagre + Flex)

**연결선이 많고 관계가 얽힌 토폴로지 / 흐름도 / 복잡한 아키텍처 다이어그램**을 다룰 때는 노드 좌표를 일일이 계산하지 말고, **Flex + Dagre 혼합 레이아웃 전략**을 우선 고려한다. 중첩 방향은 주로 두 가지다:

* **바깥 Dagre + 안쪽 Flex(복합 노드)**: **복잡한 아키텍처를 그리는 가장 권장되는 방법**. 전체 토폴로지는 `layout: "dagre"`가 자동 계산해 매끄럽게 배선하고, 노드는 단조로운 직사각형이 아니라 Flex로 자유롭게 조립한 복합 `frame` 카드(아이콘, 주·부 제목, 상태 등 포함)가 되어 더 풍부한 정보를 담는다.
* **바깥 Flex + 안쪽 Dagre(국소 흐름)**: 바깥은 Flex나 절대 위치로 큰 업무 영역을 나누고, 특정 영역 안에 `layout: "dagre"` 컨테이너를 넣어 국소 업무 흐름을 처리한다.
  * **중첩 전에 너비를 먼저 가늠**: Dagre는 토폴로지에 따라 경계 상자를 양옆으로 한껏 늘린다. 가로로 넘칠 수 있으면 우선 `rankdir`을 `TB`로 바꾸고, 문구를 줄이고, `nodesep/ranksep`을 낮추고, 필요하면 아주 긴 체인을 단계 영역으로 나눈다.

```json
{
  "type": "frame", "id": "arch_root",
  "layout": "dagre", "padding": 40,
  "width": "fit-content", "height": "fit-content",
  "layoutOptions": {
    "rankdir": "LR", "nodesep": 60, "ranksep": 100,
    "edges": [
      ["client", "auth_svc", "request"],
      ["auth_svc", "order_svc"],
      ["order_svc", "order_db"]
    ]
  },
  "children": [
    {
      "type": "frame", "id": "client",
      "layout": "vertical", "gap": 6, "padding": [12, 16],
      "alignItems": "center",
      "fillColor": "#F8FAFC", "borderColor": "#CBD5E1", "borderWidth": 2, "borderRadius": 10,
      "children": [
        { "type": "text", "text": "Client App", "fontSize": 14, "textColor": "#0F172A" },
        { "type": "text", "text": "React 18", "fontSize": 10, "textColor": "#64748B" }
      ]
    },
    {
      "type": "frame", "id": "cluster_gateway",
      "layout": "dagre", "layoutOptions": { "isCluster": true, "clusterTitle": "Gateway Tier", "clusterTitleColor": "#15803D" },
      "fillColor": "#F0FDF4", "borderColor": "#86EFAC",
      "borderWidth": 2, "borderDash": "dashed", "borderRadius": 16,
      "children": [
        { "type": "rect", "id": "auth_svc", "width": 120, "height": 40, "text": "Auth Service", "fillColor": "#DCFCE7", "borderColor": "#86EFAC", "borderWidth": 1, "borderRadius": 6, "fontSize": 12 },
        { "type": "rect", "id": "order_svc", "width": 120, "height": 40, "text": "Order Service", "fillColor": "#DCFCE7", "borderColor": "#86EFAC", "borderWidth": 1, "borderRadius": 6, "fontSize": 12 }
      ]
    },
    {
      "type": "frame", "id": "order_db",
      "layout": "vertical", "gap": 4, "padding": [10, 14],
      "alignItems": "center",
      "fillColor": "#FFFFFF", "borderColor": "#FECACA", "borderWidth": 2, "borderRadius": 10,
      "children": [
        { "type": "cylinder", "width": 50, "height": 36, "fillColor": "#FCA5A5", "borderColor": "#DC2626", "borderWidth": 1 },
        { "type": "text", "text": "Order DB", "fontSize": 12, "textColor": "#7F1D1D" }
      ]
    }
  ]
}
```

**예시 요점**:
- `client`와 `order_db`는 **Flex 복합 노드**(불투명 노드)로, 내부에서 vertical 레이아웃으로 여러 줄 정보를 조합하며 바깥 Dagre에게는 고정 크기의 원자다.
- `cluster_gateway`는 **투명 서브그래프**(`layout: "dagre"` + `isCluster: true`)로, 외부 연결선이 경계를 넘어 `auth_svc`와 `order_svc`에 바로 닿는다.
- 모든 `edges`는 가장 바깥 루트 Dagre의 `layoutOptions`에 모아 쓴다.

**Dagre 중첩 배치 규칙**:

1. **불투명 노드(Opaque Node)**: Dagre 안의 하위 컨테이너는 내부 layout이 flex, absolute, dagre 중 무엇이든 isCluster: true를 선언하지 않으면 바깥 Dagre에게 크기가 확정된 불투명 원자 노드다. 바깥 연결선은 내부 하위 노드를 지정할 수 없다.
2. **연결선 폴백 리디렉션(Edge Redirect Fallback)**: edges가 어떤 불투명 노드 내부의 하위 노드 ID를 참조하면, 엔진이 해당 끝점을 가장 가까운 불투명 상위 노드로 자동 리디렉션한다. 오류도 없고 끊어진 연결선도 생기지 않는다.
3. **투명 서브그래프(Compound Cluster)**: 하위 컨테이너가 `layout: "dagre"`와 `layoutOptions: { isCluster: true }`를 함께 선언하면 바깥 Dagre의 복합 서브그래프가 된다. 내부 하위 노드가 바깥 토폴로지 계산에 직접 참여하고 연결선이 서브그래프 경계를 넘을 수 있다. 서브그래프는 독립 배치를 하지 않으며, 크기는 바깥 Dagre가 내부 노드의 경계 상자에 맞춰 자동으로 늘린다.

---

## 절대 위치

노드 위치 자체에 의미가 있을 때(토폴로지, 지도, 타임라인 축) 절대 위치를 쓴다. 대부분의 차트는 Flex를 우선한다.

### 혼합 레이아웃

모듈 내부는 Flex로 자동 배치하고, 모듈 사이는 절대 위치로 자유롭게 놓는다. 주의: 이 모듈들을 담는 `layout: "none"` 부모 컨테이너는 먼저 **고정 너비와 높이**를 지정한 뒤 하위 모듈을 배치해야 한다.

```json
{
  "type": "frame", "layout": "none", "width": 1200, "height": 800,
  "children": [
    {
      "type": "frame", "id": "module-a", "x": 100, "y": 100,
      "width": 300, "height": "fit-content",
      "layout": "vertical", "gap": 8, "padding": 16,
      "children": [
        { "type": "rect", "width": "fill-container", "height": "fit-content", "text": "내용1" },
        { "type": "rect", "width": "fill-container", "height": "fit-content", "text": "내용2" }
      ]
    }
  ]
}
```

### 2단계 작도

먼저 골격 그림을 만들어 좌표를 내보낸 뒤, 좌표를 바탕으로 연결선과 주석을 보충한다:

```bash
npx -y @larksuite/whiteboard-cli@^0.2.0 -i skeleton.json -o step1.png -l coords.json
```

`coords.json`에는 id가 있는 각 노드의 정확한 좌표(absX, absY, width, height)가 담긴다.

---

## 자주 쓰는 간격과 크기

| 매개변수             | 자주 쓰는 범위    | 설명         |
| ---------------- | ----------- | ------------ |
| 그림 전체 너비         | 1000-1400px | —            |
| 영역 간 간격     | 24-32px     | —            |
| 같은 영역 내 노드 간격 | 12-16px     | —            |
| 연결선이 있는 노드 간격 | >= 40px     | 화살표 공간 확보 |
| 영역 안쪽 여백       | 16-24px     | —            |
| 측면 라벨 너비       | 120-180px   | —            |

---

## 같은 크기의 카드

한 줄의 카드가 같은 너비와 높이여야 할 때는 고정 픽셀을 쓰지 않는다:

```json
{
  "type": "frame", "layout": "horizontal", "gap": 16, "padding": 0,
  "alignItems": "stretch",
  "children": [
    { "type": "rect", "width": "fill-container", "height": "fit-content", "text": "A" },
    { "type": "rect", "width": "fill-container", "height": "fit-content", "text": "B" }
  ]
}
```

`alignItems: 'stretch'` + `width: 'fill-container'` = 같은 너비와 높이.

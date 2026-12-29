# DSL Schema

> 이 파일은 **DSL에 무엇을 쓸 수 있는지**만 설명한다: 노드 유형, 필드, 열거 값, 강제 제약. 레이아웃 전략, 조합 방법, Dagre/Flex 사고 모델은 `references/layout.md`에 모아 둔다.  
> `?`는 해당 필드가 schema 계층에서 optional임을 뜻한다. 안정적인 결과가 필요하면 해당 scene 또는 layout 파일의 모범 사례를 추가로 참조한다.

**📝 레이아웃 엔진 핵심 법칙**:
- **기본 동작은 Flexbox와 동일**: Frame 레이아웃은 Yoga 엔진 기반이다. `layout: 'horizontal'` = `flex-direction: row`, `fill-container` = `flex: 1`, `fit-content` = `width: auto`이며, `gap` / `padding` / `alignItems` / `justifyContent`의 의미가 같다.
- **열거 값에 flex- 접두사 없음**: 네이티브 CSS의 `'flex-start'` / `'flex-end'`가 아니라 항상 `'start'` / `'end'`를 사용한다.
- **기본 정렬의 차이**: `alignItems`의 기본값은 `'start'`다(네이티브 CSS 기본값은 `stretch`). 따라서 같은 줄의 카드 높이를 맞추려면 `alignItems: 'stretch'`를 **반드시 명시해야** 한다.
- **Dagre 엔진의 특수성**: `layout: 'dagre'`는 토폴로지 연결 전용 엔진으로 자체적으로 `fill-container` 너비·높이를 지원하지 않으며, 부모 컨테이너에게는 내용에 맞춰 감싸는 블랙박스다.

## WBDocument

```typescript
interface WBDocument {
  version: 2;
  nodes: WBNode[];   // 최상위 노드. connector는 반드시 여기에 두며 children 안에 중첩할 수 없음
}
```

## 노드 유형

### Frame(컨테이너)

하위 노드를 가질 수 있는 유일한 유형. 그룹화, 레이아웃, 배경에 사용한다.

```typescript
{
  type: 'frame';
  id?: string;
  x?: number; y?: number;       // Flex 하위 노드에는 x/y가 필요 없음
  width: WBSizeValue;
  height: WBSizeValue;
  layout: 'horizontal' | 'vertical' | 'none' | 'dagre';  // 레이아웃 모드
  gap: number;                    // 반드시 명시(쓰지 않으면 노드가 붙어 버그가 나기 쉬움)
  padding: number | [number, number] | [number, number, number, number]; // 반드시 명시(쓰지 않으면 내용이 가장자리에 붙음)
  justifyContent?: 'start' | 'center' | 'end' | 'space-between' | 'space-around';
  alignItems?: 'start' | 'center' | 'end' | 'stretch';
  layoutOptions?: {                 // layout이 'dagre'일 때만 적용
    rankdir?: 'TB' | 'BT' | 'LR' | 'RL';
    nodesep?: number;
    edgesep?: number;
    ranksep?: number;
    edges?: Array<[string, string] | [string, string, string]>; // [fromId, toId, label?] 엔진이 하위 노드를 자동 배치하고 베지어 곡선 연결선을 생성
    isCluster?: boolean;            // 투명 서브그래프. true면 하위 노드가 부모 Dagre 토폴로지 계산에 참여하고 연결선이 경계를 넘을 수 있음
    clusterTitle?: string;          // 서브그래프 플로팅 제목(왼쪽 위에 자동 부착)
    clusterTitleColor?: string;     // 제목 색상 (HEX 형식, 예: "#8B5CF6")
  };
  fillColor?: string;
  borderColor?: string;
  borderWidth?: number;
  borderDash?: 'solid' | 'dashed' | 'dotted';
  borderRadius?: number;
  children?: WBNode[];           // connector를 포함할 수 없음
}
```

**Dagre 중첩 배치 규칙**:

1. **불투명 노드(Opaque Node)**: Dagre 안의 하위 컨테이너는 `layout`이 `flex`, `absolute`, `dagre` 중 무엇이든 `isCluster: true`를 선언하지 않으면 바깥 Dagre에게 크기가 확정된 불투명 원자 노드다. 바깥 연결선은 내부 하위 노드를 지정할 수 없다.
2. **연결선 폴백 리디렉션(Edge Redirect Fallback)**: `edges`가 어떤 불투명 노드 내부의 하위 노드 ID를 참조하면, 엔진이 해당 끝점을 가장 가까운 불투명 상위 노드로 자동 리디렉션한다. 오류도 없고 끊어진 연결선도 생기지 않는다.
3. **투명 서브그래프(Compound Cluster)**: 하위 컨테이너가 `layout: "dagre"`와 `layoutOptions: { isCluster: true }`를 함께 선언하면 바깥 Dagre의 복합 서브그래프가 된다. 내부 하위 노드가 바깥 토폴로지 계산에 직접 참여하고 연결선이 서브그래프 경계를 넘을 수 있다. 서브그래프는 독립 배치를 하지 않으며, 크기는 바깥 Dagre가 내부 노드의 경계 상자에 맞춰 자동으로 늘린다.

**isCluster 최소 사용법**:
```json
{
  "type": "frame", "id": "cluster_a",
  "layout": "dagre", "layoutOptions": { "isCluster": true },
  "fillColor": "#F0FDF4", "borderColor": "#86EFAC", "borderWidth": 2, "borderDash": "dashed", "borderRadius": 16,
  "children": [
    { "type": "text", "text": "영역 제목", "fontSize": 11, "textColor": "#15803D" },
    { "type": "rect", "id": "node_inside", "width": 120, "height": 40, "text": "내부 노드" }
  ]
}
```
> 주의: `edges`는 **가장 바깥 루트 Dagre**의 `layoutOptions`에 써야 하며, cluster 내부에 쓰지 않는다.
**기타 제약**:
- `layout / gap / padding`은 schema 계층에서 optional이지만, 기본 동작에 의존하지 않도록 실제 생성 시에는 명시하는 것을 권장한다.
- `layoutOptions`는 `layout: 'dagre'`일 때만 적용된다.
- `children`에는 `connector`가 올 수 없다.

> **가상 frame 함정**: `fillColor`, `borderColor`, `borderWidth`가 없는 frame은 컴파일 시 순수 레이아웃 컨테이너로 간주되어 생략될 수 있다(하위 노드가 부모로 바로 올라감). 이런 frame에 `id`를 주고 외부 connector를 연결하면, 컴파일 후 frame이 사라져 connector 참조가 깨진다. 이 frame을 유지해야 하면 최적화로 제거되지 않는 외형 속성을 추가한다.

### 기본 도형

```typescript
{
  type: 'rect' | 'ellipse' | 'cylinder' | 'diamond' | 'triangle' | 'trapezoid';
  id?: string;
  x?: number; y?: number;
  opacity?: number;              // 0-1, fillColor의 불투명도에만 영향(frame/text/stickyNote에는 무효)
  vFlip?: boolean;
  hFlip?: boolean;
  width: WBSizeValue;
  height: WBSizeValue;
  fillColor?: string;
  borderColor?: string;
  borderWidth?: number;
  borderDash?: 'solid' | 'dashed' | 'dotted';
  borderRadius?: number;
  topWidth?: number;             // triangle / trapezoid에만 유효, 사다리꼴 윗변 너비 또는 삼각형 꼭짓점 절단 너비
  text?: string | WBTextRun[];   // 일반 텍스트 또는 서식 있는 텍스트
  fontSize?: number;
  textColor?: string;
  textAlign?: 'left' | 'center' | 'right';     // Shape 기본값 'center'(CSS와 다름)
  verticalAlign?: 'top' | 'middle' | 'bottom';  // Shape 기본값 'middle'(CSS와 다름)
}
```

> **cylinder 제약**: cylinder의 곡률은 16px로 고정되며 너비에 따라 확대되지 않는다. 너비가 너무 크면 납작한 타원이 된다. `width: "fill-container"`는 금지이며, 고정 너비 + `height: "fit-content"`를 사용해야 한다. 너비는 글자 길이에 따라 고르며 보통 120-200px.

> **Shape 안쪽 여백(TEXT_INSET)**: Shape 노드에는 강제 안쪽 여백이 있으며, fit-content가 자동으로 보정한다.
> - rect / ellipse / diamond / triangle: 상하좌우 각 12px
> - cylinder: 위 곡면 32px + 아래 곡면 10px(세로 +42px), 좌우 각 7px
>
> 고정 크기를 직접 계산해야 할 때: `실제 글자 너비/높이 + 해당 inset`.
> 예: rect 안 14px 글꼴 두 줄의 높이 ~32px → `height >= 32 + 24 = 56px`

### Text(순수 텍스트 노드)

```typescript
{
  type: 'text';
  id?: string;
  x?: number; y?: number;
  width: WBSizeValue;
  height: WBSizeValue;
  text?: string | WBTextRun[];
  fontSize?: number;
  textColor?: string;
  textAlign?: 'left' | 'center' | 'right';
  verticalAlign?: 'top' | 'middle' | 'bottom';
}
```

### StickyNote(메모지)

```typescript
{
  type: 'stickyNote';
  id?: string;
  x?: number; y?: number;
  width: WBSizeValue;
  height: WBSizeValue;
  fillColor?: '#FEF1CE' | '#F5D1A7' | '#DFF5E5' | '#CDF7CC' | '#C9E8EF' | '#D6DCF3' | '#D3CCEE' | '#F1C5E7' | '#F6C8C8'; // 메모지 바탕색(이 9가지만 지원)
  text?: string | WBTextRun[];
  fontSize?: number;
  textColor?: string;
  textAlign?: 'left' | 'center' | 'right';
  verticalAlign?: 'top' | 'middle' | 'bottom';
}
```

### Connector(연결선)

반드시 최상위 `nodes` 배열에 두며, frame의 `children` 안에 중첩할 수 없다.

```typescript
{
  type: 'connector';
  id?: string;
  connector: {
    from: string | { x: number; y: number };   // 노드 id 또는 좌표
    to:   string | { x: number; y: number };
    fromAnchor?: 'top' | 'right' | 'bottom' | 'left';
    toAnchor?:   'top' | 'right' | 'bottom' | 'left';
    lineShape?:  'straight' | 'polyline' | 'curve' | 'rightAngle'; // 직선, 둥근 꺾은선, 곡선, 직각 꺾은선
    lineColor?: string;
    lineWidth?: number;
    lineStyle?: 'solid' | 'dashed' | 'dotted';
    startArrow?: 'none' | 'arrow' | 'triangle' | 'circle' | 'diamond';
    endArrow?:   'none' | 'arrow' | 'triangle' | 'circle' | 'diamond';
    waypoints?: { x: number; y: number }[];  // polyline 경유점
    label?: string;                          // 연결선 중간의 라벨 글자
    labelPosition?: number;                  // 라벨 위치, 0-1, 기본값 0.5(중점)
  };
}
```

### SVG

```typescript
{
  type: 'svg';
  id?: string;
  x?: number; y?: number;
  opacity?: number;
  width: WBSizeValue;
  height: WBSizeValue;
  svg: { code: string };         // SVG 코드 문자열
}
```

#### 렌더링 규격

SVG는 `image/svg+xml` Blob으로 캔버스에 로드되며 **HTML DOM 안에 있지 않으므로** 엄격한 제한이 있다:

**필수**:
- `viewBox` 속성 포함(예: `viewBox="0 0 24 24"`). 엔진이 좌표계를 정할 때 이에 의존한다
- `xmlns="http://www.w3.org/2000/svg"` 포함(SVG를 독립 `image/svg+xml`로 파싱할 때 XML 규격상 네임스페이스 선언이 필요)

**허용 요소**(순수 기하 그리기):
- 기본 도형: `<rect>` `<circle>` `<ellipse>` `<line>` `<polyline>` `<polygon>` `<path>`
- 그라데이션/필터: `<defs>` `<linearGradient>` `<radialGradient>` `<filter>` `<feGaussianBlur>` `<feMerge>`
- 구조: `<g>` `<clipPath>` `<mask>` `<use>`

**금지 요소**(글꼴과 외부 리소스는 Blob 샌드박스에서 로드할 수 없음):
- `<text>` `<tspan>`(같은 계층의 DSL rect 노드 + text 속성으로 대체)
- `<image>`(같은 계층의 DSL image 노드로 대체)
- `<foreignObject>`
- 외부 URL을 참조하는 모든 속성(`xlink:href`가 원격 리소스를 가리키는 경우 등)

#### 대표 사용법 두 가지

**1. 배경 장식 SVG**(큰 크기, frame과 같은 크기)

연결선, 곡선, 발광 효과 등 기하 배경을 그리는 데 쓴다. 글자 정보는 같은 frame 안의 rect 노드를 겹쳐 올린다:

```json
{
  "type": "frame", "width": 1400, "height": 680, "layout": "none",
  "children": [
    { "type": "svg", "x": 0, "y": 0, "width": 1400, "height": 680,
      "svg": { "code": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 1400 680\" ...>...</svg>" } },
    { "type": "rect", "x": 100, "y": 50, "width": 200, "height": 40,
      "text": "Label", "fillColor": "transparent" }
  ]
}
```

**2. 인라인 아이콘 SVG**(24-48px, Feather/Lucide 스타일)

카드/버튼 안의 작은 아이콘용, 순수 stroke 선:

```json
{ "type": "svg", "width": 32, "height": 32,
  "svg": { "code": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#3B82F6\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"12\" cy=\"12\" r=\"10\"/><polyline points=\"12 6 12 12 16 14\"/></svg>" } }
```

### Icon(내장 아이콘)

화이트보드 내장 아이콘 라이브러리의 아이콘을 참조한다. SVG를 직접 쓰는 것보다 간단하며 `name`만 지정하면 된다.

```typescript
{
  type: 'icon';
  id?: string;
  x?: number; y?: number;
  width?: WBSizeValue;          // 기본값 48
  height?: WBSizeValue;         // 기본값 48, 정사각형 유지
  name: string;                 // 아이콘 이름, npx -y @larksuite/whiteboard-cli@^0.2.0 --icons 출력에서 선택
  color?: string;               // 색상 덮어쓰기(선택), '#FF6600' 같은 hex 형식
}
```

**사용 가능한 아이콘 가져오기**: 내용과 레이아웃을 계획한 뒤, 아래 명령으로 모든 아이콘 이름을 확인하고 골라 쓴다:
```bash
npx -y @larksuite/whiteboard-cli@^0.2.0 --icons
```

사용법:
```json
{ "type": "icon", "id": "db", "name": "database", "width": 48, "height": 48 }
```

**사용 권장 사항**:
- 차트의 노드가 구체적인 대상(서버, 사용자, 데이터베이스 등)을 나타낼 때는 아이콘이 글자만 있는 상자보다 직관적이다
- 그림 하나에 아이콘 3-8개가 적당하다. 핵심 컴포넌트에 아이콘을 달고, 부차 노드는 일반 도형을 쓴다
- `color`로 아이콘에 알맞은 색을 지정한다. 예: 속한 컨테이너의 배색과 맞춤
- 아이콘은 frame 하위 요소로 두어 flex 레이아웃에 참여시킬 수 있고, 연결선은 id로 아이콘에 연결할 수 있다
- 아이콘+글자 조합: frame(vertical)에 icon + text를 넣어 풍부한 컴포넌트를 만든다

```json
{
  "type": "frame", "layout": "vertical", "gap": 8, "padding": 12,
  "alignItems": "center", "fillColor": "#F0F5FF", "borderColor": "#ADC6FF",
  "children": [
    { "type": "icon", "id": "db-icon", "name": "database", "width": 36, "height": 36 },
    { "type": "text", "text": "PostgreSQL", "fontSize": 12, "width": "fit-content", "height": "fit-content" }
  ]
}
```

---

## 서식 있는 텍스트 WBTextRun

`text` 필드는 일반 문자열 또는 `WBTextRun[]` 배열일 수 있다. HTML 인라인 스타일과 비슷하다: bold는 `<b>`, italic은 `<i>`, listType은 `<ol>/<ul>`에 해당한다. run 하나가 스타일을 가진 글 조각 하나다:

```typescript
interface WBTextRun {
  content: string;               // 글 내용, \n 줄 바꿈 포함 가능
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strikeThrough?: boolean;
  fontSize?: number;
  color?: string;                // 글자 색상
  backgroundColor?: string;     // 글자 강조 배경
  hyperlink?: string;
  listType?: 'none' | 'ordered' | 'unordered';
  indent?: number;               // 들여쓰기 단계
  quote?: boolean;               // 인용 블록
}
```

예시:

```json
{
  "text": [
    { "content": "제목 글자\n", "bold": true, "fontSize": 16 },
    { "content": "본문 내용, ", "fontSize": 14 },
    { "content": "강조 부분", "backgroundColor": "#FEF1CE", "fontSize": 14 }
  ]
}
```

`text`와 `content`에 나오는 큰따옴표는 반드시 `\"`로 써야 한다. JSON 규격 요구 사항이다. 줄 바꿈은 `\n`을 쓴다(JSON에서는 `"첫째 줄\n둘째 줄"`로 쓰며, `\\n`으로 이중 이스케이프하지 않는다).

---

## 크기 값 WBSizeValue

| 값                    | 의미                        | 주의                                   |
| --------------------- | --------------------------- | -------------------------------------- |
| `number`              | 고정 픽셀                    | 모든 장면                               |
| `'fit-content'`       | 내용에 따라 크기 결정              | 부모에 Flex 레이아웃 필요                     |
| `'fit-content(N)'`    | 위와 같음, 내용이 없으면 fallback N   | 위와 같음                                   |
| `'fill-container'`    | 부모의 남은 공간을 채움            | 부모에 Flex 레이아웃이 필요하고, 상위 체인에 고정 너비가 있어야 함 |
| `'fill-container(N)'` | 위와 같음, Flex가 없으면 fallback N | —                                      |

`fill-container`는 `layout: 'none'`(절대 위치)에서는 무효다. `fit-content`는 글자가 있는 노드에는 여전히 쓸 수 있다(엔진이 Yoga measureFunc로 글자 크기를 측정).

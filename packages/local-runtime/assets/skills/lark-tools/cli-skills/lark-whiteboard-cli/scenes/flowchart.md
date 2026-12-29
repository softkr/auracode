# 순서도 (Flowchart)

적용 대상: 각종 업무 흐름도, 의사 결정 트리, 결재 흐름, 시퀀스 제어 로직, 조건 분기가 있는 흐름, 시스템 아키텍처 토폴로지 등.

공통 필드 의미는 `references/schema.md`, 공통 레이아웃 원칙은 `references/layout.md`를 참조하세요. 이 파일은 순서도 장면의 선택 경계와 패턴만 설명합니다.

> [!IMPORTANT]
> **순서도는 반드시 DSL 경로를 사용하며, 더 이상 Mermaid를 쓰지 않습니다!**
> 복잡한 분기, 판단, 루프, 단계를 건너뛰는 관계는 `layout: "dagre"`로 토폴로지를 계산하는 것을 우선합니다. 가지런한 단일 라인 파이프라인이고 자동 토폴로지보다 카드의 강한 정렬이 중요하다면 Flex + 최상위 `connector` 조합으로 구현해도 됩니다.

## 미관 규격

- **초라한 노드를 버리고 전면 카드화를 지향**: 핵심 업무 노드에 순수 텍스트 `rect` 하나만 쓰지 않는다. **Flex 조합 카드를 우선 사용**하여(예: `vertical` frame 안에 【Emoji 제목 항목】과 【보충 설명 항목】을 위아래로 조합) 노드 정보를 구조화하고 층위를 분명히 한다.
- **의미 기반 색 배치**: 노드 바탕색을 아무렇게나 배정하는 것은 엄금. 상태 의미에 따라 매핑한다: 일반 흐름은 옅은 파랑/옅은 보라, 핵심 리스크 관리/점검은 경고 노랑, 성공 통과는 생명 초록, 실패 차단은 위험 빨강. 테두리는 같은 계열의 더 짙은 색으로 카드 가장자리를 돋보이게 한다.
- **판정 로직 통일**: 조건 분기는 반드시 `diamond` 마름모 노드를 쓰고, `layoutOptions.edges` 간선 정의의 세 번째 라벨 인자를 **빠뜨리는 것은 엄금**("예/아니요", "통과/거부"를 명확히 써야 함).
- **형태 다양화**: 의미에 맞게 여러 형태를 조합한다 —— `ellipse`는 외부 엔터티/시작·종료점, `diamond`는 판단 라우팅, `rect`는 업무 처리 노드, `cylinder`는 영속 저장소.

## Layout 선택

| 패턴             | 적용 조건                                       | 핵심 설정                                                                                                 |
| ---------------- | ---------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| **본체에 Dagre** | 판단, 분기, 루프, 회귀, 단계 건너뛰기가 있는 표준 순서도 | 본체 frame에 `layout: "dagre"`를 설정하고 필요에 따라 `rankdir: "TB"` 또는 `rankdir: "LR"` 구성.                          |
| **국소 복합 노드** | 흐름의 한 단계가 그 자체로 작은 UI 조합체         | 바깥은 그대로 `dagre`, 복합 단계 내부는 `layout: "vertical"` / `"horizontal"`로 변경. 이런 노드는 **불투명 노드**이며 바깥 연결선은 외곽에만 연결 가능. |
| **투명 서브그래프**     | 업무 영역별 그룹이 필요하고 연결선이 영역 경계를 넘음           | 하위 컨테이너에 `layout: "dagre"` + `layoutOptions: { isCluster: true }`를 선언해 투명 서브그래프로 만듦. 내부 노드가 바깥 토폴로지 계산에 직접 참여. |
| **가지런한 파이프라인**   | 기본적으로 단일 라인 A → B → C → D이고 카드 정렬 요구가 매우 높음   | 본체는 Flex로 배치하고 연결선은 최상위 `connector` 사용. "자동"을 위해 억지로 Dagre를 쓰지 않음.                                  |

## 핵심 속성

- **`rankdir`**: `TB`(상하) 또는 `LR`(좌우). **`LR` 우선 사용을 강력히 권장**하며, 와이드 화면의 가로 공간을 충분히 활용.
- **`edges`**: 루트 Dagre의 `layoutOptions.edges`에 `[fromId, toId, "라벨"]` 형태로 선언. **역방향 연결을 지원**해 폐쇄 루프 구현. 모든 edges는 **가장 바깥 루트 Dagre**에 모아 쓰고, cluster 내부에 쓰지 않음.
- **`ranksep`과 간선 텍스트**: 간선에 설명 글을 달면 **글자 수에 따라 간격을 반드시 키움**: `ranksep = max(60, 한글/CJK 글자 수 × 16)`.
- **자동 크기**: dagre 컨테이너는 `width: "fit-content"`와 `height: "fit-content"`를 **반드시** 설정.
- **`clusterTitle`**: 투명 서브그래프는 `clusterTitle`로 플로팅 제목(왼쪽 위에 자동 부착, 굵은 14px)을 선언할 수 있고, `clusterTitleColor`로 제목 색을 지정.

## 두 가지 중첩 방식

### 불투명 노드(Opaque Node)
Dagre 안의 하위 컨테이너는 `isCluster: true`를 선언하지 않으면 바깥 Dagre에게 크기가 확정된 원자 노드다. 바깥 연결선은 내부 하위 노드를 지정할 수 없다. 복잡한 조합 카드(아이콘, 버전 번호, 여러 줄 설명이 있는 업무 모듈 등)를 캡슐화하기에 적합하다.

### 투명 서브그래프(Compound Cluster)
하위 컨테이너가 `layout: "dagre"`와 `layoutOptions: { isCluster: true }`를 함께 선언하면 바깥 Dagre의 복합 서브그래프가 된다. 내부 하위 노드가 바깥 토폴로지 계산에 직접 참여하고 연결선이 서브그래프 경계를 넘을 수 있다. 네트워크 영역, 기능 계층, 네임스페이스 같은 경계 컨테이너를 나누기에 적합하다. `borderDash: "dashed"` 점선 테두리 + 옅은 배경색과 함께 쓰는 것을 권장한다.

## 골격 예시(권장 모범)

다음은 혼합 아키텍처 토폴로지의 전체 예시다. **투명 서브그래프**(Kubernetes Zone, 연결선 관통 가능)와 **불투명 복합 노드**(DB 클러스터, AI 엔진, 연결선은 외곽에만 연결)의 표준 작성법, 여러 형태(ellipse / diamond / rect / cylinder), 의미 기반 배색 규격을 함께 보여 준다.

```json
{
  "version": 2,
  "nodes": [
    {
      "type": "frame",
      "id": "root",
      "x": 20, "y": 20,
      "layout": "dagre",
      "width": "fit-content", "height": "fit-content",
      "padding": 60,
      "fillColor": "#F8FAFC",
      "borderColor": "#CBD5E1",
      "borderWidth": 1,
      "borderRadius": 16,
      "layoutOptions": {
        "rankdir": "LR",
        "nodesep": 60,
        "ranksep": 120,
        "edges": [
          ["user", "k8s_ingress", "HTTPS request"],
          ["k8s_ingress", "web_pod", "Route UI"],
          ["k8s_ingress", "api_pod", "Route API"],
          ["web_pod", "api_pod", "Internal REST"],
          ["api_pod", "db_cluster", "SQL Query"],
          ["api_pod", "ai_service", "gRPC Stream"]
        ]
      },
      "children": [
        {
          "type": "ellipse", "id": "user", "text": "Global Users",
          "width": 110, "height": 60,
          "fillColor": "#E2E8F0", "borderColor": "#64748B", "borderWidth": 1,
          "fontSize": 14, "textColor": "#334155"
        },
        {
          "type": "frame", "id": "zone_k8s",
          "layout": "dagre",
          "layoutOptions": {
            "isCluster": true,
            "clusterTitle": "☸️ Kubernetes Zone (isCluster)",
            "clusterTitleColor": "#2563EB"
          },
          "fillColor": "#EFF6FF", "borderColor": "#60A5FA",
          "borderWidth": 2, "borderDash": "dashed", "borderRadius": 24,
          "children": [
            {
              "type": "diamond", "id": "k8s_ingress", "text": "Nginx Ingress",
              "width": 130, "height": 70,
              "fillColor": "#DBEAFE", "borderColor": "#3B82F6", "borderWidth": 2,
              "textColor": "#1E40AF"
            },
            {
              "type": "rect", "id": "web_pod", "text": "Next.js SSR Pod",
              "width": 140, "height": 48,
              "fillColor": "#BFDBFE", "borderColor": "#2563EB", "borderWidth": 2,
              "borderRadius": 8, "textColor": "#1E3A8A"
            },
            {
              "type": "rect", "id": "api_pod", "text": "Go Lang API Pod",
              "width": 140, "height": 48,
              "fillColor": "#BFDBFE", "borderColor": "#2563EB", "borderWidth": 2,
              "borderRadius": 8, "textColor": "#1E3A8A"
            }
          ]
        },
        {
          "type": "frame", "id": "db_cluster",
          "layout": "vertical", "gap": 16, "padding": [20, 24],
          "alignItems": "center",
          "fillColor": "#F0FDF4", "borderColor": "#22C55E",
          "borderWidth": 2, "borderRadius": 16,
          "children": [
            {
              "type": "text", "id": "db_title",
              "text": "🗄️ Highly Available DB (불투명)", "fontSize": 14, "textColor": "#14532D"
            },
            {
              "type": "frame", "id": "db_row", "layout": "horizontal", "gap": 20,
              "children": [
                {
                  "type": "cylinder", "id": "db_master", "text": "Master",
                  "width": 80, "height": 50,
                  "fillColor": "#DCFCE7", "borderColor": "#16A34A", "borderWidth": 1,
                  "textColor": "#166534"
                },
                {
                  "type": "cylinder", "id": "db_replica", "text": "Replica",
                  "width": 80, "height": 50,
                  "fillColor": "#DCFCE7", "borderColor": "#16A34A", "borderWidth": 1,
                  "textColor": "#166534"
                }
              ]
            }
          ]
        },
        {
          "type": "frame", "id": "ai_service",
          "layout": "vertical", "gap": 10, "padding": [16, 20],
          "alignItems": "center",
          "fillColor": "#FAF5FF", "borderColor": "#A855F7",
          "borderWidth": 2, "borderRadius": 12,
          "children": [
            {
              "type": "text", "id": "ai_title",
              "text": "🧠 Multi-Modal Engine (불투명)", "fontSize": 14, "textColor": "#6B21A8"
            },
            {
              "type": "rect", "id": "ai_version",
              "text": "v4.2.1-beta", "width": 90, "height": 22,
              "fillColor": "#E9D5FF", "borderColor": "#C084FC", "borderWidth": 1,
              "borderRadius": 4, "fontSize": 11, "textColor": "#581C87"
            },
            {
              "type": "text", "id": "ai_desc",
              "text": "Includes Vector Store\n& Transformer Blocks",
              "fontSize": 12, "textColor": "#7E22CE", "textAlign": "center"
            }
          ]
        }
      ]
    }
  ]
}
```

**모범 요점**:
- `zone_k8s`는 **투명 서브그래프**(`isCluster: true` + `clusterTitle`)로, 외부 연결선이 점선 경계를 넘어 `k8s_ingress`, `web_pod`, `api_pod`에 바로 닿는다.
- `db_cluster`와 `ai_service`는 **불투명 노드**(`layout: "vertical"`)로, 내부에서 Flex로 여러 줄의 구조화 정보를 조합했으며 바깥 Dagre에게는 고정 크기의 원자다. 연결선은 외곽 ID에만 연결할 수 있다.
- 모든 `edges`는 가장 바깥 루트 Dagre의 `layoutOptions`에 모아 쓴다.
- 이 모범 예시에는 `ellipse`(외부 엔터티), `diamond`(라우팅 판단), `rect`(업무 노드), `cylinder`(데이터베이스 저장소) 네 가지 형태가 쓰였다.

## 함정과 흔한 오류 방지

- **Mermaid 오용**: 사용자가 구체적인 `mermaid` 문법 코드를 주지 않았다면, 설명이 명확히 "순서도"라고 해도 **DSL 체계의 Dagre 패턴을 강제로 사용**한다.
- **연결선 중복**: `dagre`의 모든 하위 노드 관계는 `edges`로 정의하며 엔진이 연결선을 자동 생성한다. **바깥에서 `connector` 노드로 다시 연결하는 일은 절대 하지 않는다**.
- **블랙박스 관통**: 일반 하위 컨테이너는 불투명 노드여서 외부 연결선이 내부 하위 노드를 직접 지정할 수 없다(엔진이 자동으로 외곽으로 리디렉션). 관통이 필요하면 `layout: "dagre"`와 `layoutOptions: { isCluster: true }`를 선언해야 한다.
- **`id` 누락**: `edges`에 나오는 식별자는 `children`에 반드시 같은 `id`의 노드가 있어야 하며, 철자가 완전히 일치해야 한다.
- **너비 재앙**: Dagre 컨테이너 안의 하위 상자에는 `fill-container`를 쓸 수 없다. dagre 부모 컨테이너 자체가 내용에 의해 늘어나기 때문이다.

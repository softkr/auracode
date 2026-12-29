# 배색 시스템

## 색칠하는 방법(가장 중요)

색칠 순서:

1. **그림에 그룹이 몇 개인지 찾기**(계층, 분기, 범주, 단계...)
2. **그룹마다 서로 다른 색 하나 고르기**(팔레트에서 2-4가지 색 선택)
3. **그룹 컨테이너**는 옅은 색으로 채움 — 읽는 사람에게 "이 부분은 하나의 덩어리"라고 알려 줌
4. **그룹 안 노드**는 흰색 채움 + 그 그룹의 짙은 borderColor — 읽는 사람에게 "이것들은 이 그룹에 속한다"라고 알려 줌

구체적 매핑(클래식 팔레트):

| 그룹 | 계층 컨테이너 fillColor | 계층 컨테이너 borderColor | 내부 노드 borderColor |
|------|----------------|-------------------|---------------------|
| 1그룹 | #F0F4FC(옅은 파랑) | #5178C6 | #5178C6 |
| 2그룹 | #EAE2FE(옅은 보라) | #8569CB | #8569CB |
| 3그룹 | #DFF5E5(옅은 초록) | #509863 | #509863 |
| 4그룹 | #FEF1CE(옅은 노랑) | #D4B45B | #D4B45B |
| 5그룹 | #FEE3E2(옅은 빨강) | #D25D5A | #D25D5A |
| 내부 노드 | #FFFFFF | 속한 그룹을 따름 | — |

**차트 유형별 색칠 방법**:
- 아키텍처 다이어그램이 3계층 → 계층마다 한 색, 계층 배경은 옅게 채우고 계층 안 노드는 흰색+짙은 테두리
- 비교표가 3열 → 열 머리글마다 한 색, 해당 열의 데이터 칸은 같은 색 테두리
- 조직 구조에 부서가 4개 → 부서마다 한 색, 하위 부서는 흰색+같은 색 테두리
- 순서도 → 시작·종료 노드 한 색, 판단 노드 한 색, 단계 노드는 흰색

> [!IMPORTANT]
> **사용자 배색 우선.** 사용자가 색상 값/스타일을 지정하면 그에 따른다. 사용자가 색상 값을 1-2개만 주면 전체 팔레트를 유도한다: 주색→옅은 바탕→짙은 테두리→회색조 연결선 색.
> 사용자가 배색을 **지정하지 않으면** 반드시 위 팔레트 표에서 색을 고르고, 표에 없는 색상 값을 만들어 쓰지 않는다(`#E8F3FF`, `#1664FF`, `#14C9C9` 등은 모두 팔레트에 없음).

---

## 구조 규칙

### 그룹 — 계층/그룹이 다르면 반드시 다른 색

2-4가지 색을 고르고 색 하나가 그룹 하나를 나타내게 한다. 같은 그룹의 노드는 시각적으로 완전히 동일해야 한다(fillColor, borderColor 동일).

### 층위 — 바깥은 무겁게 안은 가볍게

- 바깥(큰 영역): 옅은 색으로 채운 배경
- 안쪽(개별 노드): 흰색 채움 + 그룹 색 테두리

### 선명함

- 모든 노드에 테두리(borderWidth=2)
- 간격이 붙지 않게(gap >= 8, 연결선이 있으면 >= 40)
- 배경 위에서 글자가 또렷이 읽혀야 함(fontSize >= 14). 글자와 배경색의 대비가 충분해야 한다(WCAG 2.1 참고: 본문 최소 4.5:1, 제목 최소 3:1)
- 색에만 의존해 정보를 구분하지 않는다 — 테두리, 형태, 글자 라벨을 함께 써서 색각 이상 사용자도 이해할 수 있게 한다
- 연결선은 회색(#BBBFC4)으로, 노드의 주목도를 빼앗지 않게 한다

### 공통 매개변수

| 매개변수 | 값 | 이유 |
|------|---|--------|
| borderWidth | 2 | 테두리가 또렷이 보임 |
| borderRadius | 8 | 통일된 둥근 모서리, 깔끔함 |
| gap(최솟값) | 8 | 요소가 붙지 않음 |
| padding(최솟값) | 8 | 내용이 가장자리에 붙지 않음 |
| gap(연결선이 있을 때) | 40 | 화살표 공간 확보 |
| fontSize(본문) | >= 14 | 읽기 좋음 |
| fontSize(제목) | >= 24 | 눈에 띔 |
| fontSize(보조) | >= 13 | 눈이 피로하지 않음 |

---

## 팔레트 선택 가이드

사용자 요구의 키워드나 장면에 따라 알맞은 팔레트를 고른다. 지정이 없으면 기본으로 "클래식" 팔레트를 쓴다.

| 팔레트 | 적용 장면 | 키워드 |
|------|---------|-------|
| 클래식 | 범용 차트, 설명 문서 | 기본, 범용 |
| 비즈니스 | 보고, 기업 아키텍처, 공식 문서 | 전문적, 공식적, 임원 보고용 |
| 테크 | 기술 아키텍처, DevOps, 모니터링 | 기술, 멋진, 어두운 톤 |
| 프레시 | 순서도, 사용자 여정, 튜토리얼 | 산뜻한, 자연스러운, 가벼운 |
| 미니멀 | 논문 삽화, 학술 보고서 | 학술, 미니멀, 흑백 |

---

## 프리셋 팔레트

팔레트마다 7개 역할의 색을 정의한다. **연결선 색은 팔레트의 일부**이며, 팔레트마다 연결선 색이 다르다.

### 클래식

| 역할 | fillColor | borderColor | textColor |
|------|-----------|-------------|-----------|
| 영역 배경 | #F0F4FC | #5178C6 | #1F2329 |
| 그룹 제목 | #EAE2FE | #8569CB | #1F2329 |
| 콘텐츠 노드 | #FFFFFF | #5178C6 | #1F2329 |
| 두 번째 그룹 | #DFF5E5 | #509863 | #1F2329 |
| 세 번째 그룹 | #FEF1CE | #D4B45B | #1F2329 |
| 네 번째 그룹 | #FEE3E2 | #D25D5A | #1F2329 |
| 강조/머리글 | #1F2329 | #1F2329 | #FFFFFF |
| 연결선 | -- | -- | #BBBFC4 |

### 비즈니스

| 역할 | fillColor | borderColor | textColor |
|------|-----------|-------------|-----------|
| 영역 배경 | #EDF2F7 | #4A6FA5 | #1A202C |
| 그룹 제목 | #D4E0ED | #4A6FA5 | #1A202C |
| 콘텐츠 노드 | #FFFFFF | #718BAE | #1A202C |
| 두 번째 그룹 | #E8EDF3 | #5A7B9A | #1A202C |
| 세 번째 그룹 | #F0F0F0 | #8895A7 | #1A202C |
| 강조/머리글 | #2D4A7A | #2D4A7A | #FFFFFF |
| 연결선 | -- | -- | #718BAE |

### 테크

| 역할 | fillColor | borderColor | textColor |
|------|-----------|-------------|-----------|
| 캔버스/영역 배경 | #0F172A | #1E293B | #E2E8F0 |
| 그룹 제목 | #1E293B | #3B82F6 | #E2E8F0 |
| 콘텐츠 노드 | #1E293B | #334155 | #E2E8F0 |
| 두 번째 그룹 | #1E293B | #8B5CF6 | #E2E8F0 |
| 세 번째 그룹 | #1E293B | #10B981 | #E2E8F0 |
| 강조 | #2563EB | #3B82F6 | #FFFFFF |
| 연결선 | -- | -- | #475569 |

### 프레시

| 역할 | fillColor | borderColor | textColor |
|------|-----------|-------------|-----------|
| 영역 배경 | #F0FDF4 | #86EFAC | #14532D |
| 그룹 제목 | #DCFCE7 | #4ADE80 | #14532D |
| 콘텐츠 노드 | #FFFFFF | #86EFAC | #14532D |
| 두 번째 그룹 | #ECFDF5 | #6EE7B7 | #14532D |
| 세 번째 그룹 | #F0FDFA | #5EEAD4 | #134E4A |
| 강조 | #16A34A | #16A34A | #FFFFFF |
| 연결선 | -- | -- | #86EFAC |

### 미니멀

| 역할 | fillColor | borderColor | textColor |
|------|-----------|-------------|-----------|
| 영역 배경 | #F8F9FA | #DEE2E6 | #212529 |
| 그룹 제목 | #E9ECEF | #ADB5BD | #212529 |
| 콘텐츠 노드 | #FFFFFF | #CED4DA | #212529 |
| 두 번째 그룹 | #F1F3F5 | #868E96 | #212529 |
| 세 번째 그룹 | #F8F9FA | #ADB5BD | #212529 |
| 강조/머리글 | #495057 | #495057 | #FFFFFF |
| 연결선 | -- | -- | #ADB5BD |

---

## 요소별 그리는 법

> 아래 예시는 클래식 팔레트를 사용한다. 다른 팔레트를 골랐다면 해당 색만 바꾸고 구조는 그대로 둔다.

### 차트 제목

읽는 사람에게 "이 그림이 무엇을 말하는지" 알려 준다. 큰 짙은 색 글자, 가운데 정렬.

```json
{ "type": "text", "fontSize": 24, "textColor": "#1F2329", "textAlign": "center" }
```

### 영역 배경

관련 내용을 한데 묶어 "이것들은 같은 큰 범주"라고 알려 준다. 옅은 색을 fillColor로, 대응하는 짙은 색을 borderColor로 쓴다. 안에는 흰색 노드를 둔다.

```json
{ "fillColor": "#F0F4FC", "borderColor": "#5178C6", "borderWidth": 2, "borderRadius": 8, "padding": 20 }
```

### 영역 라벨

영역에 이름을 붙인다. 독립 text 노드를 쓰고, frame의 `title` 속성은 쓰지 않는다(아주 작은 제목 표시줄로 렌더링됨).

**모든 영역 라벨은 짙은 글자색 `#1F2329`로 통일**하고 라벨마다 다른 색을 주지 않는다 — 색 구분은 계층 컨테이너의 배경과 테두리로 드러내고, 라벨 글자색은 일관되게 유지한다.

```json
{ "type": "text", "width": 180, "height": "fit-content", "text": "Access layer", "fontSize": 20, "textColor": "#1F2329", "textAlign": "right" }
```

### 그룹 제목

읽는 사람에게 "이 하위 그룹의 이름"을 알려 준다. 팔레트 색 채움 + 같은 계열의 짙은 테두리.

```json
{ "fillColor": "#EAE2FE", "borderColor": "#8569CB", "borderWidth": 2, "borderRadius": 8, "fontSize": 14, "textColor": "#1F2329" }
```

### 콘텐츠 노드

구체적인 정보 항목. 흰색 채움, 테두리 색은 속한 그룹을 따른다.

```json
{ "fillColor": "#FFFFFF", "borderColor": "#5178C6", "borderWidth": 2, "borderRadius": 8, "fontSize": 14, "textColor": "#1F2329" }
```

흰색 노드의 borderColor는 속한 그룹에 따라 정한다:
```
파랑 그룹 소속: fillColor="#FFFFFF"  borderColor="#5178C6"  borderWidth=2
보라 그룹 소속: fillColor="#FFFFFF"  borderColor="#8569CB"  borderWidth=2
독립 노드:     fillColor="#FFFFFF"  borderColor="#DEE0E3"  borderWidth=2
```
(참고: 위는 클래식 팔레트 값이며, 다른 팔레트에서는 해당 borderColor로 바꾼다)

### 표 머리글

읽는 사람에게 "이 열/행이 어떤 차원인지" 알려 준다. 짙은 채움 + 흰 글자.

```json
{ "fillColor": "#1F2329", "borderColor": "#1F2329", "borderWidth": 2, "borderRadius": 0, "fontSize": 15, "textColor": "#FFFFFF", "textAlign": "center" }
```

### 아이콘 컴포넌트

icon + text 조합 카드. icon의 `color`는 속한 그룹의 borderColor를 따라 다른 노드와 시각적으로 일치시킨다.

```json
{
  "type": "frame", "layout": "vertical", "gap": 4, "padding": 12,
  "alignItems": "center", "fillColor": "#FFFFFF", "borderColor": "#5178C6", "borderWidth": 2, "borderRadius": 8,
  "children": [
    { "type": "icon", "name": "server", "width": 36, "height": 36, "color": "#5178C6" },
    { "type": "text", "width": "fit-content", "height": "fit-content", "text": "애플리케이션 서버", "fontSize": 12 }
  ]
}
```

icon color는 맥락에 맞는 색을 골라야 한다. 예: 속한 그룹의 borderColor 사용

### textColor 규칙

```
- 본문: #1F2329(짙은 색, 흰 바탕/옅은 바탕에서 선명)
- 보조 설명: #646A73(약하게, 주목을 빼앗지 않음)
- 짙은 바탕 위: #FFFFFF(반전색, 또렷이 읽힘)
(위는 클래식 팔레트 값이며, 다른 팔레트는 해당 textColor 열 참조)
```

### 보조 설명

보충 정보로, 주인공의 주목도를 빼앗지 않는다. 작은 회색 글자.

```json
{ "fontSize": 13, "textColor": "#646A73" }
```

### 연결선

요소 사이의 관계나 흐름을 표현한다. 팔레트의 연결선 색을 사용한다.

```json
{ "lineColor": "#BBBFC4", "lineWidth": 2 }
```

### 레이아웃 컨테이너

순수하게 배치에만 쓰는 frame으로, 읽는 사람에게는 보이지 않는다. fillColor, borderColor를 설정하지 않는다.

```json
{ "type": "frame", "layout": "vertical", "gap": 28, "padding": 32 }
```

### 그룹 컨테이너

점선 상자로 노드 묶음을 두르며, 영역 배경보다 가볍다.

```json
{ "borderColor": "#DEE0E3", "borderWidth": 2, "borderDash": "dashed", "borderRadius": 8 }
```

---

## 흔한 오류

잘못: 노드마다 다른 색 -> 읽는 사람이 무엇이 한 그룹인지 구분 못 함
```json
{ "fillColor": "#8569CB" }, { "fillColor": "#5178C6" }, { "fillColor": "#509863" }
```
올바름: 같은 그룹의 노드는 시각적으로 일치 -> 관계가 한눈에 보임
```json
{ "fillColor": "#FFFFFF", "borderColor": "#8569CB" }, { "fillColor": "#FFFFFF", "borderColor": "#8569CB" }
```

잘못: 안팎 모두 진한 색 -> 읽는 사람이 어디부터 볼지 모름
```json
{ "type": "frame", "fillColor": "#5178C6", "children": [{ "fillColor": "#8569CB" }] }
```
올바름: 바깥은 옅게 안은 흰색 -> 구조를 먼저 보고 세부를 봄
```json
{ "type": "frame", "fillColor": "#F0F4FC", "children": [{ "fillColor": "#FFFFFF", "borderColor": "#5178C6" }] }
```

잘못: 연결선을 노드와 같은 유색으로 -> 노드 색과 주목도를 다툼
```json
{ "connector": { "lineColor": "#5178C6" } }
```
올바름: 연결선은 팔레트의 연결선 색 -> 노드를 돋보이게 함
```json
{ "connector": { "lineColor": "#BBBFC4" } }
```

잘못: 노드에 테두리 없음 -> 배경에 녹아들어 경계가 안 보임
```json
{ "fillColor": "#FFFFFF" }
```
올바름: 노드에 테두리 있음 -> 경계가 선명
```json
{ "fillColor": "#FFFFFF", "borderColor": "#DEE0E3", "borderWidth": 2 }
```

잘못: 그림 전체가 흑백·회색이라 색 구분 없음 -> 그룹을 빨리 식별할 수 없음
```json
{ "fillColor": "#FFFFFF", "borderColor": "#DEE0E3" }
```
올바름: 그룹마다 다른 색 -> 구조가 한눈에 보임(파랑 그룹 + 보라 그룹)
```json
{ "fillColor": "#F0F4FC", "borderColor": "#5178C6" }
{ "fillColor": "#EAE2FE", "borderColor": "#8569CB" }
```

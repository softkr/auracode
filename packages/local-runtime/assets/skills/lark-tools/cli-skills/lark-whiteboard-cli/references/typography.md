# 타이포그래피 규칙

## 글꼴 크기 계층표

| 계층 | 글꼴 크기 | 용도 | 정렬 |
|------|------|------|------|
| H1 | 24-28 | 차트 제목(그림당 하나) | center |
| H2 | 18-20 | 영역/계층 라벨 | right(측면 라벨) 또는 center(상단 라벨) |
| H3 | 15-16 | 그룹 제목, 카드 제목 | center 또는 left |
| Body | 14 | 본문, 노드 글자 | center(짧은 라벨) 또는 left(긴 글) |
| Caption | 13 | 보조 설명, 주석 | left |

규칙:
- 한 그림에서 글꼴 크기 계층은 3개를 넘지 않는다
- 같은 수준의 노드는 fontSize가 완전히 같아야 한다
- 인접 계층의 글꼴 크기 차이 >= 4px

---

## 정렬 규칙

Shape 노드는 기본적으로 `textAlign: 'center'` + `verticalAlign: 'middle'`이다(CSS와 반대). 왼쪽 정렬이 필요하면 명시해야 한다.

| 콘텐츠 유형 | 정렬 방식 |
|---------|---------|
| 짧은 글(<=15자) | center |
| 긴 글(>15자) | left |
| 측면 라벨(계층명, 영역명) | right |
| 차트 제목 | center |
| 여러 줄 설명/단락 | left |

---

## 차트 제목

독립 text 노드를 쓰고, frame의 `title` 속성은 쓰지 않는다.

- Flex 레이아웃: 가장 바깥 frame의 첫 번째 child에 두고 `width: "fill-container"`
- 절대 위치: width를 차트 전체 너비로 설정, `textAlign: "center"`

---

## 제목과 설명은 두 노드로 분리

카드 하나에 이름과 설명을 함께 보여 줄 때는 frame으로 text 노드 두 개를 감싸고, 한 shape에 몰아넣지 않는다:

```json
{
  "type": "frame", "layout": "vertical", "gap": 4, "padding": 12,
  "width": "fill-container", "height": "fit-content",
  "borderWidth": 2, "borderRadius": 8,
  "children": [
    { "type": "text", "width": "fill-container", "height": "fit-content",
      "text": "사용자 서비스", "fontSize": 16 },
    { "type": "text", "width": "fill-container", "height": "fit-content",
      "text": "가입, 로그인, 개인정보 관리 처리", "fontSize": 13 }
  ]
}
```

---

## 아이콘+글자 조합

icon + text를 세로로 배열할 때: icon 너비·높이 36-48px, 아래 글자 fontSize 12-13, 바깥 frame gap 4-8. icon이 글자보다 2-3배 클 때 시각 비율이 가장 좋다.

---

## 크기 규칙

글자가 있는 노드의 `height`는 반드시 `'fit-content'`를 쓴다. 높이를 고정하면 글자가 잘린다.

모든 노드는 `width`와 `height`를 명시해야 한다.

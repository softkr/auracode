# 마일스톤 타임라인 (Milestone)

## Content 제약

- 노드 4-8개
- 노드마다: 제목 + 날짜 + 선택적 설명
- 시간은 왼쪽에서 오른쪽으로 증가

## Layout 선택

두 가지 방식 중 필요에 따라 선택:

1. **가로 타임라인**: horizontal frame, 노드 균등 분할
2. **위아래 교차**: 절대 위치, 노드를 시간 축 위아래에 번갈아 배치(노드가 많을 때 더 촘촘함)

## 구조적 특징

- **제목 가운데**: 상단에 차트 제목 배치
- **연도/시간 축 띠**: 화살표 모양 색 블록에 연도를 담고, 시간 순으로 왼쪽에서 오른쪽으로 증가
- **마일스톤 카드**: 아래의 점선 둥근 카드에 제목과 설명을 담음
- **엄격한 정렬**: 연도 띠와 해당 카드의 너비가 같고 좌우 정렬
- **글자 층위**: 굵은 제목이 위, 더 작고 옅은 설명 글이 아래, 가운데 정렬

## Layout 규칙

- 절대 위치 위주(`layout: "none"`), 노드 위치가 시간 순서의 의미를 담음
- 먼저 마일스톤 수를 정하고 등간격 x좌표 수열을 계산
- 시간 축은 connector로 모든 노드를 관통
- 노드와 시간 축은 짧은 세로선으로 연결
- 노드 간 가로 간격 일정
- 연도 띠 너비 = 카드 너비, 세로 간격 통일
- 제목과 연도 영역 사이에 충분한 여백 확보

## 골격 예시

```json
{
  "version": 2,
  "nodes": [
    {
      "type": "frame",
      "x": 0, "y": 0,
      "width": 1200, "height": 360,
      "layout": "none",
      "children": [
        {
          "type": "text",
          "x": 300, "y": 12,
          "width": 600, "height": "fit-content",
          "text": [{ "content": "{{CHART_TITLE}}", "bold": true, "fontSize": 24 }],
          "textAlign": "center"
        },

        {
          "type": "svg",
          "x": 50, "y": 56,
          "width": 190, "height": 36,
          "svg": {
            "code": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 190 36\"><polygon points=\"0,0 170,0 190,18 170,36 0,36\"/></svg>"
          }
        },
        {
          "type": "text",
          "x": 50, "y": 64,
          "width": 190, "height": "fit-content",
          "text": "{{DATE_1}}",
          "textAlign": "center"
        },
        {
          "type": "rect",
          "x": 50, "y": 132,
          "width": 190, "height": 120,
          "borderDash": "dashed",
          "borderRadius": 8
        },
        {
          "type": "text",
          "x": 50, "y": 150,
          "width": 190, "height": "fit-content",
          "text": [{ "content": "{{MILESTONE_1_TITLE}}", "bold": true, "fontSize": 16 }],
          "textAlign": "center"
        },
        {
          "type": "text",
          "x": 50, "y": 180,
          "width": 190, "height": "fit-content",
          "text": "{{MILESTONE_1_DESC}}",
          "fontSize": 13,
          "textAlign": "center"
        },

        {
          "type": "svg",
          "x": 290, "y": 56,
          "width": 190, "height": 36,
          "svg": {
            "code": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 190 36\"><polygon points=\"0,0 170,0 190,18 170,36 0,36\"/></svg>"
          }
        },
        {
          "type": "text",
          "x": 290, "y": 64,
          "width": 190, "height": "fit-content",
          "text": "{{DATE_2}}",
          "textAlign": "center"
        },
        {
          "type": "rect",
          "x": 290, "y": 132,
          "width": 190, "height": 120,
          "borderDash": "dashed",
          "borderRadius": 8
        },
        {
          "type": "text",
          "x": 290, "y": 150,
          "width": 190, "height": "fit-content",
          "text": [{ "content": "{{MILESTONE_2_TITLE}}", "bold": true, "fontSize": 16 }],
          "textAlign": "center"
        },
        {
          "type": "text",
          "x": 290, "y": 180,
          "width": 190, "height": "fit-content",
          "text": "{{MILESTONE_2_DESC}}",
          "fontSize": 13,
          "textAlign": "center"
        }
      ]
    }
  ]
}
```

## 함정

- **노드가 너무 많아 혼잡**: 노드가 6개를 넘으면 위아래 교차 배치나 캔버스 너비 확대를 검토
- **오른쪽 노드가 시간 축 끝과 겹침**: 마지막 노드의 x + width가 캔버스 경계를 넘지 않게 함
- **연도 띠와 카드가 어긋남**: 연도 띠와 카드의 x, width는 완전히 같아야 함

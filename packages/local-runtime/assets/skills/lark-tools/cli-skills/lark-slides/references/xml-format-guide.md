# XML 형식 가이드

이 문서는 [slides_xml_schema_definition.xml](slides_xml_schema_definition.xml)을 바탕으로 정리한 것으로, Lark Slides XML Schema(SML 2.0)의 핵심 구조와 자주 쓰는 작성법을 설명한다.

## 기본 구조

```xml
<?xml version="1.0" encoding="UTF-8"?>
<presentation xmlns="http://www.larkoffice.com/sml/2.0" width="960" height="540">
  <title>프레젠테이션 제목</title>
  <slide>
    <style>
      <fill>
        <fillColor color="rgb(245, 245, 245)"/>
      </fill>
    </style>
    <data>
      <shape type="text" topLeftX="80" topLeftY="80" width="800" height="120">
        <content textType="title">
          <p>메인 제목</p>
        </content>
      </shape>
    </data>
    <note>
      <content textType="body">
        <p>발표자 노트입니다.</p>
      </content>
    </note>
  </slide>
</presentation>
```

## 루트 요소

### `<presentation>`

프로토콜 표준 작성법은 네임스페이스 `http://www.larkoffice.com/sml/2.0`을 포함해야 한다. 현재 서버 구현은 `xmlns`가 없는 입력도 받아들일 수 있지만, 프로토콜이 보장하지는 않는다.

**속성:**

| 속성 | 타입 | 필수 | 설명 |
|------|------|------|------|
| `width` | positiveInteger | 예 | 프레젠테이션 너비. 예: `960` |
| `height` | positiveInteger | 예 | 프레젠테이션 높이. 예: `540` |
| `id` | string | 아니요 | 프레젠테이션 식별자 |

**하위 요소:**

| 요소 | 필수 | 설명 |
|------|------|------|
| `<title>` | 아니요 | 프레젠테이션 제목 |
| `<theme>` | 아니요 | 전역 테마 |
| `<slide>` | 예 | 슬라이드 페이지, 최소 1장, 최대 100장 |

## 테마

### `<theme>`

`<theme>`은 현재 두 부분으로 구성된다:

- `<background>`: 프레젠테이션 수준의 배경 채우기
- `<textStyles>`: 테마 텍스트 스타일 모음

`<textStyles>` 아래에 둘 수 있는 하위 요소:

- `<title>`
- `<headline>`
- `<sub-headline>`
- `<body>`
- `<caption>`

이 요소들은 테마의 기본 스타일을 정의하며 페이지 구조가 아니다. 자주 쓰는 속성:

| 속성 | 설명 |
|------|------|
| `fontFamily` | 글꼴 |
| `fontSize` | 글꼴 크기 |
| `fontColor` | 글꼴 색상 |

## 슬라이드 요소

### `<slide>`

슬라이드 한 장의 구조는 비교적 엄격하다.

**속성:**

| 속성 | 타입 | 필수 | 설명 |
|------|------|------|------|
| `id` | string | 아니요 | 슬라이드 식별자 |

**직속 하위 요소는 다음뿐이다:**

| 요소 | 필수 | 설명 |
|------|------|------|
| `<style>` | 아니요 | 페이지 스타일 |
| `<data>` | 아니요 | 페이지 요소 컨테이너 |
| `<note>` | 아니요 | 발표자 노트 |

즉 `<title>`, `<headline>`, `<body>`, `<caption>`은 `<slide>` 바로 아래에 둘 수 없다.

## 텍스트 콘텐츠 모델

### `<content>`

실제 페이지 텍스트는 보통 `<content>`로 표현하며, 흔한 위치는 다음과 같다:

- `shape` 내부
- `table/td` 내부
- `note` 내부

**자주 쓰는 속성:**

| 속성 | 설명 |
|------|------|
| `textType` | `title` / `headline` / `sub-headline` / `body` / `caption` |
| `verticalAlign` | 세로 정렬 |
| `textAlign` | 가로 정렬 |
| `lineSpacing` | 줄 간격 |
| `fontSize` | 글꼴 크기 |
| `fontFamily` | 글꼴 |
| `color` | 글꼴 색상 |
| `bold` / `italic` / `underline` / `strikethrough` | 콘텐츠 수준 스타일 |
| `wrap` | 자동 줄 바꿈 여부 |

**포함할 수 있는 하위 요소:**

- `<p>`
- `<ul>`
- `<ol>`

### `<p>`

`<p>`는 단락 요소로, 일반 텍스트와 인라인 태그를 섞어 쓸 수 있다:

- `<br/>`
- `<strong>`
- `<em>`
- `<u>`
- `<span>`
- `<del>`
- `<a>`
- `<shadow>`
- `<outline>`

예시:

```xml
<content textType="body" textAlign="left">
  <p>일반 텍스트 <strong>굵게</strong> <em>기울임</em> <a href="https://example.com">링크</a></p>
  <ul>
    <li><p>목록 항목 1</p></li>
    <li><p>목록 항목 2</p></li>
  </ul>
</content>
```

## 자주 쓰는 페이지 요소

모든 페이지 요소는 `<data>` 안에 둔다.

### `<shape>`

`shape`은 일반 도형뿐 아니라 텍스트 상자도 나타낼 수 있다. 텍스트 상자에는 `type="text"` 사용을 권장한다.

```xml
<shape type="text" topLeftX="80" topLeftY="80" width="800" height="120">
  <content textType="title">
    <p>메인 제목</p>
  </content>
</shape>
```

```xml
<shape type="rect" topLeftX="700" topLeftY="120" width="180" height="120">
  <fill>
    <fillColor color="rgba(100, 149, 237, 0.25)"/>
  </fill>
  <border color="rgb(100, 149, 237)" width="2"/>
</shape>
```

**속성:**

| 속성 | 필수 | 설명 |
|------|------|------|
| `type` | 예 | 도형 유형, `text`는 텍스트 상자 |
| `topLeftX` | 예 | 왼쪽 위 X좌표 |
| `topLeftY` | 예 | 왼쪽 위 Y좌표 |
| `width` | 예 | 너비 |
| `height` | 예 | 높이 |
| `rotation` | 아니요 | 회전 각도 |
| `flipX` / `flipY` | 아니요 | 뒤집기 |
| `alpha` | 아니요 | 불투명도 |

**선택 하위 요소:**

- `<fill>`
- `<border>`
- `<reflection>`
- `<shadow>`
- `<content>`

### `<line>`

```xml
<line startX="100" startY="200" endX="420" endY="200">
  <border color="rgb(43, 47, 54)" width="2"/>
</line>
```

`line`은 `startX` / `startY` / `endX` / `endY`를 사용하며, `x1` / `y1` / `x2` / `y2`가 아니다.

### `<img>`

```xml
<img src="file_token_or_url" topLeftX="100" topLeftY="220" width="320" height="180"/>
```

`img`는 `topLeftX` / `topLeftY`를 사용하며, `x` / `y`가 아니다.

`src`는 두 가지 값만 받는다:

| `src` 형식 | 설명 |
|---|---|
| `file_token`(예: `boxcnXXXXXXXXXXXXXXXXXXXXXX`) | `slides +media-upload`로 업로드한 뒤 반환되는 token |
| `@<로컬 경로>`(예: `@./assets/chart.png`) | **`slides +create --slides`에서만 사용 가능**: CLI가 해당 파일을 자동 업로드하고 file_token으로 치환한다 |

> **http(s) 외부 링크 URL 사용 금지**: Lark slides 렌더링 쪽은 외부 링크 이미지를 프록시하지 않으므로, `src="https://..."`는 PPT에서 보통 깨진 이미지로 표시된다. 웹 이미지를 쓰려면 먼저 `curl` 등으로 CWD 안에 내려받은 다음 업로드 절차를 거쳐 `file_token`을 받아야 한다.

로컬 이미지를 넣는 두 가지 방법:

- **이미지가 있는 PPT 새로 만들기**: `+create --slides`에 `src="@./pic.png"`를 바로 쓰면, CLI가 빈 PPT를 만든 뒤 slides를 추가하기 전에 자동 업로드하고 token으로 치환한다
- **기존 PPT에 이미지가 있는 새 페이지 추가**: 먼저 `slides +media-upload --file ./pic.png --presentation $PID`로 token을 받은 다음, 그 token을 `xml_presentation.slide create`의 XML에 넣는다

### `<icon>`

```xml
<icon iconType="iconpark/Base/setting.svg" topLeftX="440" topLeftY="220" width="32" height="32"/>
```

### `<table>`

표 구조는 다음과 같다:

- `<table>`
- `<colgroup>` / `<tr>`
- `<tr>` 안에는 `<td>`
- `<td>` 안에는 `<content>`를 둘 수 있음

### `<chart>`

차트 요소에는 최소한 다음이 있어야 한다:

- `<chartPlotArea>`
- `<chartData>`

추가로 다음을 포함할 수도 있다:

- `<chartTitle>`
- `<chartSubTitle>`
- `<chartStyle>`
- `<chartLegend>`
- `<chartTooltip>`

차트 XML을 작성할 때는 XSD를 기준으로 삼고, 더 단순화한 chart DSL을 임의로 만들지 않는 것을 권장한다.

## 스타일 요소

### `<fill>`

```xml
<fill>
  <fillColor color="rgb(100, 149, 237)"/>
</fill>
```

### `<border>`

```xml
<border color="rgb(0, 0, 0)" width="2" dashArray="solid"/>
```

### 색상 형식

```xml
<fillColor color="rgb(255, 0, 0)"/>
<fillColor color="rgba(255, 0, 0, 0.5)"/>
<fillColor color="linear-gradient(90deg, rgb(255,0,0) 0%, rgb(0,0,255) 100%)"/>
<fillColor color="radial-gradient(circle at 50% 50%, rgb(255,0,0) 0%, rgb(0,0,255) 100%)"/>
```

## 발표자 노트

### `<note>`

```xml
<note>
  <content textType="body">
    <p>발표자 노트 내용입니다.</p>
  </content>
</note>
```

## 전체 예시

```xml
<?xml version="1.0" encoding="UTF-8"?>
<presentation xmlns="http://www.larkoffice.com/sml/2.0" width="960" height="540">
  <title>분기 보고서</title>
  <theme>
    <textStyles>
      <title fontFamily="思源黑体" fontSize="54" fontColor="rgba(0, 0, 0, 1)"/>
      <body fontFamily="思源黑体" fontSize="18" fontColor="rgba(43, 47, 54, 1)"/>
    </textStyles>
  </theme>
  <slide>
    <style>
      <fill>
        <fillColor color="rgb(245, 245, 245)"/>
      </fill>
    </style>
    <data>
      <shape type="text" topLeftX="80" topLeftY="72" width="760" height="100">
        <content textType="title">
          <p>2024년 1분기 보고서</p>
        </content>
      </shape>
      <shape type="text" topLeftX="80" topLeftY="200" width="520" height="180">
        <content textType="body">
          <p>핵심 지표</p>
          <ul>
            <li><p>사용자 성장: +25%</p></li>
            <li><p>매출 성장: +30%</p></li>
            <li><p>시장 점유율: 15%</p></li>
          </ul>
        </content>
      </shape>
      <shape type="rect" topLeftX="660" topLeftY="180" width="180" height="140">
        <fill>
          <fillColor color="rgba(100, 149, 237, 0.25)"/>
        </fill>
        <border color="rgb(100, 149, 237)" width="2"/>
      </shape>
    </data>
    <note>
      <content textType="body">
        <p>성장률을 설명할 때 표본 범위를 덧붙인다.</p>
      </content>
    </note>
  </slide>
</presentation>
```

## 모범 사례

1. 항상 네임스페이스 `xmlns="http://www.larkoffice.com/sml/2.0"`을 포함한다
2. 페이지 텍스트는 `shape type="text"` + `content`로 표현한다
3. `topLeftX` / `topLeftY`, `startX` / `startY` 등 schema에 정의된 속성 이름을 사용한다
4. `rgb` / `rgba` 색상 형식을 우선 사용한다
5. 특수 문자는 XML 규칙에 따라 이스케이프한다
6. 표준 16:9 페이지에는 `width="960"`과 `height="540"`을 권장한다

## 참조 문서

- [xml-schema-quick-ref.md](xml-schema-quick-ref.md)
- [slides_xml_schema_definition.xml](slides_xml_schema_definition.xml)
- [examples.md](examples.md)
- [slides_demo.xml](slides_demo.xml)

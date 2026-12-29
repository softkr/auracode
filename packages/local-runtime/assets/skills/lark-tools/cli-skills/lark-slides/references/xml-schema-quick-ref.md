# XML Schema 빠른 참조

이 문서는 [slides_xml_schema_definition.xml](slides_xml_schema_definition.xml)의 요약판이다. 두 문서가 다르면 XSD 원문을 따른다.

## 가장 중요한 규칙

1. 프로토콜 표준 작성법은 `<presentation xmlns="http://www.larkoffice.com/sml/2.0">`을 사용한다. 현재 서버 구현은 `xmlns`가 없는 입력도 받아들일 수 있지만, 프로토콜이 보장하지는 않는다
2. `<presentation>`의 직속 하위 요소는 `<title>`, `<theme>`, `<slide>`뿐이다
3. `<slide>`의 직속 하위 요소는 `<style>`, `<data>`, `<note>`뿐이다
4. 페이지의 텍스트는 보통 `<content>`로 표현하며, `<title>`, `<body>`를 `<slide>` 아래에 바로 두지 않는다

## 최소 동작 예시

```xml
<?xml version="1.0" encoding="UTF-8"?>
<presentation xmlns="http://www.larkoffice.com/sml/2.0" width="960" height="540">
  <slide>
    <data>
      <shape type="text" topLeftX="80" topLeftY="80" width="800" height="120">
        <content textType="title">
          <p>제목</p>
        </content>
      </shape>
    </data>
  </slide>
</presentation>
```

## presentation 루트 요소

| 속성 | 필수 | 설명 |
|------|------|------|
| `width` | 예 | 프레젠테이션 너비, 양의 정수 |
| `height` | 예 | 프레젠테이션 높이, 양의 정수 |
| `id` | 아니요 | 프레젠테이션 식별자 |

**하위 요소:** `<title>?`, `<theme>?`, `<slide>+`

## slide 요소

| 속성 | 필수 | 설명 |
|------|------|------|
| `id` | 아니요 | 슬라이드 식별자 |

**하위 요소:**
- `<style>?` - 페이지 스타일, 현재는 `<fill>`을 둘 수 있음
- `<data>?` - 페이지 요소 컨테이너, `shape`, `line`, `polyline`, `img`, `table`, `icon`, `chart`, `undefined`를 둘 수 있음
- `<note>?` - 발표자 노트, 내부에 `<content>`를 둘 수 있음

## theme과 텍스트 유형

XSD의 `title`, `headline`, `sub-headline`, `body`, `caption`은 주로 다음 위치에 나타난다:

- `<theme><textStyles>...</textStyles></theme>` 안에서 테마 텍스트 스타일로
- `<content textType="...">` 안에서 콘텐츠의 텍스트 유형으로

`textStyles`의 schema 기본값은 다음과 같다:

| textType | 기본 글꼴 크기 |
|----------|----------|
| `title` | 54 |
| `headline` | 38 |
| `sub-headline` | 32 |
| `body` | 16 |
| `caption` | 12 |

## content 콘텐츠 모델

`<content>`는 `shape`, `table/td`, `note`에 올 수 있으며, 자주 쓰는 속성은 다음과 같다:

| 속성 | 설명 |
|------|------|
| `textType` | `title` / `headline` / `sub-headline` / `body` / `caption` |
| `textAlign` | 텍스트 정렬 방식 |
| `lineSpacing` | 줄 간격, schema 기본값 `multiple:1.5` |
| `fontSize` | 글꼴 크기 |
| `fontFamily` | 글꼴 |
| `color` | 글꼴 색상 |
| `bold` / `italic` / `underline` / `strikethrough` | 텍스트 스타일 |

`<content>`의 하위 요소는 다음만 가능하다:

- `<p>`
- `<ul>`
- `<ol>`

### content 예시

```xml
<content textType="body" textAlign="left">
  <p>본문 내용 <strong>굵게</strong> <em>기울임</em> <a href="https://example.com">링크</a></p>
  <ul>
    <li><p>목록 항목 1</p></li>
    <li><p>목록 항목 2</p></li>
  </ul>
</content>
```

## data의 자주 쓰는 요소

### shape

```xml
<shape type="rect" topLeftX="120" topLeftY="120" width="240" height="120">
  <fill>
    <fillColor color="rgb(100, 149, 237)"/>
  </fill>
  <border color="rgb(0, 0, 0)" width="2"/>
</shape>
```

| 속성 | 필수 | 설명 |
|------|------|------|
| `type` | 예 | 도형 유형, `text`는 텍스트 상자 |
| `topLeftX` | 예 | 왼쪽 위 X좌표 |
| `topLeftY` | 예 | 왼쪽 위 Y좌표 |
| `width` | 예 | 너비 |
| `height` | 예 | 높이 |
| `rotation` | 아니요 | 회전 각도 |

### line

```xml
<line startX="120" startY="120" endX="420" endY="120">
  <border color="rgb(43, 47, 54)" width="2"/>
</line>
```

### img

```xml
<img src="file_token_or_url" topLeftX="80" topLeftY="120" width="320" height="180"/>
```

`src`는 `slides +media-upload`가 반환한 `file_token` 또는 `@<로컬 경로>` 플레이스홀더(`+create --slides`에서만 자동 업로드 후 치환)만 지원한다. **http(s) 외부 링크 URL 사용 금지**: Lark slides 렌더링 쪽은 외부 링크 이미지를 프록시하지 않아, 외부 링크 src는 PPT에서 보통 표시되지 않는다. 로컬 이미지는 [lark-slides-create.md](lark-slides-create.md#로컬-이미지-path-자리표시자) / [lark-slides-media-upload.md](lark-slides-media-upload.md)를 참조한다.

> **주의**: `width`/`height`는 **자른 후**의 표시 크기다. 비율이 원본과 다르면 자동으로 잘리며(속성으로 끌 수 없음), 잘리지 않게 하려면 `width:height`를 원본 비율에 맞춘다.

### icon

```xml
<icon iconType="iconpark/Base/setting.svg" topLeftX="80" topLeftY="120" width="32" height="32"/>
```

## 색상과 스타일

### fill

```xml
<fill>
  <fillColor color="rgb(255, 0, 0)"/>
</fill>
```

### border

```xml
<border color="rgb(43, 47, 54)" width="2" dashArray="solid"/>
```

### 색상 형식

```xml
<fillColor color="rgb(255, 0, 0)"/>
<fillColor color="rgba(255, 0, 0, 0.5)"/>
<fillColor color="linear-gradient(90deg, rgb(255,0,0) 0%, rgb(0,0,255) 100%)"/>
<fillColor color="radial-gradient(circle at 50% 50%, rgb(255,0,0) 0%, rgb(0,0,255) 100%)"/>
```

> **주의**: 그라데이션은 반드시 `rgba()` 형식과 백분율 정지점을 사용해야 한다. 예: `linear-gradient(135deg,rgba(30,60,114,1) 0%,rgba(59,130,246,1) 100%)`. `rgb()`를 쓰거나 정지점을 생략하면 서버가 흰색으로 되돌린다. 이 규칙은 페이지 배경과 shape fill 모두에 적용된다.

### 페이지 배경

```xml
<!-- 단색 배경 -->
<slide>
  <style>
    <fill>
      <fillColor color="rgb(245, 245, 245)"/>
    </fill>
  </style>
</slide>

<!-- 그라데이션 배경(반드시 rgba + 백분율 정지점 사용) -->
<slide>
  <style>
    <fill>
      <fillColor color="linear-gradient(135deg,rgba(30,60,114,1) 0%,rgba(59,130,246,1) 100%)"/>
    </fill>
  </style>
</slide>
```

## 노트 예시

```xml
<note>
  <content textType="body">
    <p>발표자 노트입니다.</p>
  </content>
</note>
```

## 상세 참조

- [slides_xml_schema_definition.xml](slides_xml_schema_definition.xml)
- [xml-format-guide.md](xml-format-guide.md)
- [examples.md](examples.md)
- [slides_demo.xml](slides_demo.xml)

## Schema 버전 정보

- **버전**: 2.0.0
- **네임스페이스**: http://www.larkoffice.com/sml/2.0
- **배포일**: 2025-11-03

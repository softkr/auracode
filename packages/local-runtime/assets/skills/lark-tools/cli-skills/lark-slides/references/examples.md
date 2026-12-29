# 전체 작업 예시

이 문서는 CLI schema와 일치하는 호출 예시를 제공하며, XML 내용은 모두 [slides_xml_schema_definition.xml](slides_xml_schema_definition.xml)을 따른다.

> **중요**: PPT를 만들 때는 `slides +create`를 우선 사용하고, 실제 페이지 내용은 `xml_presentation.slide.create`로 하나씩 추가하세요.

## 목차

- [예시 1: Shortcut으로 빈 프레젠테이션 생성](#예시-1-shortcut으로-빈-프레젠테이션-생성)
- [예시 2: 생성 후 첫 페이지 추가](#예시-2-생성-후-첫-페이지-추가)
- [예시 3: XML 내용 읽기](#예시-3-xml-내용-읽기)
- [예시 4: 지정한 페이지 앞에 새 슬라이드 삽입](#예시-4-지정한-페이지-앞에-새-슬라이드-삽입)
- [예시 5: 슬라이드 삭제](#예시-5-슬라이드-삭제)
- [예시 6: 파일에서 XML을 읽어 페이지 추가](#예시-6-파일에서-xml을-읽어-페이지-추가)

## 예시 1: Shortcut으로 빈 프레젠테이션 생성

```bash
lark-cli slides +create --title "프로젝트 보고"
```

예상 반환 구조:

```json
{
  "data": {
    "xml_presentation_id": "slides_example_presentation_id",
    "title": "프로젝트 보고",
    "revision_id": 1
  }
}
```

## 예시 2: 생성 후 첫 페이지 추가

```bash
PRESENTATION_ID=$(lark-cli slides +create --title "분기 회고" | jq -r '.data.xml_presentation_id')

lark-cli slides xml_presentation.slide create --as user --params "{\"xml_presentation_id\":\"$PRESENTATION_ID\"}" --data '{
  "slide": {
    "content": "<slide xmlns=\"http://www.larkoffice.com/sml/2.0\"><style><fill><fillColor color=\"rgb(245, 245, 245)\"/></fill></style><data><shape type=\"text\" topLeftX=\"80\" topLeftY=\"72\" width=\"760\" height=\"90\"><content textType=\"title\"><p>2024 Q3 분기 회고</p></content></shape><shape type=\"text\" topLeftX=\"80\" topLeftY=\"190\" width=\"520\" height=\"220\"><content textType=\"body\"><p>핵심 결론</p><ul><li><p>매출 30% 성장</p></li><li><p>중점 프로젝트 전부 출시</p></li><li><p>사용자 만족도 지속 상승</p></li></ul></content></shape><shape type=\"rect\" topLeftX=\"660\" topLeftY=\"180\" width=\"180\" height=\"140\"><fill><fillColor color=\"rgba(100, 149, 237, 0.25)\"/></fill><border color=\"rgb(100, 149, 237)\" width=\"2\"/></shape></data><note><content textType=\"body\"><p>발표할 때는 결론을 먼저 말하고 데이터를 덧붙인다.</p></content></note></slide>"
  }
}'
```

## 예시 3: XML 내용 읽기

```bash
lark-cli slides xml_presentations get --as user --params '{
  "xml_presentation_id": "slides_example_presentation_id"
}'
```

XML 내용 추출:

```bash
lark-cli slides xml_presentations get --as user --params '{
  "xml_presentation_id": "slides_example_presentation_id"
}' | jq -r '.xml_presentation.content'
```

예상 반환 구조:

```json
{
  "xml_presentation": {
    "presentation_id": "slides_example_presentation_id",
    "revision_id": 3,
    "content": "<presentation xmlns=\"http://www.larkoffice.com/sml/2.0\" height=\"540\" width=\"960\">...</presentation>"
  }
}
```

## 예시 4: 지정한 페이지 앞에 새 슬라이드 삽입

```bash
lark-cli slides xml_presentation.slide create --as user --params '{
  "xml_presentation_id": "slides_example_presentation_id"
}' --data '{
  "slide": {
    "content": "<slide xmlns=\"http://www.larkoffice.com/sml/2.0\"><data><shape type=\"text\" topLeftX=\"80\" topLeftY=\"80\" width=\"800\" height=\"120\"><content textType=\"title\"><p>추가한 페이지</p></content></shape><shape type=\"text\" topLeftX=\"80\" topLeftY=\"200\" width=\"800\" height=\"180\"><content textType=\"body\"><p>추가한 페이지의 본문입니다.</p></content></shape></data></slide>"
  },
  "before_slide_id": "sld_before_target"
}'
```

예상 반환 구조:

```json
{
  "slide_id": "slide_example_id",
  "revision_id": 100
}
```

## 예시 5: 슬라이드 삭제

```bash
lark-cli slides xml_presentation.slide delete --as user --params '{
  "xml_presentation_id": "slides_example_presentation_id",
  "slide_id": "slide_example_id"
}'
```

예상 반환 구조:

```json
{
  "revision_id": 101
}
```

## 예시 6: 파일에서 XML을 읽어 페이지 추가

먼저 `slide.xml`을 준비:

```xml
<slide xmlns="http://www.larkoffice.com/sml/2.0">
  <data>
    <shape type="text" topLeftX="80" topLeftY="80" width="800" height="120">
      <content textType="title">
        <p>파일에서 불러옴</p>
      </content>
    </shape>
  </data>
</slide>
```

먼저 프레젠테이션 생성:

```bash
PRESENTATION_ID=$(lark-cli slides +create --title "파일에서 페이지 추가" | jq -r '.data.xml_presentation_id')
```

다음으로 `jq`로 요청 본문을 조립해 파일에서 페이지 추가:

```bash
lark-cli slides xml_presentation.slide create --as user \
  --params "{\"xml_presentation_id\":\"$PRESENTATION_ID\"}" \
  --data "$(jq -n --arg content "$(cat slide.xml)" '{slide:{content:$content}}')"
```

## 자주 쓰는 처리 요령

### 최신 revision_id 가져오기

```bash
lark-cli slides xml_presentations get --as user --params '{
  "xml_presentation_id": "slides_example_presentation_id"
}' | jq -r '.xml_presentation.revision_id'
```

### 여러 페이지 일괄 삽입

```bash
#!/bin/bash

PRESENTATION_ID="slides_example_presentation_id"

slides=(
  '<slide xmlns="http://www.larkoffice.com/sml/2.0"><data><shape type="text" topLeftX="80" topLeftY="80" width="800" height="120"><content textType="title"><p>페이지 1</p></content></shape></data></slide>'
  '<slide xmlns="http://www.larkoffice.com/sml/2.0"><data><shape type="text" topLeftX="80" topLeftY="80" width="800" height="120"><content textType="title"><p>페이지 2</p></content></shape></data></slide>'
)

for slide_xml in "${slides[@]}"; do
  payload=$(jq -n --arg content "$slide_xml" '{slide:{content:$content}}')
  lark-cli slides xml_presentation.slide create --as user --params "{\"xml_presentation_id\":\"$PRESENTATION_ID\"}" --data "$payload"
done
```

### 로컬에서 XML 기본 문법 검사

```bash
xmllint --noout presentation.xml
```

### 실제 예시

- [slides_demo.xml](slides_demo.xml)은 `theme`, 그라데이션 채우기, 이미지, 아이콘, 발표자 노트를 포함한 더 완전한 페이지 예시를 제공한다.

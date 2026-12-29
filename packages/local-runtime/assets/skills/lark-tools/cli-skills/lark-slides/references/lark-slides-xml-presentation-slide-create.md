# lark-slides xml_presentation.slide create

## 용도

지정한 XML 프레젠테이션에 새 슬라이드 페이지를 생성한다. 보통 `slides +create`로 만든 빈 PPT에 페이지별로 내용을 채울 때 쓴다.

## 명령

```bash
lark-cli slides xml_presentation.slide create --as user --params '<json_params>' --data '<json_data>'
```

## 파라미터 설명

| 파라미터 | 타입 | 필수 | 설명 |
|------|------|------|------|
| `--params` | JSON string | 예 | 경로 파라미터와 쿼리 파라미터 |
| `--data` | JSON string | 예 | 새 페이지 내용을 담은 요청 본문 |

### params JSON 구조

```json
{
  "xml_presentation_id": "slides_example_presentation_id",
  "revision_id": -1,
  "tid": "idMock"
}
```

| 필드 | 타입 | 필수 | 설명 |
|------|------|------|------|
| `xml_presentation_id` | string | 예 | 대상 프레젠테이션의 고유 식별자 |
| `revision_id` | integer | 아니요 | 프레젠테이션 버전 번호, `-1`은 최신 버전 |
| `tid` | string | 아니요 | 잠금의 트랜잭션 ID |

### data JSON 구조

```json
{
  "slide": {
    "slide_id": "slide_example_id",
    "content": "<slide xmlns=\"http://www.larkoffice.com/sml/2.0\">...</slide>"
  },
  "before_slide_id": "slide_before_target"
}
```

| 필드 | 타입 | 필수 | 설명 |
|------|------|------|------|
| `slide.slide_id` | string | 아니요 | 슬라이드 페이지 short ID |
| `slide.content` | string | 아니요 | 새 슬라이드의 XML 내용 |
| `before_slide_id` | string | 아니요 | 지정한 페이지 앞에 삽입 |

## slide XML 구조

`slide.content`는 SML 2.0 Schema를 따르는 완전한 `<slide>` 요소다:

```xml
<slide xmlns="http://www.larkoffice.com/sml/2.0">
  <data>
    <shape type="text" topLeftX="80" topLeftY="80" width="800" height="120">
      <content textType="title">
        <p>제목</p>
      </content>
    </shape>
  </data>
</slide>
```

상세 형식은 [xml-format-guide.md](xml-format-guide.md)와 [xml-schema-quick-ref.md](xml-schema-quick-ref.md)를 참고.

## 사용 예시

### 끝에 슬라이드 추가

```bash
lark-cli slides xml_presentation.slide create --as user --params '{
  "xml_presentation_id": "slides_example_presentation_id"
}' --data '{
  "slide": {
    "content": "<slide xmlns=\"http://www.larkoffice.com/sml/2.0\"><data><shape type=\"text\" topLeftX=\"80\" topLeftY=\"80\" width=\"800\" height=\"120\"><content textType=\"title\"><p>새 페이지 제목</p></content></shape><shape type=\"text\" topLeftX=\"80\" topLeftY=\"200\" width=\"800\" height=\"180\"><content textType=\"body\"><p>내용 텍스트</p></content></shape></data></slide>"
  }
}'
```

### 지정한 페이지 앞에 슬라이드 삽입

```bash
lark-cli slides xml_presentation.slide create --as user --params '{
  "xml_presentation_id": "slides_example_presentation_id"
}' --data '{
  "slide": {
    "content": "<slide xmlns=\"http://www.larkoffice.com/sml/2.0\"><data><shape type=\"text\" topLeftX=\"80\" topLeftY=\"80\" width=\"800\" height=\"120\"><content textType=\"title\"><p>삽입한 제목 페이지</p></content></shape></data></slide>"
  },
  "before_slide_id": "slide_before_target"
}'
```

### 도형 요소가 있는 슬라이드

```bash
lark-cli slides xml_presentation.slide create --as user --params '{
  "xml_presentation_id": "slides_example_presentation_id"
}' --data '{
  "slide": {
    "content": "<slide xmlns=\"http://www.larkoffice.com/sml/2.0\"><data><shape type=\"text\" topLeftX=\"80\" topLeftY=\"80\" width=\"520\" height=\"120\"><content textType=\"title\"><p>데이터 표시</p></content></shape><shape type=\"rect\" topLeftX=\"700\" topLeftY=\"100\" width=\"200\" height=\"150\"><fill><fillColor color=\"rgb(100, 149, 237)\"/></fill></shape></data></slide>"
  }
}'
```

### 파일에서 XML 읽기

```bash
# 먼저 slide.xml 파일 생성
cat > slide.xml << 'EOF'
<slide xmlns="http://www.larkoffice.com/sml/2.0">
  <data>
    <shape type="text" topLeftX="80" topLeftY="80" width="800" height="120">
      <content textType="title">
        <p>파일에서 불러옴</p>
      </content>
    </shape>
    <shape type="text" topLeftX="80" topLeftY="200" width="800" height="180">
      <content textType="body">
        <p>파일에서 읽어 온 슬라이드 내용입니다</p>
      </content>
    </shape>
  </data>
</slide>
EOF

# 그다음 슬라이드 생성
lark-cli slides xml_presentation.slide create --as user \
  --params '{"xml_presentation_id":"slides_example_presentation_id"}' \
  --data "$(jq -n --arg content "$(cat slide.xml)" '{slide:{content:$content}}')"
```

## 반환값

성공하면 생성한 슬라이드 정보를 반환한다:

```json
{
  "slide_id": "slide_example_id",
  "revision_id": 100
}
```

### 반환 필드 설명

| 필드 | 유형 | 설명 |
|------|------|------|
| `slide_id` | string | 새 슬라이드의 고유 식별자 |
| `revision_id` | integer | 프레젠테이션의 최신 버전 번호 |

## slide 요소에 쓸 수 있는 하위 요소

| 요소 | 설명 |
|------|------|
| `<style>` | 페이지 스타일(배경 채우기) |
| `<data>` | 도형 요소 컨테이너(shape, img, table, chart 등) |
| `<note>` | 발표자 노트 |

> [!IMPORTANT]
> **로컬 이미지는 먼저 업로드해야 함**: `xml_presentation.slide.create`는 `@./local.png` 자리표시자를 인식하지 않는다(`+create --slides`의 편의 문법임). 이 API를 직접 호출해 이미지가 있는 새 페이지를 추가할 때는 먼저 [`slides +media-upload`](lark-slides-media-upload.md)로 `file_token`을 받아 `<img src="<file_token>">`에 써야 한다.
>
> 이미지가 있는 PPT를 처음부터 만든다면 [`slides +create --slides '[...]'`](lark-slides-create.md#로컬-이미지-path-자리표시자)로 한 번에 처리하는 것을 **강력히 권장**(자동 업로드 + token 교체).

## 흔한 오류

| 오류 코드 | 의미 | 해결 방법 |
|--------|------|----------|
| 404 | 프레젠테이션이 없음 | `xml_presentation_id`가 올바른지 확인 |
| 400 | XML 형식 오류 | `slide.content`가 완전한 `<slide>` 요소인지 확인 |
| 400 | 요청 본문 구조 오류 | `slide.content`와 `before_slide_id`로 감쌌는지 확인 |
| 403 | 권한 부족 | `slides:presentation:update` 또는 `slides:presentation:write_only` scope가 있는지 확인 |

## 유의 사항

1. **실행 전 필수**: `lark-cli schema slides.xml_presentation.slide.create`로 최신 파라미터 구조 확인
2. **slide.content 형식**: presentation 전체가 아니라 완전한 `<slide>` 요소여야 함
3. **네임스페이스 권장**: 프로토콜 표준 작성법은 `<slide xmlns="http://www.larkoffice.com/sml/2.0">`처럼 `xmlns`를 포함해야 함. 현재 서버 구현은 `xmlns` 없는 입력도 받을 수 있지만 프로토콜이 보장하지는 않음
4. **fill / border 작성법**: 색 채우기는 `<fill><fillColor color="..."/></fill>`, 테두리는 보통 `<border color="..." width="2"/>` 사용
5. **삽입 위치**: `position`이 아니라 `before_slide_id`로 삽입 대상 지정
6. **JSON 이스케이프**: XML을 직접 인라인으로 넣으면 큰따옴표를 올바르게 이스케이프해야 함
7. **권장**: 먼저 `xml_presentations.get`으로 기존 구조를 가져온 뒤 새 페이지 추가

## 일괄 추가 권장 사항

슬라이드를 여러 장 추가해야 하면 페이지별 `before_slide_id`를 먼저 정하거나, 최종 순서대로 한 장씩 추가하는 것을 권장:

```bash
#!/bin/bash

PRESENTATION_ID="slides_example_presentation_id"

declare -a slides=(
  '<slide xmlns="http://www.larkoffice.com/sml/2.0"><data><shape type="text" topLeftX="80" topLeftY="80" width="800" height="120"><content textType="title"><p>페이지 1</p></content></shape></data></slide>'
  '<slide xmlns="http://www.larkoffice.com/sml/2.0"><data><shape type="text" topLeftX="80" topLeftY="80" width="800" height="120"><content textType="title"><p>페이지 2</p></content></shape></data></slide>'
  '<slide xmlns="http://www.larkoffice.com/sml/2.0"><data><shape type="text" topLeftX="80" topLeftY="80" width="800" height="120"><content textType="title"><p>페이지 3</p></content></shape></data></slide>'
)

for slide_xml in "${slides[@]}"; do
  payload=$(jq -n --arg content "$slide_xml" '{slide:{content:$content}}')
  lark-cli slides xml_presentation.slide create --as user --params "{\"xml_presentation_id\":\"$PRESENTATION_ID\"}" --data "$payload"
done
```

## 관련 명령

- [slides +create](lark-slides-create.md) - 빈 PPT 생성
- [xml_presentations get](lark-slides-xml-presentations-get.md) - PPT 내용 읽기
- [xml_presentation.slide delete](lark-slides-xml-presentation-slide-delete.md) - 슬라이드 페이지 삭제
- [xml-format-guide.md](xml-format-guide.md) - XML 형식 상세 규격
- [xml-schema-quick-ref.md](xml-schema-quick-ref.md) - Schema 빠른 참조

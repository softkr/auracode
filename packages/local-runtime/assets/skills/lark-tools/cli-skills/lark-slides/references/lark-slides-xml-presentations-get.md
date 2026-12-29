# lark-slides xml_presentations get

## 용도

Lark 슬라이드(PPT) 프레젠테이션의 전체 XML 내용 정보를 읽는다.

## 명령

```bash
lark-cli slides xml_presentations get --as user --params '<json_params>'
```

## 파라미터 설명

| 파라미터 | 타입 | 필수 | 설명 |
|------|------|------|------|
| `--params` | JSON string | 예 | 경로 파라미터와 쿼리 파라미터. 구조는 schema 기준 |

### params JSON 구조

```json
{
  "xml_presentation_id": "slides_example_presentation_id",
  "revision_id": -1
}
```

| 필드 | 타입 | 필수 | 설명 |
|------|------|------|------|
| `xml_presentation_id` | string | 예 | 프레젠테이션의 고유 식별자 |
| `revision_id` | integer | 아니요 | 버전 번호, `-1`은 최신 버전 |

## 사용 예시

### 기본 예시

```bash
lark-cli slides xml_presentations get --as user --params '{"xml_presentation_id":"slides_example_presentation_id"}'
```

### jq로 출력 정리

```bash
lark-cli slides xml_presentations get --as user --params '{"xml_presentation_id":"slides_example_presentation_id"}' | jq -r '.xml_presentation.content'
```

### 파일로 저장

```bash
lark-cli slides xml_presentations get --as user --params '{"xml_presentation_id":"slides_example_presentation_id"}' > presentation_data.json
```

## 반환값

성공하면 프레젠테이션의 전체 정보를 반환한다:

```json
{
  "xml_presentation": {
    "presentation_id": "slides_example_presentation_id",
    "revision_id": 1,
    "content": "<presentation xmlns=\"http://www.larkoffice.com/sml/2.0\" height=\"540\" width=\"960\"></presentation>"
  }
}
```

### 반환 필드 설명

| 필드 | 유형 | 설명 |
|------|------|------|
| `xml_presentation.presentation_id` | string | 프레젠테이션 고유 식별자 |
| `xml_presentation.revision_id` | integer | 버전 번호 |
| `xml_presentation.content` | string | XML 형식의 전체 내용 |

## 흔한 오류

| 오류 코드 | 의미 | 해결 방법 |
|--------|------|----------|
| 404 | 프레젠테이션이 없음 | `xml_presentation_id`가 올바른지 확인 |
| 403 | 권한 부족 | `slides:presentation:read` scope가 있는지, 접근 권한이 있는지 확인 |
| 400 | 파라미터 형식 오류 | `--params`가 올바른 JSON 문자열인지 확인 |

## 유의 사항

1. **실행 전 필수**: `lark-cli schema slides.xml_presentations.get`으로 최신 파라미터 구조 확인
2. 반환된 XML은 `xml_presentation.content` 필드에 있음
3. 일부 정보만 필요하면 `jq` 등의 도구로 반환 결과를 필터링
4. 가져온 XML은 이후 편집이나 백업을 위해 파일로 저장하는 것을 권장

## 관련 명령

- [slides +create](lark-slides-create.md) - 빈 PPT 생성
- [xml_presentation.slide create](lark-slides-xml-presentation-slide-create.md) - 슬라이드 페이지 추가
- [xml_presentation.slide delete](lark-slides-xml-presentation-slide-delete.md) - 슬라이드 페이지 삭제

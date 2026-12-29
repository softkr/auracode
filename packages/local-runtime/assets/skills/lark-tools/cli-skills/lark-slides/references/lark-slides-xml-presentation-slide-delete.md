# lark-slides xml_presentation.slide delete

## 용도

지정한 XML 프레젠테이션의 슬라이드 페이지를 삭제한다.

## 명령

```bash
lark-cli slides xml_presentation.slide delete --as user --params '<json_params>'
```

## 파라미터 설명

| 파라미터 | 타입 | 필수 | 설명 |
|------|------|------|------|
| `--params` | JSON string | 예 | 경로 파라미터와 쿼리 파라미터 |

### params JSON 구조

```json
{
  "xml_presentation_id": "slides_example_presentation_id",
  "slide_id": "slide_example_id",
  "revision_id": -1,
  "tid": "idMock"
}
```

| 필드 | 타입 | 필수 | 설명 |
|------|------|------|------|
| `xml_presentation_id` | string | 예 | 프레젠테이션의 고유 식별자 |
| `slide_id` | string | 예 | 삭제할 슬라이드의 고유 식별자 |
| `revision_id` | integer | 아니요 | 프레젠테이션 버전 번호, `-1`은 최신 버전 |
| `tid` | string | 아니요 | 잠금의 트랜잭션 ID |

## 사용 예시

### 지정한 슬라이드 삭제

```bash
lark-cli slides xml_presentation.slide delete --as user --params '{
  "xml_presentation_id": "slides_example_presentation_id",
  "slide_id": "slide_example_id"
}'
```

### 조회와 함께 삭제 (jq 사용)

```bash
# 먼저 XML 내용을 읽어 삭제할 페이지 확인
lark-cli slides xml_presentations get --as user --params '{"xml_presentation_id":"slides_example_presentation_id"}' | jq -r '.xml_presentation.content'

# 그다음 알고 있는 slide_id로 삭제
lark-cli slides xml_presentation.slide delete --as user --params '{"xml_presentation_id":"slides_example_presentation_id","slide_id":"slide_example_id"}'
```

## 반환값

성공하면 삭제 확인 정보를 반환한다:

```json
{
  "revision_id": 100
}
```

### 반환 필드 설명

| 필드 | 유형 | 설명 |
|------|------|------|
| `revision_id` | integer | 삭제 후 최신 버전 번호 |

## 흔한 오류

| 오류 코드 | 의미 | 해결 방법 |
|--------|------|----------|
| 404 | 프레젠테이션이 없음 | `xml_presentation_id`가 올바른지 확인 |
| 404 | 슬라이드가 없음 | `slide_id`가 올바른지, 또는 이미 삭제된 슬라이드인지 확인 |
| 400 | 유일한 슬라이드는 삭제 불가 | 프레젠테이션에는 슬라이드를 최소 한 페이지 남겨야 함 |
| 403 | 권한 부족 | `slides:presentation:update` 또는 `slides:presentation:write_only` scope가 있는지 확인 |

## 유의 사항

1. **실행 전 필수**: `lark-cli schema slides.xml_presentation.slide.delete`로 최신 파라미터 구조 확인
2. **삭제는 되돌릴 수 없음**: 삭제 작업은 취소할 수 없으므로 중요한 내용은 백업했는지 확인
3. **최소 한 페이지 유지**: 프레젠테이션에는 슬라이드가 최소 한 페이지 있어야 하며, 마지막 페이지를 삭제하면 오류 발생
4. **버전 관리**: 버전 번호로 동시성 제어를 한다면 삭제 전에 `revision_id` 확인
5. **slide_id 얻기**: 슬라이드를 만들 때 반환값을 저장할 것. `get`이 반환한 XML만으로는 서버의 short ID를 직접 알아낼 수 없음

## slide_id 얻는 방법

### 방법 1: 생성할 때 저장

```bash
lark-cli slides xml_presentation.slide create --as user --params '{"xml_presentation_id":"slides_example_presentation_id"}' --data '{
  "slide": {
    "content": "<slide xmlns=\"http://www.larkoffice.com/sml/2.0\"><data><shape type=\"text\" topLeftX=\"80\" topLeftY=\"80\" width=\"800\" height=\"120\"><content textType=\"title\"><p>새 페이지</p></content></shape></data></slide>"
  }
}'
```

반환 결과의 `slide_id`가 이후 삭제에 필요한 값이다.

## 일괄 삭제 권장 사항

슬라이드를 여러 장 삭제해야 하면 삭제할 `slide_id` 목록을 먼저 정리한 뒤 하나씩 삭제하는 것을 권장:

```bash
for slide_id in sld_a sld_b sld_c; do
  lark-cli slides xml_presentation.slide delete --as user --params "{\"xml_presentation_id\":\"slides_example_presentation_id\",\"slide_id\":\"$slide_id\"}"
done
```

## 관련 명령

- [slides +create](lark-slides-create.md) - 빈 PPT 생성
- [xml_presentations get](lark-slides-xml-presentations-get.md) - PPT 내용 읽기
- [xml_presentation.slide create](lark-slides-xml-presentation-slide-create.md) - 슬라이드 페이지 추가

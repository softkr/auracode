
# slides +media-upload (로컬 이미지를 Lark 슬라이드에 업로드)

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

로컬 이미지를 지정한 프레젠테이션의 drive 미디어 라이브러리에 업로드하고 `file_token`을 반환한다. **반환된 token을 `<img src="...">` 값으로 slide XML에 넣으면 이미지가 표시된다.**

## 명령

```bash
# xml_presentation_id 직접 전달
lark-cli slides +media-upload --as user \
  --file ./pic.png \
  --presentation slidesXXXXXXXXXXXXXXXXXXXXXX

# slides URL 전달도 가능
lark-cli slides +media-upload --as user \
  --file ./chart.png \
  --presentation "https://xxx.feishu.cn/slides/slidesXXXXXXXXXXXXXXXXXXXXXX"

# wiki URL 전달(CLI가 wiki.spaces.get_node로 실제 token을 자동 해석하고 obj_type=slides 검증)
lark-cli slides +media-upload --as user \
  --file ./pic.png \
  --presentation "https://xxx.feishu.cn/wiki/wikcnXXXXXX"

# 미리보기(실제 업로드하지 않음)
lark-cli slides +media-upload --file ./pic.png --presentation $PRES_ID --dry-run
```

## 반환값

```json
{
  "file_token": "boxcnXXXXXXXXXXXXXXXXXXXXXX",
  "file_name": "pic.png",
  "size": 12345,
  "presentation_id": "slidesXXXXXXXXXXXXXXXXXXXXXX"
}
```

- **`file_token`**: `<img src="...">`에 써 넣기
- **`file_name` / `size`**: 업로드한 파일의 메타 정보
- **`presentation_id`**: 해석된 실제 `xml_presentation_id`(wiki URL 해석 후에는 값이 달라짐)

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--file` | 예 | 로컬 이미지 경로. **CWD 안의 상대 경로여야 함**(예: `./pic.png`). **최대 20 MB**(slides upload API는 분할 업로드 미지원) |
| `--presentation` | 예 | `xml_presentation_id`, `/slides/<token>` URL 또는 `/wiki/<token>` URL |

> [!IMPORTANT]
> **경로는 CWD 안이어야 함**: `--file /abs/path/x.png`나 `--file ../up/x.png`는 CLI가 거부한다(`unsafe file path` 오류). 소재가 다른 디렉터리에 있으면 먼저 `cd`로 이동한 뒤 실행하세요.

## 사용 절차

### 기존 PPT에 이미지가 있는 새 페이지 추가

```bash
# 1) 이미지 업로드
TOKEN=$(lark-cli slides +media-upload --as user \
  --file ./pic.png \
  --presentation $PRES_ID | jq -r .data.file_token)

# 2) file_token으로 이미지가 있는 새 페이지 생성
lark-cli slides xml_presentation.slide create --as user \
  --params "{\"xml_presentation_id\":\"$PRES_ID\"}" \
  --data "{\"slide\":{\"content\":\"<slide xmlns=\\\"http://www.larkoffice.com/sml/2.0\\\"><data><img src=\\\"$TOKEN\\\" topLeftX=\\\"100\\\" topLeftY=\\\"100\\\" width=\\\"320\\\" height=\\\"180\\\"/></data></slide>\"}}"
```

### 이미지가 있는 PPT 새로 만들기 (`+create --slides`의 `@` 자리표시자 권장, 한 번에 완료)

```bash
# 별도의 +media-upload 불필요, src="@<로컬 경로>"만 쓰면 됨
lark-cli slides +create --as user --title "이미지 테스트" --slides '[
  "<slide xmlns=\"http://www.larkoffice.com/sml/2.0\"><data><img src=\"@./pic.png\" topLeftX=\"100\" topLeftY=\"100\" width=\"320\" height=\"180\"/></data></slide>"
]'
```

자세한 내용은 [+create 문서](lark-slides-create.md#로컬-이미지-path-자리표시자)를 참고.

### 기존 PPT의 기존 페이지에 이미지 추가 (페이지 전체 교체)

> ⚠️ slides XML API에는 요소 단위 편집 인터페이스가 없어(SKILL.md 핵심 규칙 7 참고) "기존 slide에 그림 한 장 붙이기"는 할 수 없고, **페이지 전체를 교체**해야 한다: 기존 slide 읽기 → `<img>` 추가 → 같은 위치에 새 페이지 삽입 → 이전 페이지 삭제.

```bash
PRES_ID=xxx
TARGET_SLIDE_ID=yyy       # 이미지를 추가할 페이지

# 1) 이미지를 업로드해 file_token 받기
TOKEN=$(lark-cli slides +media-upload --as user \
  --file ./pic.png --presentation $PRES_ID | jq -r '.data.file_token')

# 2) PPT 전체를 읽어 대상 slide의 전체 XML 추출(모든 shape/line/img를 그대로 유지)
lark-cli slides xml_presentations get --as user \
  --params "{\"xml_presentation_id\":\"$PRES_ID\"}" \
  | jq -r '.data.xml_presentation.content'

# 3) agent 쪽에서 새 slide XML 조립: 기존 요소를 모두 그대로 두고 <img> 하나 추가
#    핵심: 먼저 원래 <data>의 기존 요소 topLeftX/Y/width/height를 보고 <img>를 빈 영역에 배치

# 4) 같은 위치에 create(before_slide_id = 이전 slide_id)
lark-cli slides xml_presentation.slide create --as user \
  --params "{\"xml_presentation_id\":\"$PRES_ID\"}" \
  --data "$(jq -n --arg content "$NEW_XML" --arg before "$TARGET_SLIDE_ID" \
    '{slide:{content:$content}, before_slide_id:$before}')"

# 5) create 성공 후 이전 페이지 삭제
lark-cli slides xml_presentation.slide delete --as user \
  --params "{\"xml_presentation_id\":\"$PRES_ID\",\"slide_id\":\"$TARGET_SLIDE_ID\"}"
```

**반드시 지킬 것**:

1. **먼저 create, 그다음 delete** —— 순서를 바꿨다가 create가 실패하면 페이지가 사라집니다
2. **기존 slide의 모든 요소를 그대로 옮겨야 함** —— 새 `<img>`만 쓰면 원래 페이지의 제목/본문/도형이 모두 삭제됨
3. **`before_slide_id=<이전 slide_id>` 필수** —— 전달하지 않으면 새 페이지가 끝에 붙어 페이지 순서가 뒤섞임
4. **`<img>` 좌표는 기존 요소를 피할 것** —— 먼저 기존 요소의 bbox를 읽어 빈 영역 선택. 공간이 부족하면 기존 요소를 줄이거나 옮긴 뒤 이미지 배치
5. **`<img>`의 `width:height`는 여전히 원본 비율에 맞춰야 함** —— 비율이 다르면 잘림. [xml-schema-quick-ref.md](xml-schema-quick-ref.md)의 `<img>` 설명 참고
6. **`slide_id`가 바뀜** —— 새 페이지는 새 ID를 가지므로 외부에 딥링크 의존이 있으면 사용자에게 알릴 것

## 동작 원리

`+media-upload`는 내부에서 `POST /open-apis/drive/v1/medias/upload_all`(단일 업로드, 최대 20 MB)을 호출하며 다음 값을 고정으로 사용한다:

- `parent_type=slide_file`(slides 백엔드가 받는 유일한 값, 실측으로 검증됨)
- `parent_node=<xml_presentation_id>`

**`slides_image`, `slide_image` 같은 parent_type은 시도하지 마세요** — 백엔드가 1061001 / 1061002 오류를 반환한다. slides만의 특별한 규약이다.

## 흔한 오류

| 오류 코드 | 의미 | 해결 방법 |
|--------|------|----------|
| 1061002 | params error / 지원하지 않는 parent_type | 원본 API로 parent_type을 직접 조립하지 말고 `+media-upload`를 사용 |
| 1061004 | forbidden: 현재 신원에 해당 프레젠테이션 편집 권한이 없음 | 현재 신원(user 또는 bot)에 대상 PPT 편집 권한이 있는지 확인. bot 모드의 흔한 원인: 해당 bot이 만든 PPT가 아님 — `+create --as bot`으로 새로 만들거나, user 신원으로 bot에 승인 `lark-cli drive permission.members create --as user ...` |
| 1061044 | parent node not exist | `--presentation`에 준 token이 틀렸거나 slides 유형이 아님 |
| 403 | 권한 부족 | `docs:document.media:upload` scope 확인. wiki URL은 `wiki:node:read`도 필요 |

## 관련 명령

- [+create](lark-slides-create.md) — PPT 새로 만들기(`@` 자리표시자 이미지 자동 업로드 지원)
- [xml_presentation.slide create](lark-slides-xml-presentation-slide-create.md) — slide 페이지 생성(file_token을 받은 뒤 XML에 넣기)

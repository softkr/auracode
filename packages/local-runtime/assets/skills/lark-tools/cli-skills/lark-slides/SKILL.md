---
name: lark-slides
version: 1.0.0
description: "Lark 슬라이드: XML 형식으로 PPT 페이지를 읽고 관리합니다. 프레젠테이션을 만들 때는 `+create`를 우선 사용하며, XML API는 주로 PPT 전체 정보 읽기와 슬라이드 페이지 생성 및 삭제에 사용합니다. 사용자가 PPT를 만들거나, PPT 내용을 읽거나, 슬라이드 페이지를 관리해야 할 때 사용하세요."
metadata:
  requires:
    bins: ["lark-cli"]
  cliHelp: "lark-cli slides --help"
---

# slides (v1)

**CRITICAL — 시작하기 전에 MUST 먼저 Read 도구로 [`../lark-shared/SKILL.md`](../lark-shared/SKILL.md)를 읽으세요. 인증과 권한 처리가 담겨 있습니다**

**CRITICAL — XML을 하나라도 생성하기 전에 MUST 먼저 Read 도구로 [xml-schema-quick-ref.md](references/xml-schema-quick-ref.md)를 읽으세요. 기억에 의존해 XML 구조를 추측하는 것은 금지합니다.**

## 신원 선택

Lark 슬라이드는 보통 사용자 본인의 콘텐츠 리소스입니다. slides 관련 작업은 **기본적으로 `--as user`(사용자 신원)를 명시해 실행하는 것을 우선**하고, 항상 신원을 명시하세요.

- **`--as user`(권장)**: 현재 로그인한 사용자 신원으로 프레젠테이션을 생성, 읽기, 관리합니다. 실행 전에 먼저 사용자 승인을 완료하세요.

```bash
lark-cli auth login --recommend     # 권장 scope 전체(slides를 포함한 자주 쓰는 domain)를 한 번에 받기
```

- **`--as bot`**: 사용자가 앱 신원으로 작업하라고 명확히 요청했거나 bot이 리소스를 보유/생성해야 할 때만 사용하세요. bot 신원을 사용할 때는 bot에 대상 프레젠테이션 접근 권한이 실제로 있는지 추가로 확인해야 합니다.

**실행 규칙**:

1. 생성, 읽기, slide 추가/삭제, 사용자가 준 링크로 기존 PPT를 이어서 편집하는 작업은 모두 기본적으로 먼저 `--as user`를 사용합니다.
2. 권한 부족이 나타나면 먼저 bot 신원을 잘못 쓴 것은 아닌지 확인하고, 기본으로 bot으로 폴백하지 마세요.
3. 사용자가 "앱 신원 / bot 신원으로 작업"을 명확히 요청했거나, 현재 워크플로가 bot이 리소스를 만든 뒤 협업 승인을 하는 경우에만 `--as bot`으로 전환하세요.

## 빠른 시작

명령 하나로 페이지 내용이 있는 PPT 생성(권장):

```bash
lark-cli slides +create --title "프레젠테이션 제목" --slides '[
  "<slide xmlns=\"http://www.larkoffice.com/sml/2.0\"><style><fill><fillColor color=\"rgb(245,245,245)\"/></fill></style><data><shape type=\"text\" topLeftX=\"80\" topLeftY=\"80\" width=\"800\" height=\"100\"><content textType=\"title\"><p>페이지 제목</p></content></shape><shape type=\"text\" topLeftX=\"80\" topLeftY=\"200\" width=\"800\" height=\"200\"><content textType=\"body\"><p>본문 내용</p><ul><li><p>요점 1</p></li><li><p>요점 2</p></li></ul></content></shape></data></slide>"
]'
```

두 단계로 나눌 수도 있습니다(먼저 빈 PPT를 만든 뒤 페이지를 하나씩 추가). [+create 참조 문서](references/lark-slides-create.md)를 참고하세요.

> 위는 최소 동작 예시입니다. 더 풍부한 페이지 효과(그라데이션 배경, 카드, 차트, 표 등)는 아래 Workflow와 XML 템플릿을 참고하세요.

## 실행 전 필수 작업

> **중요**: `references/slides_xml_schema_definition.xml`이 이 skill의 유일하게 올바른 XML 프로토콜 출처입니다. 다른 md는 이 파일과 CLI schema를 요약한 것일 뿐입니다.

### 필독 (생성할 때마다 먼저)

| 문서 | 설명 |
|------|------|
| [xml-schema-quick-ref.md](references/xml-schema-quick-ref.md) | **XML 요소와 속성 빠른 참조, 필독** |

### 선택 읽기 (필요할 때 확인)

| 상황 | 문서 |
|------|------|
| 상세 XML 구조를 알아야 할 때 | [xml-format-guide.md](references/xml-format-guide.md) |
| CLI 호출 예시가 필요할 때 | [examples.md](references/examples.md) |
| 실제 PPT의 XML을 참고해야 할 때 | [slides_demo.xml](references/slides_demo.xml) |
| table/chart 같은 복잡한 요소를 써야 할 때 | [slides_xml_schema_definition.xml](references/slides_xml_schema_definition.xml)(전체 Schema) |
| 특정 명령의 상세 파라미터를 알아야 할 때 | 해당 명령의 reference 문서(아래 참조 문서 장 참고) |

## Workflow

> **이것은 문서가 아니라 프레젠테이션입니다.** slide 한 장은 독립된 시각 화면이므로 정보 밀도를 낮추고 여백을 두어 배치해야 합니다.

```text
Step 1: 요구 사항 명확화 & 지식 읽기
  - 사용자 요구 명확화: 주제, 청중, 페이지 수, 스타일 선호
  - 사용자에게 명확한 스타일이 없으면 주제에 따라 추천(아래 스타일 판단표 참고)
  - XML Schema 참조 읽기:
    · xml-schema-quick-ref.md — 요소와 속성 빠른 참조
    · xml-format-guide.md — 상세 구조와 예시
    · slides_demo.xml — 실제 XML 예시

Step 2: 개요 생성 → 사용자 확인 → 생성
  - 구조화된 개요(페이지별 제목 + 요점 + 레이아웃 설명)를 만들어 사용자에게 확인받기
  - 10페이지 이하: slides +create --slides '[...]'로 PPT 생성과 전체 페이지 추가를 한 번에
  - 10페이지 초과: 먼저 `slides +create`로 빈 PPT를 만든 뒤 `xml_presentation.slide.create`로 페이지를 하나씩 추가
  - 로컬 이미지 포함:
    · 이미지가 있는 PPT 새로 만들기 —— slide XML에 <img src="@./pic.png" .../> 작성,
      +create가 자동으로 업로드하고 file_token으로 교체(lark-slides-create.md 참고)
    · 기존 PPT에 이미지가 있는 새 페이지 추가 —— 먼저 `slides +media-upload --file ./pic.png --presentation $PID`
      file_token을 받은 뒤 slide XML에 넣어 xml_presentation.slide.create 호출
    · 기존 페이지에 이미지 추가 —— XML API에는 요소 단위 편집이 없어 페이지 전체를 교체해야 함. 필수 규칙과 절차는 아래 "기존 PPT의 기존 페이지에 이미지 추가" 장 참고
    · 경로는 CWD 안의 상대 경로여야 함(예: ./pic.png 또는 ./assets/x.png).
      절대 경로는 CLI가 거부하므로 먼저 소재가 있는 디렉터리로 cd한 뒤 실행
  - slide마다 완전한 XML 필요: 배경, 텍스트, 도형, 배색
  - 복잡한 요소(table, chart)는 XSD 원문 참고

Step 3: 검토 & 전달
  - 생성 후 xml_presentations.get으로 전체 XML을 읽어 확인:
    · 페이지 수가 맞는가? 페이지마다 내용이 온전한가?
    · 배색이 통일되었는가? 글자 크기 계층이 적절한가?
  - 문제가 있으면 → xml_presentation.slide.delete로 문제 페이지를 삭제하고 다시 생성
  - 문제가 없으면 → 전달: 사용자에게 프레젠테이션 ID와 접근 방법 안내
```

### jq 명령 템플릿 (기존 PPT 편집 시 사용)

PPT를 새로 만들 때는 `+create --slides`를 권장한다. 아래 jq 템플릿은 기존 프레젠테이션에 페이지를 추가하는 상황에 쓰며, 큰따옴표를 직접 이스케이프하지 않아도 된다.

```bash
# 끝에 추가
lark-cli slides xml_presentation.slide create \
  --as user \
  --params '{"xml_presentation_id":"YOUR_ID"}' \
  --data "$(jq -n --arg content '<slide xmlns="http://www.larkoffice.com/sml/2.0">
  <style><fill><fillColor color="BACKGROUND_COLOR"/></fill></style>
  <data>
    여기에 shape, line, table, chart 등의 요소 배치
  </data>
</slide>' '{slide:{content:$content}}')"

# 지정한 페이지 앞에 삽입: before_slide_id는 --data body 안에서 slide와 같은 수준이어야 함
# ⚠️ before_slide_id를 --params에 쓰지 말 것 —— CLI가 알 수 없는 query 파라미터로 조용히 전송하고 서버가 무시해 새 페이지가 끝에 붙음
lark-cli slides xml_presentation.slide create \
  --as user \
  --params '{"xml_presentation_id":"YOUR_ID"}' \
  --data "$(jq -n --arg content '<slide ...>...</slide>' --arg before 'TARGET_SLIDE_ID' \
    '{slide:{content:$content}, before_slide_id:$before}')"
```

### 기존 PPT의 기존 페이지에 이미지 추가 (페이지 전체 교체)

XML API에는 요소 단위 편집 인터페이스가 없습니다(핵심 규칙 7 참고). 특정 페이지에 이미지를 추가하려면 **페이지 전체를 교체**하는 수밖에 없습니다: 기존 slide 읽기 → `<img>` 추가 → 같은 위치에 새 페이지 create → 이전 페이지 삭제.

**필수 4가지**:

1. **먼저 create, 그다음 delete** —— 순서를 바꿨다가 create가 실패하면 페이지가 사라집니다
2. **기존 slide의 모든 요소를 새 XML에 그대로 옮겨야 합니다**(제목, 본문, 도형, 기존 img) —— 새 `<img>`만 쓰면 원래 페이지의 다른 내용이 모두 삭제됩니다
3. **`before_slide_id=<이전 slide_id>`는 필수이며 반드시 `--data` body에 넣어야 합니다**(`slide`와 같은 수준). **`--params`에는 넣을 수 없습니다** —— `--params`는 path/query 파라미터만 받으므로 body 필드를 넣으면 CLI가 알 수 없는 query 파라미터로 조용히 전송하고 서버가 무시해, 새 페이지가 끝에 붙고 페이지 순서가 뒤섞입니다. 올바른 형태: `--data '{"slide":{"content":"..."},"before_slide_id":"<이전 slide_id>"}'`
4. **새 `<img>` 좌표는 기존 요소를 피하세요** —— 원래 `<data>` 요소의 `topLeftX/Y/width/height`를 읽어 빈 영역을 고르고, 공간이 부족하면 먼저 기존 요소를 줄이거나 옮긴 뒤 이미지를 배치하세요

전체 bash 템플릿과 `+media-upload` 파라미터는 [+media-upload 문서](references/lark-slides-media-upload.md)를 참고하세요.

### 스타일 빠른 판단표

> **주의**: 그라데이션 색은 반드시 `rgba()` 형식에 백분율 정지점을 붙여야 합니다. 예: `linear-gradient(135deg,rgba(15,23,42,1) 0%,rgba(56,97,140,1) 100%)`. `rgb()`를 쓰거나 정지점을 생략하면 서버가 흰색으로 폴백합니다.

| 상황/주제 | 권장 스타일 | 배경 | 주색 | 글자색 |
|----------|---------|------|------|-------|
| 기술/AI/제품 | 다크 테크 스타일 | 짙은 파랑 그라데이션 `linear-gradient(135deg,rgba(15,23,42,1) 0%,rgba(56,97,140,1) 100%)` | 파랑 계열 `rgb(59,130,246)` | 흰색 |
| 비즈니스 보고/분기 결산 | 라이트 비즈니스 스타일 | 연회색 `rgb(248,250,252)` | 짙은 파랑 `rgb(30,60,114)` | 진회색 `rgb(30,41,59)` |
| 교육/연수 | 산뜻하고 밝은 스타일 | 흰색 `rgb(255,255,255)` | 초록 계열 `rgb(34,197,94)` | 진회색 `rgb(51,65,85)` |
| 크리에이티브/디자인 | 생동감 있는 그라데이션 스타일 | 보라-분홍 그라데이션 `linear-gradient(135deg,rgba(88,28,135,1) 0%,rgba(190,24,93,1) 100%)` | 분홍-보라 계열 | 흰색 |
| 주간 보고/일상 보고 | 간결하고 전문적인 스타일 | 연회색 `rgb(248,250,252)` + 상단 컬러 그라데이션 띠 | 파랑 `rgb(59,130,246)` | 짙은 색 `rgb(15,23,42)` |
| 사용자 미지정 | 기본은 간결하고 전문적인 스타일 | 위와 동일 | 위와 동일 | 위와 동일 |

### 페이지 레이아웃 권장 사항

| 페이지 유형 | 레이아웃 요점 |
|---------|---------|
| 표지 | 가운데 큰 제목 + 부제목 + 하단 정보, 배경은 그라데이션 또는 짙은 색 |
| 데이터 개요 | 지표 카드 가로 배열(rect 배경 + 큰 숫자 + 작은 설명), 아래에 목록 또는 차트 |
| 내용 페이지 | 왼쪽 세로선 장식 + 제목, 아래에 다단 또는 목록 |
| 비교/표 페이지 | table 요소 또는 나란한 카드, 머리글은 짙은 배경에 흰 글자 |
| 차트 페이지 | chart 요소(column/line/pie)와 글 설명 |
| 마무리 페이지 | 가운데 감사 문구 + 장식선, 스타일은 표지와 호응 |

### 개요 템플릿

개요를 만들 때 다음 형식을 사용해 사용자에게 확인받으세요:

```text
[PPT 제목] — [포지셔닝 설명], 대상 [대상 청중]

페이지 구성(N 페이지):
1. 표지: [제목 문구]
2. [페이지 주제]: [요점1], [요점2], [요점3]
3. [페이지 주제]: [요점 설명]
...
N. 마무리 페이지: [마무리 문구]

스타일: [배색 방안], [레이아웃 스타일]
```

### 자주 쓰는 Slide XML 템플릿

바로 복사해 쓸 수 있는 템플릿(표지, 내용 페이지, 데이터 카드 페이지, 마무리 페이지): [slide-templates.md](references/slide-templates.md)

---

## 핵심 개념

### URL 형식과 Token

| URL 형식 | 예시 | Token 유형 | 처리 방식 |
|----------|------|-----------|----------|
| `/slides/` | `https://example.larkoffice.com/slides/xxxxxxxxxxxxx` | `xml_presentation_id` | URL 경로의 token을 그대로 `xml_presentation_id`로 사용 |
| `/wiki/` | `https://example.larkoffice.com/wiki/wikcnxxxxxxxxx` | `wiki_token` | ⚠️ **바로 사용할 수 없음**, 먼저 조회해 실제 `obj_token`을 가져와야 함 |

### Wiki 링크 특별 처리 (핵심!)

위키 링크(`/wiki/TOKEN`) 뒤에는 클라우드 문서, 스프레드시트, 슬라이드 등 여러 유형의 문서가 있을 수 있습니다. **URL의 token이 곧 `xml_presentation_id`라고 가정해서는 안 되며**, 반드시 먼저 실제 유형과 실제 token을 조회하세요.

#### 처리 절차

1. **`wiki.spaces.get_node`(으)로 노드 정보 조회**
   ```bash
   lark-cli wiki spaces get_node --as user --params '{"token":"wiki_token"}'
   ```

2. **반환 결과에서 핵심 정보 추출**
   - `node.obj_type`: 문서 유형, 슬라이드는 `slides`
   - `node.obj_token`: **실제 프레젠테이션 token** (이후 작업에 사용)
   - `node.title`: 문서 제목

3. **`obj_type`이 `slides`임을 확인한 뒤 `obj_token`을 `xml_presentation_id`로 사용**

#### 조회 예시

```bash
# wiki 노드 조회
lark-cli wiki spaces get_node --as user --params '{"token":"wikcnxxxxxxxxx"}'
```

반환 결과 예시:
```json
{
   "node": {
      "obj_type": "slides",
      "obj_token": "xxxxxxxxxxxx",
      "title": "2026 제품 연간 결산",
      "node_type": "origin",
      "space_id": "1234567890"
   }
}
```

```bash
# obj_token으로 슬라이드 내용 읽기
lark-cli slides xml_presentations get --as user --params '{"xml_presentation_id":"xxxxxxxxxxxx"}'
```

### 리소스 관계

```text
Wiki Space (지식 공간)
└── Wiki Node (위키 노드, obj_type: slides)
    └── obj_token → xml_presentation_id

Slides (프레젠테이션)
├── xml_presentation_id (프레젠테이션 고유 식별자)
├── revision_id (버전 번호)
└── Slide (슬라이드 페이지)
    └── slide_id (페이지 고유 식별자)
```

## Shortcuts(우선 사용 권장)

Shortcut은 자주 쓰는 작업을 고수준으로 감싼 것입니다(`lark-cli slides +<verb> [flags]`). Shortcut이 있는 작업은 우선 사용하세요.

| Shortcut | 설명 |
|----------|------|
| [`+create`](references/lark-slides-create.md) | PPT 생성(선택적 `--slides`로 페이지를 한 번에 추가, `<img src="@./local.png">` 자리표시자 자동 업로드 지원), bot 모드는 자동 승인 |
| [`+media-upload`](references/lark-slides-media-upload.md) | 로컬 이미지를 지정한 프레젠테이션에 업로드하고 `file_token` 반환(`<img src="...">`로 사용), 최대 20 MB |

## API Resources

```bash
lark-cli schema slides.<resource>.<method>    # API 호출 전에 반드시 먼저 파라미터 구조 확인
lark-cli slides <resource> <method> [flags]  # API 호출
```

> **중요**: 네이티브 API를 사용할 때는 반드시 먼저 `schema`를 실행해 `--data` / `--params` 파라미터 구조를 확인하고, 필드 형식을 추측하지 마세요.

### xml_presentations

  - `get` — ppt 전체 정보를 읽어 xml 형식으로 반환

### xml_presentation.slide

  - `create` — 지정한 xml 프레젠테이션에 페이지 생성
  - `delete` — 지정한 xml 프레젠테이션의 페이지 삭제

## 핵심 규칙

1. **개요 먼저, 작업은 그다음**: PPT를 만들기 전에 개요를 생성해 사용자에게 확인받아 재작업 방지
2. **생성 절차**: 10페이지 이하는 `slides +create --slides '[...]'`로 한 번에 생성 권장. 10페이지를 넘으면 먼저 `slides +create`로 빈 PPT를 만든 뒤 `xml_presentation.slide.create`로 페이지를 하나씩 추가
3. **`<slide>`의 직접 자식 요소는 `<style>`, `<data>`, `<note>`뿐**: 텍스트와 도형은 `<data>` 안에 넣어야 함
4. **텍스트는 `<content>`로 표현**: 반드시 `<content><p>...</p></content>`를 사용하며, 글자를 shape 안에 직접 쓸 수 없음
5. **핵심 ID 저장**: 이후 작업에 `xml_presentation_id`, `slide_id`, `revision_id` 필요
6. **삭제는 신중히**: 삭제는 되돌릴 수 없으며 슬라이드를 최소 한 페이지는 남겨야 함
7. **요소 단위 편집 기능 없음**: Lark slides XML API에는 slide 단위 `create` / `delete`만 있고 **개별 shape/img의 좌표나 크기를 업데이트하는 인터페이스가 없습니다**. 사용자에게 "좌표/크기 미세 조정", "이 그림 좀 옮기기"를 약속하지 마세요. 바꾸려면 페이지 전체를 다시 만들 수밖에 없고(`xml_presentations.get`으로 읽기 → XML 수정 → `slide.delete`로 이전 페이지 삭제 + `slide.create`로 새 페이지 생성), `slide_id`가 바뀌며 기본적으로 끝에 추가됩니다(원래 위치에 두려면 `before_slide_id` 필요). 페이지 전체를 다시 만들기 전에 반드시 사용자에게 대가를 알리고 확인받으세요
8. **`<img src>`에는 Lark drive에 업로드한 `file_token`만 쓸 수 있고 http(s) 외부 링크 URL은 금지**: Lark slides 렌더링 쪽은 외부 이미지를 프록시하지 않으므로, 외부 src는 PPT에서 대개 표시되지 않거나 깨진 그림으로 보입니다. 절차는 반드시 「이미지를 로컬에 저장 → `slides +media-upload`로 업로드하거나 `+create --slides`의 `@./path` 자리표시자로 자동 업로드 → `file_token`을 받아 `<img src>`에 기입」이어야 합니다. 사용자가 웹 이미지 링크를 주면 먼저 `curl`/다운로드로 CWD 안에 저장한 뒤 업로드 절차를 밟고, 외부 URL을 `src`에 바로 넣지 마세요. **이미지는 최대 20 MB**(slides upload API는 분할 업로드 미지원).

## 권한 표

| 메서드 | 필요한 scope |
|------|-----------|
| `slides +create` | `slides:presentation:create`, `slides:presentation:write_only`(`@` 자리표시자가 있으면 `docs:document.media:upload`도 필요) |
| `slides +media-upload` | `docs:document.media:upload`(wiki URL 해석에는 `wiki:node:read`도 필요) |
| `xml_presentations.get` | `slides:presentation:read` |
| `xml_presentation.slide.create` | `slides:presentation:update` 또는 `slides:presentation:write_only` |
| `xml_presentation.slide.delete` | `slides:presentation:update` 또는 `slides:presentation:write_only` |

## 자주 발생하는 오류 빠른 참조

| 오류 코드 | 의미 | 해결 방법 |
|--------|------|----------|
| 400 | XML 형식 오류 | XML 문법을 확인하고 태그가 닫혔는지 확인 |
| 400 | create 내용이 지원 범위 초과 | `xml_presentations.create`는 빈 PPT 생성 전용이므로 여기에 전체 slide 내용을 전달하지 말 것 |
| 400 | 요청 감싸기 오류 | `--data`가 schema대로 `xml_presentation.content` 또는 `slide.content`를 전달하는지 확인 |
| 404 | 프레젠테이션이 없음 | `xml_presentation_id`가 올바른지 확인 |
| 404 | 슬라이드가 없음 | `slide_id`가 올바른지 확인 |
| 403 | 권한 부족 | 해당 scope가 있는지 확인 |
| 400 | 유일한 슬라이드는 삭제 불가 | 프레젠테이션에는 슬라이드를 최소 한 페이지 남겨야 함 |
| 1061002 | params error(미디어 업로드 시) | `slides +media-upload`를 사용하고 원본 `medias/upload_all`을 직접 조립하지 말 것. slides에서 쓸 수 있는 `parent_type`은 `slide_file`뿐 |
| 1061004 | forbidden: 현재 신원에 프레젠테이션 편집 권한이 없음 | user/bot에 대상 PPT 편집 권한이 있는지 확인. bot은 해당 bot이 만든 PPT가 아닌 경우가 흔하며, 먼저 승인받거나 `+create --as bot`으로 새로 생성 |
| validation: unsafe file path | `--file`에 절대 경로나 상위 경로를 지정함 | `--file`은 CWD 안의 상대 경로여야 함. 먼저 소재 디렉터리로 `cd`한 뒤 실행 |

## 생성 전 자체 점검

페이지별 XML을 생성하기 전에 빠르게 확인하세요:

- [ ] 페이지마다 배경색/그라데이션을 설정했는가? 스타일이 전체와 일관된가?
- [ ] 제목은 큰 글자(28-48), 본문은 작은 글자(13-16)로 계층이 뚜렷한가?
- [ ] 같은 종류의 요소 배색이 일관된가? (예: 모든 지표 카드는 같은 색 계열, 모든 본문은 같은 색)
- [ ] 장식 요소(구분선, 색 블록, 세로선)의 색이 주색과 어울리는가?
- [ ] 텍스트 상자 크기가 내용을 담기에 충분한가? (너비 × 높이)
- [ ] shape의 `type`이 올바른가? (텍스트 상자는 `text`, 장식은 `rect`)
- [ ] XML 태그가 모두 올바르게 닫혔는가? 특수 문자(`&`, `<`, `>`)를 이스케이프했는가?

## 증상 → 해결표

| 보이는 문제 | 바꿀 것 |
|-----------|--------|
| 글자가 잘리거나 다 보이지 않음 | shape의 `width` 또는 `height` 키우기 |
| 요소가 겹침 | `topLeftX`/`topLeftY`를 조정해 간격 벌리기 |
| 페이지에 넓은 빈 영역 | 요소 간격을 줄이거나 내용을 더 채우기 |
| 글자색과 배경색이 너무 비슷함 | 짙은 배경에는 옅은 글자, 옅은 배경에는 짙은 글자 |
| 표 열 너비가 부적절 | `colgroup`의 `col` `width` 값 조정 |
| 차트가 표시되지 않음 | `chartPlotArea`와 `chartData`가 모두 있는지, `dim1`/`dim2` 데이터 개수가 맞는지 확인 |
| 이미지 일부가 잘림 | `<img>`의 `width`/`height`는 자른 뒤의 크기이며, 비율이 원본과 다르면 자동으로 잘림. 전체를 보이려면 `width:height`를 원본 비율에 맞추기 |
| 기존 페이지에 이미지를 넣은 뒤 원래 글자/도형이 사라짐 | 페이지 전체를 교체할 때는 기존 slide의 `<data>` 요소를 모두 그대로 옮겨야 하며, 새 `<img>`만 써서는 안 됨 |
| 그라데이션 배경이 흰색이 됨 | 그라데이션은 `rgba()` 형식 + 백분율 정지점 필수. 예: `linear-gradient(135deg,rgba(30,60,114,1) 0%,rgba(59,130,246,1) 100%)`. `rgb()`를 쓰거나 정지점을 생략하면 흰색으로 폴백 |
| 그라데이션 방향이 틀림 | `linear-gradient`의 각도 조정(`90deg` 가로, `180deg` 세로, `135deg` 대각선) |
| 전체 스타일이 통일되지 않음 | 표지와 마무리 페이지는 같은 배경을 쓰고, 내용 페이지는 배색과 글자 크기 체계를 일관되게 유지 |
| API가 400 반환 | XML 문법 확인: 태그 닫기, 속성 따옴표, 특수 문자 이스케이프 |
| API가 3350001 반환 | `xml_presentation_id`가 `xml_presentations.create`로 만든 것이 아니거나 token이 올바르지 않음 |
| 이미지가 표시되지 않음 / `<img src>`가 여전히 `@path` | `@` 자리표시자는 **`+create --slides`에서만 교체됨**. `xml_presentation.slide.create`를 직접 호출할 때는 먼저 `+media-upload`로 `file_token`을 받아 src에 써야 함 |
| 이미지 업로드 시 1061002 params error | `parent_type`은 `slide_file`이어야 함(slides가 받는 유일한 값). 직접 조립하지 말고 `slides +media-upload` 사용 |

## 참조 문서

| 문서 | 설명 |
|------|------|
| [lark-slides-create.md](references/lark-slides-create.md) | **+create Shortcut: PPT 생성(`--slides`로 페이지를 한 번에 추가, `@` 자리표시자 이미지 자동 업로드 지원)** |
| [lark-slides-media-upload.md](references/lark-slides-media-upload.md) | **+media-upload Shortcut: 로컬 이미지를 업로드하고 `file_token` 반환** |
| [xml-schema-quick-ref.md](references/xml-schema-quick-ref.md) | **XML Schema 요약 빠른 참조(필독)** |
| [slide-templates.md](references/slide-templates.md) | 복사해 쓸 수 있는 Slide XML 템플릿 |
| [xml-format-guide.md](references/xml-format-guide.md) | XML 상세 구조와 예시 |
| [examples.md](references/examples.md) | CLI 호출 예시 |
| [slides_demo.xml](references/slides_demo.xml) | 실제 PPT의 전체 XML |
| [slides_xml_schema_definition.xml](references/slides_xml_schema_definition.xml) | **전체 Schema 정의**(유일한 프로토콜 근거) |
| [lark-slides-xml-presentations-create.md](references/lark-slides-xml-presentations-create.md) | 빈 PPT 생성 명령 상세 |
| [lark-slides-xml-presentations-get.md](references/lark-slides-xml-presentations-get.md) | PPT 읽기 명령 상세 |
| [lark-slides-xml-presentation-slide-create.md](references/lark-slides-xml-presentation-slide-create.md) | 슬라이드 추가 명령 상세 |
| [lark-slides-xml-presentation-slide-delete.md](references/lark-slides-xml-presentation-slide-delete.md) | 슬라이드 삭제 명령 상세 |

> **주의**: md 내용이 `slides_xml_schema_definition.xml` 또는 `lark-cli schema slides.<resource>.<method>` 출력과 다르면 뒤의 두 가지를 기준으로 합니다.

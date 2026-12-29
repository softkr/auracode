
# slides +create (Lark 슬라이드 생성)

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

새 Lark 슬라이드 프레젠테이션을 생성하며, 선택적으로 페이지 내용을 한 번에 추가한다.

## 명령

```bash
# 빈 PPT 생성
lark-cli slides +create --title "프로젝트 보고"

# PPT 생성 + slide 페이지 추가
lark-cli slides +create --title "프로젝트 보고" --slides '[
  "<slide xmlns=\"http://www.larkoffice.com/sml/2.0\"><data><shape type=\"text\" topLeftX=\"80\" topLeftY=\"80\" width=\"800\" height=\"120\"><content textType=\"title\"><p>표지</p></content></shape></data></slide>",
  "<slide xmlns=\"http://www.larkoffice.com/sml/2.0\"><data><shape type=\"text\" topLeftX=\"80\" topLeftY=\"80\" width=\"800\" height=\"120\"><content textType=\"title\"><p>2페이지</p></content></shape></data></slide>"
]'

# 앱 신원으로 생성(현재 사용자 자동 승인)
lark-cli slides +create --title "프로젝트 보고" --as bot

# 미리보기(실행하지 않음)
lark-cli slides +create --title "프로젝트 보고" --slides '[...]' --dry-run
```

## 반환값

도구가 성공적으로 실행되면 다음 필드를 담은 JSON 객체를 반환한다.

- **`xml_presentation_id`**(string): 프레젠테이션의 고유 식별자. 이후 페이지를 추가할 때 이 ID가 필요
- **`title`**(string): 프레젠테이션 제목
- **`url`**(string, 선택): 프레젠테이션의 온라인 링크. 반환되면 반드시 사용자에게 보여 줄 것(drive 관련 권한 필요. 가져오지 못하면 이 필드는 반환되지 않음)
- **`revision_id`**(integer): 프레젠테이션 버전 번호
- **`slide_ids`**(string[], 선택): `--slides`를 전달했을 때만 반환되며, 추가에 성공한 페이지 ID 목록
- **`slides_added`**(integer, 선택): `--slides`를 전달했을 때만 반환되며, 추가에 성공한 페이지 수
- **`images_uploaded`**(integer, 선택): `--slides`에 `@<로컬 경로>` 자리표시자가 있을 때만 반환되며, 업로드한 이미지의 중복 제거 후 개수
- **`permission_grant`**(object, 선택): `--as bot`일 때만 반환되며, 현재 CLI 사용자에게 관리 권한이 자동으로 부여되었는지 알려 줌

> [!IMPORTANT]
> `--slides`를 전달하지 않으면 `slides +create`는 빈 프레젠테이션만 만든다. 생성 후 `xml_presentation.slide create`로 slide 내용을 페이지별로 추가해야 한다.
>
> `--slides`를 전달하면 CLI가 먼저 빈 프레젠테이션을 만든 뒤 `xml_presentation.slide create`를 페이지별로 호출해 추가한다. 어느 페이지 추가가 실패하면 CLI는 중단하고 오류를 내며, 이미 만든 프레젠테이션과 추가한 페이지는 남는다.
>
> `lark-cli slides +create --as bot`처럼 프레젠테이션을 **앱 신원(bot)으로 생성**하면, CLI가 **현재 CLI 사용자에게 해당 프레젠테이션의 `full_access`(관리 권한)를 자동으로 부여하려고 시도**한다.
>
> 앱 신원으로 생성하면 결과에 `permission_grant` 필드가 추가로 반환되어 승인 결과를 명확히 알려 준다.
> - `status = granted`: 현재 CLI 사용자가 해당 프레젠테이션의 관리 권한을 받음
> - `status = skipped`: 로컬에 사용할 수 있는 현재 사용자 `open_id`가 없어 자동 승인하지 않음
> - `status = failed`: 프레젠테이션은 생성되었지만 사용자 자동 승인에 실패함
>
> **owner 이전을 임의로 실행하지 마세요.** 사용자가 owner를 자신에게 이전해야 한다면 반드시 별도로 확인하세요.

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--title` | 아니요 | 프레젠테이션 제목(전달하지 않으면 기본값 "Untitled") |
| `--slides` | 아니요 | slide 내용 JSON 배열. 각 요소는 `<slide>` XML 문자열 하나(최대 10개. 10페이지를 넘으면 먼저 `+create`로 빈 PPT를 만든 뒤 `xml_presentation.slide create`로 페이지별 추가) |

## `--slides` 파라미터 형식

```json
[
  "<slide xmlns=\"http://www.larkoffice.com/sml/2.0\">...1페이지 XML...</slide>",
  "<slide xmlns=\"http://www.larkoffice.com/sml/2.0\">...2페이지 XML...</slide>"
]
```

JSON string 배열이며 각 요소는 slide 한 페이지의 전체 XML이다. CLI가 내부에서 API에 필요한 `{"slide": {"content": "..."}}` 형식으로 감싸 페이지별로 호출한다.

### 로컬 이미지: `@<path>` 자리표시자

`<img>` 요소의 `src` 속성이 `@`로 시작하면 CLI는 이를 로컬 파일 경로로 간주해 현재 프레젠테이션에 자동으로 업로드하고, 자리표시자를 반환된 `file_token`으로 교체한다.

```bash
lark-cli slides +create --as user --title "이미지 테스트" --slides '[
  "<slide xmlns=\"http://www.larkoffice.com/sml/2.0\"><data><img src=\"@./assets/chart.png\" topLeftX=\"100\" topLeftY=\"100\" width=\"320\" height=\"180\"/></data></slide>"
]'
```

동작:

- 경로는 **현재 작업 디렉터리**(CWD) 기준으로 해석하며 **CWD 안의 상대 경로여야 함**(예: `./pic.png`, `./assets/x.png`)
- 같은 이미지를 여러 번 참조해도 **한 번만 업로드**(경로 기준 중복 제거)
- `src`가 `@`로 시작하지 않으면 그대로 유지하지만 **`slides +media-upload`로 받은 `file_token`만 쓸 수 있음**. **http(s) 외부 링크 URL은 금지**: Lark slides 렌더링 쪽은 외부 이미지를 프록시하지 않아 외부 src는 대개 깨진 그림으로 보임. 웹 이미지를 쓰려면 먼저 CWD 안에 다운로드한 뒤 업로드 절차를 거쳐야 함
- 이미지 한 장은 최대 20 MB(slides upload API는 분할 업로드 미지원)
- 검증 단계에서 모든 자리표시자 파일의 존재와 크기를 확인. 파일이 없거나 한도를 넘으면 바로 오류를 내며 빈 PPT를 자리표시로 만들지 않음
- 빈 PPT 생성 → 모든 이미지 업로드 → token 교체 → slide를 페이지별 생성 순서로 실행

> [!IMPORTANT]
> **경로는 CWD 안이어야 함**: `@/abs/path/x.png`나 `@../up/x.png` 같은 경로는 CLI가 거부한다(`unsafe file path` 오류). 소재가 다른 디렉터리에 있으면 먼저 `cd`로 이동한 뒤 실행하세요.

### 기존 PPT에 이미지가 있는 새 페이지 추가

`+create --slides`는 PPT를 새로 만들 때만 `@` 자리표시자를 사용한다. 기존 PPT에 이미지가 있는 새 페이지를 추가하려면 두 단계로 나눠야 한다(CLI는 이 조합을 감싸 두지 않았음):

```bash
# 1) 이미지 업로드
TOKEN=$(lark-cli slides +media-upload --as user \
  --file ./pic.png --presentation $PRES_ID | jq -r .data.file_token)

# 2) 반환된 file_token으로 이미지가 있는 새 페이지 생성
lark-cli slides xml_presentation.slide create --as user \
  --params "{\"xml_presentation_id\":\"$PRES_ID\"}" \
  --data "{\"slide\":{\"content\":\"<slide xmlns=\\\"http://www.larkoffice.com/sml/2.0\\\"><data><img src=\\\"$TOKEN\\\" topLeftX=\\\"100\\\" topLeftY=\\\"100\\\" width=\\\"200\\\" height=\\\"200\\\"/></data></slide>\"}}"
```

## 생성 후속 단계

`--slides`를 쓰지 않았다면 `slides +create`가 반환한 `xml_presentation_id`를 이후 작업에 사용한다:

```bash
# 1단계: 빈 PPT 생성
PRES_ID=$(lark-cli slides +create --title "프로젝트 보고" | jq -r '.data.xml_presentation_id')

# 2단계: 페이지 추가(반환된 xml_presentation_id 사용)
lark-cli slides xml_presentation.slide create --as user \
  --params "{\"xml_presentation_id\":\"$PRES_ID\"}" \
  --data '{
    "slide": {
      "content": "<slide xmlns=\"http://www.larkoffice.com/sml/2.0\">...</slide>"
    }
  }'
```

## 흔한 오류

| 오류 코드 | 의미 | 해결 방법 |
|--------|------|----------|
| 400 | 파라미터 오류 | 파라미터 형식이 올바른지 확인 |
| 403 | 권한 부족 | `slides:presentation:create`와 `slides:presentation:write_only` scope가 있는지 확인 |

## 관련 명령

- [xml_presentation.slide create](lark-slides-xml-presentation-slide-create.md) — 슬라이드 페이지 추가
- [xml_presentations get](lark-slides-xml-presentations-get.md) — PPT 내용 읽기

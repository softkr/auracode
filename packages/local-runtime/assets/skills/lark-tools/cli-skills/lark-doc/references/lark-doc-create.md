
# docs +create (Lark 클라우드 문서 생성)

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

Lark-flavored Markdown 내용으로 새 Lark 클라우드 문서를 생성한다.

## 중요 안내
> **⚠️ 이 문서에서 언급하는 html 태그는 Markdown에서 이스케이프할 필요가 없습니다! 이스케이프하면 관련 표, Base, 화이트보드 등의 block 삽입이 실패합니다**

## 명령

```bash
# 간단한 문서 생성
lark-cli docs +create --title "프로젝트 계획" --markdown "## 목표\n\n- 목표 1\n- 목표 2"

# 지정한 폴더에 생성
lark-cli docs +create --title "회의록" --folder-token fldcnXXXX --markdown "## 논의 안건\n\n1. 진행 상황\n2. 계획"

# 위키 노드 아래에 생성
lark-cli docs +create --title "기술 문서" --wiki-node wikcnXXXX --markdown "## API 설명"

# 지식 공간 루트에 생성
lark-cli docs +create --title "개요" --wiki-space 7000000000000000000 --markdown "## 프로젝트 개요"

# 개인 위키에 생성
lark-cli docs +create --title "학습 노트" --wiki-space my_library --markdown "## 노트"
```

## 반환값

도구가 성공적으로 실행되면 다음 필드를 담은 JSON 객체를 반환한다.

- **`doc_id`**(string): 문서의 고유 식별자(token), 형식은 `doxcnXXXXXXXXXXXXXXXXXXX`
- **`doc_url`**(string): 문서 접근 링크, 브라우저에서 바로 열 수 있음
- **`message`**(string): 작업 결과 메시지, 예: "문서를 생성했습니다"
- **`permission_grant`**(object, 선택): `--as bot`일 때만 반환되며, 현재 CLI 사용자에게 관리 권한이 자동으로 부여되었는지 알려 줌

> [!IMPORTANT]
> 문서를 `wiki_node` 또는 `wiki_space` 아래에 생성하면, 반환되는 `doc_url`은 `/docx/...` 형태의 문서 링크가 아니라 `/wiki/...` 형태의 위키 링크일 수 있다.
> 이후에 [`lark-doc-media-insert`](lark-doc-media-insert.md)처럼 현재 `doc_id` 또는 `/docx/...` URL 자동 추출만 지원하는 skill을 호출해야 한다면, 이 `doc_url`을 그대로 재사용하지 말고 반환값의 `doc_id`를 우선 사용하세요.

> [!IMPORTANT]
> `lark-cli docs +create --as bot`처럼 문서를 **앱 신원(bot)으로 생성**하면, 문서 생성에 성공한 뒤 CLI가 **현재 CLI 사용자에게 해당 문서의 `full_access`(관리 권한)를 자동으로 부여하려고 시도**한다.
>
> 앱 신원으로 생성하면 결과에 `permission_grant` 필드가 추가로 반환되어 승인 결과를 명확히 알려 준다.
> - `status = granted`: 현재 CLI 사용자가 해당 문서의 관리 권한을 받음
> - `status = skipped`: 로컬에 사용할 수 있는 현재 사용자 `open_id`가 없어 자동 승인하지 않음. 사용자에게 먼저 `lark-cli auth login`을 완료하도록 안내한 뒤, AI / agent가 앱 신원(bot)으로 현재 사용자에게 계속 권한을 부여하게 할 수 있음
> - `status = failed`: 문서는 생성되었지만 사용자 자동 승인에 실패함. 실패 원인이 함께 전달되며, 나중에 다시 시도하거나 bot 신원으로 해당 문서를 계속 처리하라고 안내함
>
> `permission_grant.perm = full_access`는 해당 리소스에 "관리 권한"이 부여되었음을 뜻한다.
>
> **owner 이전을 임의로 실행하지 마세요.** 사용자가 owner를 자신에게 이전해야 한다면 반드시 별도로 확인하세요.

## 중요: 문서 생성 후 시각화 절차

문서에 빈 화이트보드(`<whiteboard type="blank"></whiteboard>`)가 포함되어 있으면 **반드시 다음 단계를 이어서 수행하세요**.

1. 반환값의 `data.board_tokens` 필드에서 새로 만든 모든 화이트보드의 token 기록
2. 즉시 [`lark-whiteboard`](../lark-whiteboard/SKILL.md) 기술로 전환
3. `whiteboard +update` 명령으로 각 화이트보드에 실제 내용 채우기(Mermaid/PlantUML/DSL)
4. 모든 화이트보드에 실제 내용이 있는 것을 확인해야 작업이 완료됨

**빈 화이트보드만 만드는 것으로는 부족합니다!** 빈 화이트보드만 만들고 내용을 채우지 않으면 작업은 미완료로 간주됩니다.

> ⚠️ **경고**: 반환값에 `board_tokens` 필드가 있는지 반드시 확인하세요. 있다면 빈 화이트보드가 만들어진 것이므로 반드시 내용을 이어서 채워야 합니다!

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--markdown` | 예 | 문서의 Markdown 내용(Lark-flavored Markdown 형식) |
| `--title` | 아니요 | 문서 제목 |
| `--folder-token` | 아니요 | 상위 폴더 token(`--wiki-node`, `--wiki-space`와 함께 사용 불가) |
| `--wiki-node` | 아니요 | 위키 노드 token 또는 URL(`--folder-token`, `--wiki-space`와 함께 사용 불가) |
| `--wiki-space` | 아니요 | 지식 공간 ID, 특수값 `my_library`는 개인 위키를 뜻함(`--folder-token`, `--wiki-node`와 함께 사용 불가) |

### markdown (필수)
문서의 Markdown 내용이며 Lark-flavored Markdown 형식을 사용한다.

이 도구를 호출할 때 전달하는 markdown 내용은 구조가 명확하고 스타일이 풍부하며 가독성이 높아야 한다. callout 강조 블록, 다단, 표, 이미지, 빈 화이트보드 등을 적절히 활용해 글과 그림이 어우러지게 하세요.

다음 원칙을 따라야 합니다.
- **명확한 구조**: 제목 계층은 4단계 이하, 핵심 정보는 Callout으로 강조
- **시각적 리듬**: 구분선, 다단, 표로 긴 텍스트 덩어리를 나누기
- **글과 그림의 조화**: 프로세스, 아키텍처, 스케치를 시각화해야 할 때는 이미지, 표, 빈 화이트보드를 우선 사용
- **절제와 여백**: Callout은 과하지 않게, 굵게 표시는 핵심 단어에만
- **능동적 화이트보드**: 문서에 아키텍처, 프로세스, 조직, 타임라인, 인과 같은 논리 관계가 있으면 빈 화이트보드를 능동적으로 삽입하고 이후 lark-whiteboard로 채우기. 단, 사용자가 텍스트만 원한다고 명확히 했거나 내용이 표에 더 적합하면 삽입하지 않음. 자세한 내용은 [화이트보드 필요 발굴](../SKILL.md#화이트보드-필요-발굴-능동-식별) 참고

사용자가 스타일이나 분위기를 명확히 요청하면 사용자의 요청을 우선해야 합니다!

**중요 안내**:
- **제목 중복 금지**: markdown 내용 첫머리에 title과 같은 1단계 제목을 쓰지 마세요! title 파라미터가 이미 문서 제목이므로 markdown은 본문부터 바로 시작해야 합니다
- **목차**: Lark가 자동 생성하므로 직접 추가할 필요 없음
- Markdown 문법은 Lark-flavored Markdown 규격을 따라야 함. 아래 "내용 형식" 장 참고
- 긴 문서를 만들 때는 `docs +update --mode append`와 함께 나누어 생성해 성공률을 높이는 것을 강력히 권장

### folder-token (선택)
상위 폴더의 token. 지정하지 않으면 문서는 사용자 개인 공간의 루트에 생성된다.

folder_token은 Lark 폴더 URL에서 얻을 수 있으며 형식은 `https://xxx.feishu.cn/drive/folder/fldcnXXXX`이고, 여기서 `fldcnXXXX`가 folder_token이다.

### wiki-node (선택)
위키 노드 token 또는 URL(선택, 전달하면 해당 노드 아래에 문서를 생성하며 folder-token, wiki-space와 함께 사용 불가)

wiki_node는 Lark 위키 페이지 URL에서 얻을 수 있으며 형식은 `https://xxx.feishu.cn/wiki/wikcnXXXX`이고, 여기서 `wikcnXXXX`가 wiki_node token이다.

### wiki-space (선택)
지식 공간 ID(선택, 전달하면 해당 공간의 루트에 문서를 생성. 특수값 `my_library`는 사용자의 개인 위키를 뜻함. wiki-node, folder-token과 함께 사용 불가)

wiki_space는 지식 공간 설정 페이지 URL에서 얻을 수 있으며 형식은 `https://xxx.feishu.cn/wiki/settings/7000000000000000000`이고, 여기서 `7000000000000000000`이 wiki_space ID이다.

**파라미터 우선순위**: wiki-node > wiki-space > folder-token

## 예시

### 예시 1: 간단한 문서 생성

```bash
lark-cli docs +create --title "프로젝트 계획" --markdown "## 프로젝트 개요\n\n새 프로젝트입니다.\n\n## 목표\n\n- 목표 1\n- 목표 2"
```

### 예시 2: Lark 확장 문법 사용

```bash
lark-cli docs +create --title "제품 요구 사항" --markdown '<callout emoji="💡" background-color="light-blue">\n중요 요구 사항 설명\n</callout>'
```

# 내용 형식

문서 내용은 **Lark-flavored Markdown** 형식을 사용한다. 표준 Markdown의 확장 버전으로, Lark 문서의 모든 블록 유형과 서식 있는 텍스트를 지원한다.

## 공통 규칙

- 표준 Markdown 문법을 기본으로 사용
- 사용자 정의 XML 태그로 Lark 고유 기능 구현(구체적인 태그는 각 기능 장 참고)
- 문자가 Markdown / Lark 서식 문법으로 해석될 때만 백슬래시로 이스케이프: ``* ~ ` $ [ ] < > { } | ^``
- 일반 텍스트의 단독 문자는 과도하게 이스케이프하지 않기. 예를 들어 `5 * 3`, `version~1.0`, `final_trajectory`는 보통 그대로 두어야 하며, `*기울임*`, `**굵게**`, `~~취소선~~`처럼 서식이 적용되는 표기를 글자 그대로 보여 주려 할 때만 이스케이프 필요

---

## 기본 블록 유형

### 텍스트 (단락)

```markdown
일반 텍스트 단락

단락 안의 **굵은 글씨**

여러 단락은 빈 줄로 구분한다.

가운데 정렬 텍스트 {align="center"}
오른쪽 정렬 텍스트 {align="right"}
```

**단락 정렬**: `{align="left|center|right"}` 문법 지원. 색상과 조합 가능: `{color="blue" align="center"}`

### 제목

Lark는 9단계 제목을 지원한다. H1-H6은 표준 Markdown 문법, H7-H9은 HTML 태그를 사용한다.

```markdown
# 1단계 제목
## 2단계 제목
### 3단계 제목
#### 4단계 제목
##### 5단계 제목
###### 6단계 제목
<h7>7단계 제목</h7>
<h8>8단계 제목</h8>
<h9>9단계 제목</h9>

# 색상 있는 제목 {color="blue"}
## 빨간색 제목 {color="red"}
# 가운데 정렬 제목 {align="center"}
## 파란색 가운데 정렬 제목 {color="blue" align="center"}
```

**제목 속성**: `{color="색상 이름"}`, `{align="left|center|right"}` 문법을 지원하며 조합 가능. 색상 값: red, orange, yellow, green, blue, purple, gray. 이 기능은 신중하게 사용하세요.

### 목록

순서 있는 목록, 순서 없는 목록의 중첩은 tab 또는 공백 2칸으로 들여쓴다.

```markdown
- 순서 없는 항목1
  - 순서 없는 항목1.a
  - 순서 없는 항목1.b

1. 순서 있는 항목1
2. 순서 있는 항목2

- [ ] 할 일
- [x] 완료
```

### 인용 블록

```markdown
> 인용문입니다
> 여러 줄에 걸칠 수 있습니다

> 인용문 안에서 **굵게**와 *기울임* 등의 서식을 지원합니다
```

### 코드 블록

**주의**: 펜스 코드 블록(` ``` `)만 지원하며 들여쓰기 코드 블록은 지원하지 않음.

````markdown
```python
print("Hello")
```
````

지원 언어: python, javascript, go, java, sql, json, yaml, shell 등.

### 구분선

```markdown
---
```

---

## 서식 있는 텍스트 형식

### 텍스트 스타일

`**굵게**` `*기울임*` `~~취소선~~` `` `인라인 코드` `` `<u>밑줄</u>`

### 글자 색상

`<text color="red">빨간색</text>` `<text background-color="yellow">노란색 배경</text>`

지원: red, orange, yellow, green, blue, purple, gray

### 링크

`[링크 텍스트](https://example.com)` (앵커 링크 미지원)

### 인라인 수식 (LaTeX)

`$E = mc^2$`(`$` 앞뒤에 공백 필요) 또는 `<equation>E = mc^2</equation>`(제한 없음, 권장)

---

## 고급 블록 유형

### 강조 블록 (Callout)

```html
<callout emoji="✅" background-color="light-green" border-color="green">
**서식이 적용된** 내용을 지원하며 여러 블록을 담을 수 있음
</callout>
```

**속성**: emoji (✅ ⚠️ 💡 같은 emoji 문자 사용), background-color, border-color, text-color

**배경색**: light-red/red, light-blue/blue, light-green/green, light-yellow/yellow, light-orange/orange, light-purple/purple, pale-gray/light-gray/dark-gray

**자주 쓰는 조합**: 💡light-blue(팁) ⚠️light-yellow(경고) ❌light-red(위험) ✅light-green(성공)

**제한**: callout 하위 블록은 텍스트, 제목, 목록, 할 일, 인용만 지원. 코드 블록, 표, 이미지는 미지원.

### 다단 (Grid)

비교, 나란히 보여 주기에 적합. 2-5열 지원:

#### 2단 (균등 너비)

```html
<grid cols="2">
<column>

왼쪽 단 내용

</column>
<column>

오른쪽 단 내용

</column>
</grid>
```

#### 3단 사용자 지정 너비

```html
<grid cols="3">
<column width="20">왼쪽 단(20%)</column>
<column width="60">가운데 단(60%)</column>
<column width="20">오른쪽 단(20%)</column>
</grid>
```

**속성**: `cols`(열 수 2-5), `width`(열 너비 백분율, 합계 100, 균등 너비면 생략 가능)

### 표

#### 표준 Markdown 표

```markdown
| 열 1 | 열 2 | 열 3 |
|------|------|------|
| 셀 1 | 셀 2 | 셀 3 |
| 셀 4 | 셀 5 | 셀 6 |
```

#### Lark 확장 표

셀에 복잡한 내용(목록, 코드 블록, 강조 블록 등)이 필요할 때 사용한다.

**계층 구조**(반드시 엄격히 준수):
```
<lark-table>                    <- 표 컨테이너
  <lark-tr>                     <- 행(직접 자식 요소는 lark-tr만 가능)
    <lark-td>내용</lark-td>     <- 셀(직접 자식 요소는 lark-td만 가능)
    <lark-td>내용</lark-td>     <- 행마다 lark-td 개수가 같아야 함!
  </lark-tr>
</lark-table>
```

**속성**:
- `column-widths`: 열 너비, 쉼표로 구분한 픽셀 값, 전체 너비 약 730
- `header-row`: 첫 행이 머리글인지 여부(`"true"` 또는 `"false"`)
- `header-column`: 첫 열이 머리글인지 여부(`"true"` 또는 `"false"`)

**셀 작성법**: 내용 앞뒤에 반드시 빈 줄 필요
```html
<lark-td>

여기에 내용 작성

</lark-td>
```

**전체 예시**(2행 3열):
```html
<lark-table column-widths="200,250,280" header-row="true">
<lark-tr>
<lark-td>

**머리글1**

</lark-td>
<lark-td>

**머리글2**

</lark-td>
<lark-td>

**머리글3**

</lark-td>
</lark-tr>
<lark-tr>
<lark-td>

일반 텍스트

</lark-td>
<lark-td>

- 목록 항목1
- 목록 항목2

</lark-td>
<lark-td>

코드 내용

</lark-td>
</lark-tr>
</lark-table>
```

**제한**: 셀 안에서는 Grid와 중첩 표 미지원

**셀 병합**: 읽을 때 `rowspan/colspan` 속성이 반환되며, 생성은 아직 미지원

**금지**:
- Markdown 표 문법(`|---|`) 혼용
- `<br/>`(으)로 줄 바꿈
- `<lark-td>` 태그 누락

### 이미지

```html
<image url="https://example.com/image.png" width="800" height="600" align="center" caption="이미지 설명 텍스트"/>
```

**속성**: url (필수, 시스템이 자동으로 다운로드해 업로드), width, height, align (left/center/right), caption

**주의**: `token` 속성을 직접 사용하는 방식(예: `<image token="xxx"/>`)은 지원하지 않으며 URL 방식만 지원한다. 시스템이 이미지를 자동으로 다운로드해 Lark에 업로드한다.

PNG/JPG/GIF/WebP/BMP 지원, 최대 10MB

**이미지/파일 삽입 방식 선택**:
- **공개 접근 가능한 이미지 URL이 있는 경우** → `docs +create` / `docs +update`의 markdown에서 `<image url="..."/>`를 바로 사용해 한 번에 처리
- **로컬 이미지나 파일** → 먼저 `docs +create` / `docs +update`로 문서 텍스트를 생성하거나 갱신한 뒤, `lark-doc-media-insert`(docs +media-insert)로 로컬 이미지나 파일을 문서 끝에 추가

### 파일

```html
<file url="https://example.com/document.pdf" name="문서.pdf" view-type="1"/>
```

**속성**:
- url (파일 URL, 필수, 시스템이 자동으로 다운로드해 업로드)
- name (파일 이름, 필수)
- view-type (1=카드 뷰, 2=미리보기 뷰, 선택)

**주의**: `token` 속성을 직접 사용하는 방식(예: `<file token="xxx"/>`)은 지원하지 않음

### 화이트보드

빈 화이트보드를 만들 때는 markdown에 `<whiteboard type="blank"></whiteboard>`를 바로 작성한다.

자연어 요청 예시:
- "빈 화이트보드 하나가 있는 문서를 만들어 줘"
- "문서를 만들고 빈 화이트보드 두 개를 넣어 줘"

```bash
# 빈 화이트보드 하나가 있는 문서 생성
lark-cli docs +create --title "빈 화이트보드 예시" --markdown '<whiteboard type="blank"></whiteboard>'
```

```html
<whiteboard type="blank"></whiteboard>
```

빈 화이트보드를 한 번에 여러 개 만들려면 같은 markdown 안에 태그를 여러 번 반복한다.

```html
<whiteboard type="blank"></whiteboard>
<whiteboard type="blank"></whiteboard>
```

#### 화이트보드 읽기

읽을 때는 `<whiteboard>` 태그가 반환된다.

```html
<whiteboard token="xxx" align="center" width="800" height="600"/>
```

**중요 안내**:
- 빈 화이트보드를 만들 때는 `<whiteboard type="blank"></whiteboard>`를 그대로 사용
- 읽을 때는 token만 얻을 수 있으며, media-download로 내용을 볼 수는 있지만 화이트보드 내부 내용을 직접 읽어 낼 수는 없음
- 화이트보드 편집: [SKILL.md](../SKILL.md#중요-안내-화이트보드-편집) 참고

### Base

```html
<bitable view="table"/>
<bitable view="kanban"/>
```

**속성**: view (table/kanban, 기본값 table)

**주의**: token은 읽기 전용 속성이며 생성 시 지정할 수 없다. 빈 Base만 만들 수 있고, 생성한 뒤 데이터를 직접 추가한다.

### 채팅 카드 (ChatCard)

```html
<chat-card id="oc_xxx" align="center"/>
```

**속성**: id (형식 oc_xxx, 필수), align (left/center/right)

### 임베드 웹페이지 (Iframe)

```html
<iframe url="https://example.com/survey?id=123" type="12"/>
```

**속성**: url (필수), type (컴포넌트 유형 숫자, 필수)

**type 열거값**: 1=Bilibili, 2=Xigua, 3=Youku, 4=Airtable, 5=Baidu Map, 6=Amap, 8=Figma, 9=Modao, 10=Canva, 11=CodePen, 12=Lark 설문, 13=Jinshuju

**중요 안내**: 위에 나열한 웹페이지 유형만 지원한다. 일반 웹페이지 링크는 Markdown 링크 형식 `[링크 텍스트](URL)`을 대신 사용하세요.

### 링크 미리보기 (LinkPreview)

```html
<link-preview url="메시지 링크" type="message"/>
```

현재 메시지 링크만 지원하며, 읽기만 지원하고 생성은 지원하지 않음

### 인용 컨테이너 (QuoteContainer)

```html
<quote-container>
인용 컨테이너 내용
</quote-container>
```

quote 인용 블록과 달리 인용 컨테이너는 컨테이너 유형이라 여러 하위 블록을 담을 수 있음

---

## 고급 기능 블록

### 스프레드시트 (Sheet)

```html
<sheet rows="5" cols="5"/>
<sheet/>
```

**속성**: rows (행 수, 기본값 3, 최대 9), cols (열 수, 기본값 3)

**주의**: token은 읽기 전용 속성이며 생성 시 지정할 수 없다. 빈 스프레드시트만 만들 수 있고, 생성한 뒤 Sheet API로 데이터를 조작한다.

### 읽기 전용 블록 유형

다음 블록 유형은 읽기만 지원하고 생성은 지원하지 않는다.

| 블록 유형 | 태그 | 설명 |
|--------|------|------|
| 마인드 노트 | `<mindnote token="xxx"/>` | 자리표시 정보만 조회 |
| 흐름도/UML | `<diagram type="1"/>` | type: 1=흐름도, 2=UML |
| AI 템플릿 | `<ai-template/>` | 내용 없는 자리표시 블록 |

### 작업 블록

```html
<task task-id="xxx" members="ou_123, ou_456" due="2025-01-01">작업 제목</task>
```

### 동기화 블록

```html
<!-- 원본 동기화 블록 -->
<source-synced align="1">하위 블록 내용...</source-synced>

<!-- 참조 동기화 블록 -->
<reference-synced source-block-id="xxx" source-document-id="yyy">원본 내용...</reference-synced>
```

### 문서 위젯 (AddOns)

```html
<add-ons component-type-id="blk_xxx" record='{"key":"value"}'/>
```

### Wiki 하위 페이지 목록 (SubPageList)

```html
<sub-page-list wiki="wiki_xxx"/>
```

위키 문서 생성에서만 지원하며, 현재 페이지의 wiki token을 전달해야 함

### 의제 (Agenda)

```html
<agenda>
  <agenda-item>
    <agenda-title>의제 제목</agenda-title>
    <agenda-content>의제 내용</agenda-content>
  </agenda-item>
</agenda>
```

### OKR 시리즈

```html
<okr id="okr_xxx">
  <objective id="obj_1">
    <kr id="kr_1"/>
  </objective>
</okr>
```

user_access_token 생성만 지원하며, 상세 작업에는 OKR API를 사용해야 함

---

## 멘션과 참조

### 사용자 멘션

```html
<mention-user id="ou_xxx"/>
```

**속성**: id (사용자 open_id, 형식 ou_xxx)

문서에 `@김민수` 같은 형식을 직접 쓰지 말고, search-user로 사용자의 id를 가져와 `mention-user`를 사용해야 합니다.

### 문서 멘션

```html
<mention-doc token="doxcnXXX" type="docx">문서 제목</mention-doc>
```

**속성**: token (문서 token), type (docx/sheet/bitable)

---

## 날짜와 시간

### 날짜 알림 (Reminder)

```html
<reminder date="2025-12-31T18:00+08:00" notify="true" user-id="ou_xxx"/>
```

**속성**:
- date (필수): `YYYY-MM-DDTHH:mm+HH:MM`, 시간대 오프셋이 있는 ISO 8601
- notify (true/false): 알림 전송 여부
- user-id (필수): 생성자 사용자 ID

---

## 수학 표현식

### 블록 수식 (LaTeX)

````markdown
$$
\int_{0}^{\infty} e^{-x^2} dx = \frac{\sqrt{\pi}}{2}
$$
````

### 인라인 수식

```markdown
아인슈타인 방정식: $E = mc^2$ ($ 앞뒤에 공백 필요, 바로 안쪽에는 공백 불가)
```

---

## 작성 가이드

### 상황별 빠른 참조

| 상황 | 권장 컴포넌트 | 설명 |
|------|----------|------|
| 핵심 안내/경고 | Callout | 파란색 팁, 노란색 경고, 빨간색 위험 |
| 비교/나란히 표시 | Grid 다단 | 2-3열이 가장 좋고 Callout과 함께 쓰면 더 눈에 띔 |
| 데이터 요약 | 표 | 단순하면 Markdown, 복잡한 중첩은 lark-table |
| 단계 설명 | 순서 있는 목록 | 하위 단계 중첩 가능 |
| 타임라인/버전 | 순서 있는 목록 + 굵은 날짜 | 마일스톤, 버전 기록에 적합 |
| 코드 표시 | 코드 블록 | 언어 표기, 적절히 주석 추가 |
| 지식 카드 | Callout + emoji | 개념 설명, 작은 팁에 사용 |
| 인용 설명 | 인용 블록 > | 원문, 명언 인용 |
| 용어 대조 | 2열 표 | 중국어-영어, 약어-전체 명칭 등 |
| 아키텍처/프로세스/조직/타임라인/인과 | **빈 화이트보드** | 능동적으로 삽입하고 lark-whiteboard로 그리기(사용자가 텍스트만 원한다고 했거나 데이터 밀집 표인 경우 제외) |

---

## 모범 사례

- **빈 줄 구분**: 서로 다른 블록 유형은 빈 줄로 구분
- **이스케이프 문자**: 문자가 서식을 유발할 때만 `\`로 이스케이프. 예를 들어 글자 그대로 `*기울임*`을 출력하려면 `\*기울임\*`로 작성. 하지만 `5 * 3`, `version~1.0`, `final_trajectory` 같은 일반 텍스트는 보통 이스케이프 불필요
- **이미지**: URL을 사용하면 시스템이 자동으로 다운로드해 업로드
- **다단**: 열 너비 합계는 100이어야 함
- **표 선택**: 단순 데이터는 Markdown, 복잡한 중첩은 `<lark-table>` 사용
- **멘션**: @사용자는 `<mention-user>`, @문서는 `<mention-doc>` 사용
- **목차**: Lark가 자동 생성하므로 직접 추가할 필요 없음

## 참고

- [lark-doc-fetch](lark-doc-fetch.md) — 문서 가져오기
- [lark-doc-update](lark-doc-update.md) — 문서 업데이트
- [lark-doc-media-insert](lark-doc-media-insert.md) — 문서에 이미지/파일 삽입
- [lark-shared](../../lark-shared/SKILL.md) — 인증과 전역 파라미터

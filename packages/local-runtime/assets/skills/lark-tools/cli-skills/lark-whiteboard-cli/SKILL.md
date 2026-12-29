---
name: lark-whiteboard-cli
description: >
  사용자가 Lark 화이트보드로 아키텍처 다이어그램, 순서도, 마인드맵, 시퀀스 다이어그램 또는 기타 시각화 차트를 그려 달라고 요청하거나 이를 사용할 때 이 skill을 whiteboard-cli 차트 레이아웃 설계 가이드로 사용하세요
compatibility: Requires Node.js 18+
metadata:
  requires:
    bins: ["lark-cli"]
---

> [!NOTE]
> **환경 의존성**: 화이트보드를 그리려면 `@larksuite/whiteboard-cli`(화이트보드 Node.js CLI 도구)와 `lark-cli`(LarkSuite CLI 도구)가 필요합니다.
> 실행에 실패하면 수동으로 설치한 뒤 다시 시도하세요: `npm install -g @larksuite/whiteboard-cli@^0.2.0`

> [!IMPORTANT]
> `npm install`로 새 의존성을 설치하기 전에 반드시 사용자의 동의를 받으세요!


## Workflow

> **이것은 웹페이지가 아니라 화이트보드입니다.** 화이트보드는 무한 캔버스에 요소를 자유롭게 배치하며, flex 레이아웃은 선택적 보강 수단입니다.

```
Step 1: 라우팅 & 지식 읽기
  - 렌더링 경로 판단(라우팅 표 참조): Mermaid인가 DSL인가?
  - 해당 scene 가이드 읽기 — 구조적 특징과 레이아웃 전략 파악
  - 레이아웃 전략(아래 빠른 판단 참조)과 구성 방식 결정
  - references/ 핵심 모듈 읽기 — 문법, 레이아웃, 배색, 타이포그래피, 연결선

Step 2: 전체 DSL 생성(색상 포함)
  - content.md에 따라 정보량과 그룹 구성 계획
  - layout.md에 따라 레이아웃 패턴과 간격 선택
  - 차트를 더 직관적으로 만들려면 아이콘 사용을 권장합니다. `npx -y @larksuite/whiteboard-cli@^0.2.0 --icons`를 실행해 사용 가능한 아이콘을 확인하고 알맞은 것을 고르세요. 다만 과도하게 쓰거나 모든 차트에 아이콘을 넣지는 말고, 차트 유형과 내용에 따라 사용 여부를 정하세요
  - style.md에 따라 색칠(사용자가 지정하지 않으면 기본 클래식 팔레트 사용)
  - schema.md 문법으로 완전한 JSON 출력
  - 연결선은 connectors.md, 타이포그래피는 typography.md 참조

  주의: 일부 도형(피시본/플라이휠/막대/꺾은선 등)은 scene 가이드의 스크립트 템플릿에 따라 .js 스크립트를 작성해 JSON을 생성해야 합니다:
    1. 산출물 디렉터리 ./diagrams/YYYY-MM-DDTHHMMSS/ 생성
    2. 스크립트를 diagram.gen.js로 저장하고 node diagram.gen.js를 실행해 diagram.json 생성
    3. 생성된 diagram.json으로 Step 3 진행

Step 3: 렌더링 & 심사 → 전달
  - 렌더링 전 자체 점검(아래 체크리스트 참조)
  - PNG를 렌더링해 확인:
    · 정보가 온전한가? 레이아웃이 적절한가? 배색이 조화로운가?
    · 글자가 잘리지 않았는가? 연결선이 교차하지 않는가?
  - 문제 있음 → 증상 표에 따라 수정 → 다시 렌더링(최대 2회)
  - 2회 후에도 심각한 문제가 있음 → Mermaid 경로 폴백 검토
  - 문제 없음 → 전달:
    · 사용자가 Lark 업로드를 요청 → 아래 ”Lark 화이트보드 업로드” 섹션의 설명 참조
    · 사용자가 지정하지 않음 → PNG 이미지를 사용자에게 보여 주기
```

**레이아웃 전략 빠른 판단**(자세한 내용은 `references/layout.md` 참조):

먼저 **주 레이아웃**을 정하고 하위 레이아웃을 정합니다. **구조화된 정보**는 Flex를, **관계 흐름**은 Dagre를 우선하고, **유연한 위치 지정**에는 절대 레이아웃을 사용합니다.

Dagre / Flex의 구체적인 경계, 위험한 패턴, 혼합 레이아웃 원칙은 `references/layout.md`를 기준으로 합니다. scene 파일은 장면별 차이만 설명하며 공통 레이아웃 규칙을 반복 정의하지 않습니다.

> **구성 방식은 강제 제약입니다**: scene 가이드가 "스크립트 생성"을 요구하면, 반드시 먼저 스크립트(.js)를 작성하고 `node`로 실행해 JSON 파일을 만드세요. 절대 좌표 장면(피시본, 플라이휠, 막대, 꺾은선 차트 등)의 좌표는 수학적 계산이 필요하며, JSON을 직접 손으로 쓰면 노드가 겹치거나 연결선이 도형을 관통하기 쉽습니다.
---

## 렌더링 경로 선택(DSL or Mermaid)

| 차트 유형     | 경로        | 이유                |
| ------------ | ----------- | ------------------- |
| 마인드맵     | **Mermaid** | 방사형 구조 자동 배치    |
| 시퀀스 다이어그램       | **Mermaid** | 참여자+메시지 자동 정렬 |
| 클래스 다이어그램         | **Mermaid** | 클래스 관계 자동 배치      |
| 원형 차트         | **Mermaid** | Mermaid 기본 지원    |
| 기타 모든 유형 | **DSL**     | 스타일과 레이아웃 정밀 제어  |

**라우팅 규칙**:
1. **자동 Mermaid**: 마인드맵, 시퀀스 다이어그램, 클래스 다이어그램, 원형 차트 → 기본적으로 Mermaid 사용
2. **명시적 Mermaid**: 사용자 입력에 Mermaid 문법이 포함됨 → Mermaid 사용
3. **DSL 경로**: 그 외 모든 유형 → 핵심 모듈을 먼저 읽고 해당 장면 가이드를 읽기

**Mermaid 경로**: `scenes/mermaid.md`를 참조해 `.mmd` 파일을 작성하고, DSL 모듈은 건너뜁니다.
**DSL 경로**: Workflow 3단계에 따라 실행합니다.

---

## 모듈 색인

### 핵심 참조(DSL 경로 필독)

| 모듈     | 파일                       | 설명                            |
| -------- | -------------------------- | ------------------------------- |
| DSL 문법 | `references/schema.md`     | 노드 유형, 속성, 크기 값          |
| 콘텐츠 기획 | `references/content.md`    | 정보 추출, 밀도 결정, 연결선 사전 판단    |
| 레이아웃 시스템 | `references/layout.md`     | 그리드 방법론, Flex 매핑, 간격 규칙 |
| 타이포그래피 규칙 | `references/typography.md` | 글꼴 크기 계층, 정렬, 줄 간격            |
| 연결선 시스템 | `references/connectors.md` | 토폴로지 계획, 앵커 선택              |
| 배색 시스템 | `references/style.md`      | 다중 팔레트, 시각적 계층                |


### 장면 가이드(유형에 따라 하나 골라 읽기)

| 차트 유형    | 파일                     | 적용 장면                               |
| ----------- | ------------------------ | -------------------------------------- |
| 아키텍처 다이어그램      | `scenes/architecture.md` | 계층형 아키텍처, 마이크로서비스 아키텍처                   |
| 조직도  | `scenes/organization.md` | 회사 조직, 트리 계층                     |
| 스윔레인 다이어그램      | `scenes/swimlane.md`     | 역할 간 프로세스, 시스템 간 상호작용 프로세스, 엔드 투 엔드 흐름 |
| 비교도      | `scenes/comparison.md`   | 방안 비교, 기능 매트릭스                     |
| 피시본 다이어그램      | `scenes/fishbone.md`     | 인과 분석, 근본 원인 분석                     |
| 세로 막대 차트      | `scenes/bar-chart.md`    | 세로 막대 차트, 가로 막대 차트                         |
| 꺾은선 차트      | `scenes/line-chart.md`   | 꺾은선 차트, 추세 차트                         |
| 트리 차트      | `scenes/treemap.md`      | 트리맵, 계층별 비중                     |
| 퍼널 차트      | `scenes/funnel.md`       | 전환 퍼널, 영업 퍼널                     |
| 피라미드 다이어그램    | `scenes/pyramid.md`      | 계층 구조, 욕구 단계                     |
| 순환/플라이휠 다이어그램 | `scenes/flywheel.md`     | 성장 플라이휠, 폐쇄 루프 흐름                     |
| 마일스톤      | `scenes/milestone.md`    | 타임라인, 버전 변천                       |
| 순서도      | `scenes/flowchart.md`    | 업무 흐름, 상태 머신, 조건 분기가 있는 흐름       |
| Mermaid     | `scenes/mermaid.md`      | 마인드맵, 시퀀스 다이어그램, 클래스 다이어그램, 원형 차트           |

---

## 파일 산출물 규칙

그릴 때마다 `./diagrams/` 아래에 현재 시각으로 하위 디렉터리(형식 `YYYY-MM-DDTHHMMSS`)를 만들며, 디렉터리 안의 파일 이름은 고정입니다. 사용자가 저장 경로를 지정했으면 그에 따릅니다.

```
./diagrams/
  2026-03-27T143000/      ← 시각에 따라 자동 생성, 이름을 지을 필요 없음
    diagram.json          ← DSL(CLI 입력)
    diagram.gen.js        ← 좌표 계산 스크립트(스크립트 구성 방식에만 해당)
    diagram.png           ← 최종 이미지
    diagram.mmd           ← Mermaid 소스(Mermaid 경로에만 해당)
```

## CLI 명령

**사용 가능한 아이콘 보기**:
```bash
npx -y @larksuite/whiteboard-cli@^0.2.0 --icons
```

**렌더링**:
```bash
npx -y @larksuite/whiteboard-cli@^0.2.0 -i ./diagrams/2026-03-27T143000/diagram.json -o ./diagrams/2026-03-27T143000/diagram.png    # DSL
npx -y @larksuite/whiteboard-cli@^0.2.0 -i ./diagrams/2026-03-27T143000/diagram.mmd -o ./diagrams/2026-03-27T143000/diagram.png     # Mermaid
```

**Lark 화이트보드 업로드**:

> 업로드에는 Lark 인증이 필요합니다. 인증 또는 권한 오류가 발생하면 [`../lark-shared/SKILL.md`](../lark-shared/SKILL.md)를 읽고 로그인과 권한 처리 방법을 확인하세요.

**1단계: 화이트보드 Token 받기**

| 사용자가 준 것                       | Token을 얻는 방법                                                                                                                                                 |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 화이트보드 Token(`XXX`)                | 그대로 사용                                                                                                                                                       |
| 문서 URL 또는 doc_id, 문서에 이미 화이트보드가 있음 | `lark-cli docs +fetch --doc <URL> --as user`, 반환된 `<whiteboard token=”XXX”/>`에서 token 추출                                                                |
| 문서 URL 또는 doc_id, 화이트보드를 새로 만들어야 함   | `lark-cli docs +update --doc <doc_id> --mode append --markdown '<whiteboard type=”blank”></whiteboard>' --as user`, 응답의 `data.board_tokens[0]`에서 token을 가져옴 |

Lark 문서 생성, 읽기 등 그 밖의 작업은 lark-doc skill [`../lark-doc/SKILL.md`](../lark-doc/SKILL.md)을 참조하세요.

**2단계: 업로드**

> [!CAUTION]
> **MANDATORY PRE-FLIGHT CHECK (업로드 전 강제 차단 점검)**
> **이미 존재하는 화이트보드 Token**에 내용을 쓰려 할 때는 업로드 명령을 바로 실행하는 것이 **절대 금지**입니다! 반드시 다음 두 단계를 엄격히 따르세요:
> **Dry Run 강제 실행(상태 탐지)**
> 먼저 명령에 `--overwrite --dry-run` 인자를 추가해 화이트보드의 현재 상태를 탐지해야 합니다. 예시 명령:
> ```bash
> npx -y @larksuite/whiteboard-cli@^0.2.0 --to openapi -i <입력 파일> --format json | lark-cli whiteboard +update --whiteboard-token <Token> --source - --overwrite --dry-run --as user
> ```
>
> **결과를 해석하고 차단**
> - Dry Run의 출력 로그를 꼼꼼히 읽으세요.
> - **로그에 `XX whiteboard nodes will be deleted`가 있으면**: 화이트보드가 **비어 있지 않으며**, 지금 작업은 사용자의 기존 차트를 덮어써 파괴합니다!
> - **즉시 작업을 중단하고**, `AskUserQuestion` 도구(또는 직접 답변)로 사용자에게 확인해야 합니다: ”대상 화이트보드가 비어 있지 않아, 계속 업데이트하면 기존 XX개 노드가 지워집니다. 덮어쓰시겠습니까?”
> - 사용자가 ”덮어쓰기 동의”를 명확히 승인한 뒤에만 `--dry-run`을 제거하고 실제 업로드를 실행할 수 있습니다.
> - 사용자가 덮어쓰지 말고 화이트보드 내용을 업데이트해 달라고 할 수도 있습니다. 이 경우 `--overwrite`와 `--dry-run` 인자를 제거하고 업로드하세요.

```bash
npx -y @larksuite/whiteboard-cli@^0.2.0 --to openapi -i <입력 파일> --format json | lark-cli whiteboard +update --whiteboard-token <화이트보드Token> --source - --yes --as user
```
> 화이트보드는 한 번 업로드하면 수정할 수 없습니다. 앱 신원으로 업로드해야 하면 `--as user`를 `--as bot`으로 바꾸세요.
> 화이트보드가 비어 있지 않으면 먼저 `--overwrite --dry-run`을 추가해 삭제될 노드 수를 확인하고, 사용자 확인 후 `--dry-run`을 제거해 실행하세요.

레이아웃을 네이티브 OpenAPI json 형식으로 출력한 뒤 lark-cli로 Lark 화이트보드에 가져올 수도 있습니다. lark-cli로 화이트보드를 다루는 다른 방법은 [../lark-whiteboard/SKILL.md](../lark-whiteboard/SKILL.md)를 참조하세요

**증상→수정 표**(시각 심사에서 문제를 발견했을 때 참조):

| 보이는 문제         | 고칠 것                              |
| ------------------ | ----------------------------------- |
| 글자가 잘림         | height를 fit-content로 변경             |
| 글자가 컨테이너 오른쪽으로 넘침   | width를 늘리거나 글을 줄임              |
| 노드가 겹치거나 붙음       | gap 늘리기                            |
| 노드가 한데 뭉침       | padding과 gap 늘리기                 |
| 연결선이 노드를 관통      | fromAnchor/toAnchor를 조정하거나 간격 늘리기 |
| 넓은 빈 공간         | 바깥 frame 너비 줄이기                 |
| 글자와 배경색이 너무 비슷 | fillColor 또는 textColor 조정         |
| 레이아웃이 전체적으로 왼쪽/오른쪽으로 치우침  | 절대 위치의 x좌표를 조정해 내용을 가운데로     |

---

## 렌더링 전 자체 점검

DSL을 생성한 뒤 렌더링하기 전에 빠르게 확인하세요:

- [ ] 그룹마다 다른 색을 사용했는가? 같은 그룹의 노드 스타일이 완전히 일치하는가?
- [ ] 바깥은 옅은 배경, 안쪽은 흰 노드인가? (바깥은 무겁게, 안은 가볍게)
- [ ] 모든 노드에 테두리(borderWidth=2)가 있는가? 배경 위에서 글자가 또렷이 읽히는가?
- [ ] 연결선은 유색이 아닌 회색(#BBBFC4)인가?
- [ ] 모든 frame에 layout 속성을 썼는가? gap과 padding을 모두 명시했는가?
- [ ] 글자가 있는 노드의 height가 fit-content인가? connector가 최상위 nodes 배열에 있는가?

---

## 핵심 제약 빠른 참조

> 가장 자주 틀리는 규칙으로, 하위 모듈 파일을 읽지 않더라도 반드시 지켜야 합니다.

1. **글자가 있는 노드의 height는 반드시 `'fit-content'` 사용** — 숫자를 고정하면 글자가 잘림
2. **`fill-container`는 flex 부모 컨테이너 안에서만 유효** — `layout: 'none'`에서는 너비가 0으로 퇴화
3. **`layout: 'none'` 컨테이너는 반드시 고정 너비와 높이를 가져야 함** — `fit-content`로 쓰지 말 것
4. **connector는 반드시 최상위 nodes 배열에 둘 것** — frame children 안에 중첩 불가
5. **레이어 순서** — 배열 순서 = 그리는 순서. 뒤에 정의한 요소일수록 레이어가 높아 앞에 정의한 요소를 덮는다. 겹침/플로팅/주석 요소는 반드시 배열 끝에 둘 것.
6. **flex 컨테이너 안의 x/y는 완전히 무시됨** — 자유 배치가 필요하면 `layout: 'none'`을 쓰거나 최상위 nodes에 둘 것
7. **Dagre 하위 컨테이너는 기본적으로 불투명 노드** — 바깥 연결선은 내부 하위 노드를 지정할 수 없음(엔진이 자동으로 외곽으로 리디렉션). 관통이 필요하면 `layout: "dagre"` + `layoutOptions: { isCluster: true }`를 선언

❌ 치명적 오류: flex 컨테이너 안에서 x/y 설정, 좌표가 적용되지 않고 노드가 순서대로 배열됨
```json
{ "type": "frame", "layout": "vertical", "children": [
  { "type": "rect", "x": 100, "y": 0, "text": "서울" },
  { "type": "rect", "x": 540, "y": 0, "text": "부산" }
]}
```
✅ 올바름: `layout: "none"`을 쓰거나 최상위 nodes에 두고 x/y로 배치.

❌ 치명적 오류: `layout: "none"` 컨테이너 자체에 `width: "fit-content", height: "fit-content"`를 쓰고 내부에 절대 좌표 노드를 배치

✅ 올바름: 절대 위치 컨테이너에 먼저 고정 너비와 높이를 주고, 내부에서 x/y로 하위 노드를 배치.

---
name: lark-minutes
version: 1.0.0
description: "Lark Minutes: Minutes 관련 기본 기능. 1.Minutes 목록 조회(키워드/소유자/참석자/기간별); 2.Minutes 기본 정보 조회(제목, 커버, 길이 등); 3.Minutes 오디오/비디오 파일 다운로드; 4.Minutes 관련 AI 산출물 조회(요약, 할 일, 챕터). Lark Minutes URL 형식: http(s)://<host>/minutes/<minute-token>"
metadata:
  requires:
    bins: ["lark-cli"]
  cliHelp: "lark-cli minutes --help"
---

# minutes (v1)

**CRITICAL — 시작하기 전에 MUST 먼저 Read 도구로 [`../lark-shared/SKILL.md`](../lark-shared/SKILL.md)를 읽으세요. 인증과 권한 처리가 담겨 있습니다**

## 핵심 개념

- **Minutes**: Lark 화상 회의의 녹화 결과물이나 사용자가 업로드한 오디오/비디오 파일에서 생성되며, `minute_token`으로 식별한다.
- **Minutes Token(minute\_token)**: Minutes의 고유 식별자로, Minutes URL 끝에서 추출할 수 있다(예: `https://*.feishu.cn/minutes/obcnq3b9jl72l83w4f14xxxx`의 `obcnq3b9jl72l83w4f14xxxx`). URL에 추가 파라미터(`?xxx` 등)가 있으면 경로의 마지막 구간만 잘라 쓴다.

## 핵심 시나리오

### 1. Minutes 검색

1. 사용자가 "내 Minutes", "특정 키워드가 들어간 Minutes", "특정 기간의 Minutes"를 말하면 `minutes +search`를 우선 사용하세요.
2. 키워드, 기간, 참석자, 소유자 등의 필터 조건으로만 Minutes 기록을 검색할 수 있으며, 지원하지 않는 필터 조건은 사용자에게 알려야 합니다.
3. 검색 결과가 여러 건이면 반드시 페이지네이션 데이터를 가져와 Minutes 기록을 하나도 빠뜨리지 마세요.
4. 회의의 Minutes라면 먼저 [vc +search](../lark-vc/references/lark-vc-search.md)로 회의를 찾고, 필요에 따라 [vc +recording](../lark-vc/references/lark-vc-recording.md)으로 `minute_token`을 가져오세요.


### 2. Minutes 기본 정보 조회

1. 사용자가 특정 Minutes의 제목, 커버, 길이, 소유자, URL 등 기본 정보만 확인하면 될 때는 `minutes minutes get`을 사용하세요.
2. 사용자가 Minutes URL을 주면 먼저 URL 끝에서 `minute_token`을 추출한 뒤 `minutes minutes get`을 호출하세요.
3. 사용자의 의도가 불분명하면 기본적으로 기본 메타 정보를 먼저 제공해 원하는 Minutes가 맞는지 확인할 수 있게 하세요.

> `lark-cli schema minutes.minutes.get`으로 전체 반환값 구조를 확인할 수 있다. 핵심 필드: `title`(제목), `cover`(커버 URL), `duration`(길이, 밀리초), `owner_id`(소유자 ID), `url`(Minutes 링크).

### 3. Minutes 오디오/비디오 파일 다운로드

1. Minutes 오디오/비디오 파일을 로컬에 다운로드하거나 1일간 유효한 다운로드 링크를 가져온다. 자세한 내용은 [minutes +download](references/lark-minutes-download.md) 참고.
2. `minutes +download`는 오디오/비디오 미디어 파일만 담당한다.
3. 사용자가 공유 가능한 다운로드 주소만 원하면 `--url-only`를 사용하고, 로컬 파일로 받으려면 바로 다운로드하세요.

> **주의**: `+download`는 오디오/비디오 미디어 파일만 담당합니다. 사용자에게 필요한 것이 축어록, 요약, 할 일, 챕터 등의 회의록 내용이면 [vc +notes --minute-tokens](../lark-vc/references/lark-vc-notes.md)를 사용하세요.

### 4. Minutes의 축어록, 요약, 할 일, 챕터 가져오기

1. 사용자가 "이 Minutes의 축어록", "요약", "할 일", "챕터"를 말하면 **이 skill의 범위가 아닙니다**.
2. [vc +notes --minute-tokens](../lark-vc/references/lark-vc-notes.md)로 해당 회의록 산출물을 가져오세요.
3. 현재 컨텍스트에 이미 `minute_token`이 있으면 `vc +notes`에 바로 전달하고, Minutes URL만 있으면 먼저 `minute_token`을 추출하세요.

```bash
# minute_token으로 회의록 산출물 가져오기(축어록, 요약, 할 일, 챕터)
lark-cli vc +notes --minute-tokens <minute_token>
```

> **skill 간 라우팅**: 축어록, AI 요약, 할 일, 챕터 등의 회의록 내용은 [lark-vc](../lark-vc/SKILL.md)의 `+notes` 명령이 제공한다

## 리소스 관계

```text
Minutes ← minute_token으로 식별
├── Metadata (제목, 커버, 길이, owner, url) → minutes minutes get
└── MediaFile (오디오/비디오 파일) → minutes +download
```

> **기능 범위**: `minutes`는 **Minutes 검색, 기본 메타 정보 조회, 오디오/비디오 파일 다운로드**를 담당한다.
>
> **라우팅 규칙**:
>
> - 사용자가 "Minutes 목록 / Minutes 검색 / 특정 키워드의 Minutes"를 말하면 → `minutes +search`
> - 사용자가 "내 Minutes / 특정 기간의 Minutes / Minutes 목록"만 보려는 경우 [lark-vc](../lark-vc/SKILL.md)를 먼저 거치지 말고 이 skill을 바로 사용하세요
> - 사용자가 "회의 / 미팅 / 회의하기 / 어떤 회의"를 함께 언급하면 "Minutes"도 언급했더라도 먼저 [lark-vc](../lark-vc/SKILL.md)로 회의를 찾은 뒤 [vc +recording](../lark-vc/references/lark-vc-recording.md)으로 `minute_token`을 가져오세요
> - 사용자가 "내 Minutes / 내가 소유한 Minutes / 내가 참석한 Minutes"를 말하면 해당 필터 조건을 `me`로 매핑할 수 있다. `me`는 현재 사용자를 뜻한다
> - 결과가 여러 페이지면 더 이상 결과가 없다고 확인될 때까지 `page_token`으로 계속 페이지를 넘기세요
> - `minutes +search`는 한 번에 최대 `200`건을 반환한다. 전체 결과 수에는 고정 상한이 없다
> - 사용자가 "이 Minutes의 제목 / 길이 / 커버 / 링크"를 말하면 → `minutes minutes get`
> - 사용자가 "이 Minutes의 영상 / 음성 / 미디어 파일 다운로드해 줘"라고 말하면 → `minutes +download`
> - 사용자가 "이 Minutes의 축어록 / 요약 / 할 일 / 챕터"를 말하면 → [vc +notes --minute-tokens](../lark-vc/references/lark-vc-notes.md) 사용

## Shortcuts(우선 사용 권장)

Shortcut은 자주 쓰는 작업을 고수준으로 감싼 것이다(`lark-cli minutes +<verb> [flags]`). Shortcut이 있는 작업은 이를 우선 사용한다.

| Shortcut                                           | 설명                                                              |
| -------------------------------------------------- | --------------------------------------------------------------- |
| [`+search`](references/lark-minutes-search.md)     | Search minutes by keyword, owners, participants, and time range |
| [`+download`](references/lark-minutes-download.md) | Download audio/video media file of a minute                     |

- `+search` 명령을 사용할 때는 반드시 [references/lark-minutes-search.md](references/lark-minutes-search.md)를 읽고 검색 파라미터와 반환값 구조를 파악하세요.
- `+download` 명령을 사용할 때는 반드시 [references/lark-minutes-download.md](references/lark-minutes-download.md)를 읽고 다운로드 파라미터와 반환값 구조를 파악하세요.

<!-- AUTO-GENERATED-START — gen-skills.py가 관리, 수동 편집 금지 -->

## API Resources

```bash
lark-cli schema minutes.<resource>.<method>   # API를 호출하기 전에 반드시 파라미터 구조부터 확인
lark-cli minutes <resource> <method> [flags] # API 호출
```

> **중요**: 네이티브 API를 사용할 때는 반드시 먼저 `schema`를 실행해 `--data` / `--params` 파라미터 구조를 확인하고, 필드 형식을 추측하지 마세요.

### minutes

- `get` — Minutes 정보 가져오기

## 권한 표

| 메서드            | 필요한 scope                       |
| ------------- | ------------------------------ |
| `+search`     | `minutes:minutes.search:read`  |
| `minutes.get` | `minutes:minutes:readonly`     |
| `+download`   | `minutes:minutes.media:export` |

<!-- AUTO-GENERATED-END -->

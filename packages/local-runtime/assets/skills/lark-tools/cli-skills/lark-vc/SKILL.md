---
name: lark-vc
version: 1.0.0
description: "Lark 화상 회의: 회의 기록 조회, 회의록 산출물(요약, 할 일, 챕터, 축어록) 가져오기. 1. 이미 끝난 회의의 수나 상세를 조회할 때 이 skill을 사용하고(예: 과거 날짜｜ 어제 | 지난주 | 오늘 이미 열린 회의 등), 아직 시작하지 않은 회의 일정 조회에는 lark-calendar skill을 사용한다. 2. 키워드, 기간, 주최자, 참석자, 회의실 등의 필터 조건으로 회의 기록 검색을 지원한다. 3. 회의록을 가져오거나 정리할 때 이 skill을 사용한다."
metadata:
  requires:
    bins: ["lark-cli"]
  cliHelp: "lark-cli vc --help"
---

# vc (v1)

**CRITICAL — 시작하기 전에 MUST 먼저 Read 도구로 [`../lark-shared/SKILL.md`](../lark-shared/SKILL.md)를 읽으세요. 인증과 권한 처리가 담겨 있습니다**

## 핵심 개념

- **화상 회의(Meeting)**: Lark 화상 회의 인스턴스, meeting\_id로 식별한다.
- **회의 기록(Meeting Record)**: 화상 회의가 끝난 뒤 생성되는 기록으로, 키워드, 기간, 참석자, 주최자, 회의실 등의 필터 조건으로 회의실 검색을 지원한다.
- **회의록(Note)**: 화상 회의가 끝난 뒤 생성되는 구조화 문서로, 회의록 문서(요약, 할 일, 챕터 포함)와 축어록 문서를 포함한다.
- **Minutes**: Lark 화상 회의의 녹화 결과물이나 사용자가 업로드한 오디오/비디오 파일에서 생성되며, 영상/음성 전사와 회의록을 지원하고 minute\_token으로 식별한다.
- **회의록 문서(MainDoc)**: AI 스마트 회의록의 주 문서로, AI가 생성한 요약과 할 일을 담으며 `note_doc_token`에 대응한다.
- **사용자 회의록(MeetingNotes)**: 사용자가 직접 회의에 연결한 회의록 문서로 `meeting_notes`에 대응한다. `--calendar-event-ids` 경로에서만 반환된다.
- **축어록(VerbatimDoc)**: 회의를 문장 단위로 기록한 텍스트로, 발언자와 타임스탬프를 포함한다.

## 핵심 시나리오

### 1. 회의 기록 검색
1. 끝난 회의만 검색할 수 있으며, 아직 시작하지 않은 미래 회의는 lark-calendar skill을 사용해야 합니다.
2. 키워드, 기간, 참석자, 주최자, 회의실 등의 필터 조건으로만 회의 기록을 검색할 수 있으며, 지원하지 않는 필터 조건은 사용자에게 알려야 합니다.
3. 검색 결과가 여러 건이면 반드시 페이지네이션 데이터를 가져와 회의 기록을 하나도 빠뜨리지 마세요.

### 2. 회의록 정리
1. 회의록 문서를 정리할 때는 기본적으로 회의록 문서와 축어록 링크만 제시하면 되며, 회의록 문서나 축어록 내용을 읽을 필요는 없습니다.
2. 사용자가 회의록 문서의 요약, 할 일, 챕터 산출물을 분명히 요구할 때만 문서를 읽어 내용을 가져오세요.
3. 스마트 회의록(`note_doc_token`) 내용을 읽을 때, 회의록 문서의 **첫 번째 `<whiteboard>`** 태그는 커버 이미지(AI가 생성한 요약 시각화)이므로 함께 다운로드해 사용자에게 보여 주어야 합니다:
```bash
# 1. 회의록 내용 읽기
lark-cli docs +fetch --doc <note_doc_token>
# 2. 반환된 markdown에서 첫 번째 <whiteboard token="xxx"/>의 token 추출
# 3. 커버 이미지를 artifact 디렉터리에 다운로드(축어록과 같은 디렉터리에 두어 산출물을 모음)
#    모든 회의록에 커버 화이트보드가 있는 것은 아니며, <whiteboard> 태그가 없으면 건너뜀
lark-cli docs +media-download --type whiteboard --token <whiteboard_token> --output ./artifact-<title>/cover
```
> **산출물 디렉터리 규칙**: 같은 회의에서 다운로드한 모든 산출물(커버 이미지, 축어록 등)은 현재 작업 디렉터리에 흩어 놓지 말고 `artifact-<title>/` 디렉터리 아래에 모으세요.

> **회의록 관련 문서 — 사용자 의도에 따라 선택:**
> - `note_doc_token` → **AI 스마트 회의록**(AI 요약 + 할 일 + 챕터)
> - `meeting_notes` → **사용자가 연결한 회의록**(사용자가 직접 회의에 연결한 문서, `--calendar-event-ids` 경로에서만 반환)
> - `verbatim_doc_token` → **축어록**(발언자와 타임스탬프를 포함한 문장 단위 전체 기록) — 사용자가 "축어록", "전체 기록", "누가 무슨 말을 했는지"라고 할 때 사용
> - 사용자가 "회의록", "요약", "회의록 내용"이라고 하면 `note_doc_token`과 `meeting_notes`(있는 경우)를 함께 반환하세요
> - 사용자 의도가 불분명하면 대신 결정하지 말고 모든 문서 링크를 보여 주어 선택하게 하세요

### 3. 회의록 문서와 축어록 링크
1. 회의록 문서, 축어록 문서, 연결된 공유 문서는 기본적으로 문서 Token으로 반환된다.
2. 문서 이름과 URL 같은 기본 정보만 필요하면 `lark-cli drive metas batch_query`로 조회
```bash
# 명령 사용법 확인
lark-cli schema drive.metas.batch_query

# 문서 기본 정보 일괄 조회: 한 번에 최대 10개 문서
lark-cli drive metas batch_query --data '{"request_docs": [{"doc_type": "docx", "doc_token": "<doc_token>"}], "with_url": true}'
```
3. 문서 내용이 필요하면 `lark-cli docs +fetch`를 사용한다.
```bash
# 문서 내용 가져오기
lark-cli docs +fetch --doc <doc_token>
```

## 리소스 관계

```
Meeting (화상 회의)
├── Note (회의록)
│   ├── MainDoc (AI 스마트 회의록 문서, note_doc_token)
│   ├── MeetingNotes (사용자가 연결한 회의록 문서, meeting_notes)
│   ├── VerbatimDoc (축어록, verbatim_doc_token)
│   └── SharedDoc (회의 중 공유 문서)
└── Minutes ← minute_token으로 식별, +recording으로 meeting_id에서 가져옴
    ├── Transcript (텍스트 기록)
    ├── Summary (요약)
    ├── Todos (할 일)
    └── Chapters (챕터)
```

> **주의**: `+search`는 이미 끝난 과거 회의만 조회할 수 있습니다. 앞으로의 일정 조회는 [lark-calendar](../lark-calendar/SKILL.md)를 사용하세요.
>
> **우선순위**: 사용자가 과거 회의를 검색할 때는 `calendar events search`보다 `vc +search`를 우선 사용해야 합니다. calendar 검색은 일정 대상이고, vc 검색은 끝난 회의 기록 대상이며 참석자, 주최자, 회의실 등으로 필터링할 수 있습니다.
>
> **라우팅 규칙**: 사용자가 "열렸던 회의", "오늘 어떤 회의를 했는지", "최근에 참석한 회의", "끝난 회의", "과거 회의 기록"을 물으면 `vc +search`를 우선 사용하세요. 앞으로의 일정, 예정된 회의, agenda를 조회할 때만 [lark-calendar](../lark-calendar/SKILL.md)를 우선 사용하세요.
> 
> **특수한 경우**: 사용자가 "오늘 어떤 회의가 있어"라고 조회하면 `vc +search`로 오늘 이미 열린 회의 기록을 조회하고, 동시에 lark-calendar skill로 오늘 아직 시작하지 않은 회의를 조회해 하나로 정리한 뒤 보여 주세요.

## Shortcuts(우선 사용 권장)

Shortcut은 자주 쓰는 작업을 고수준으로 감싼 것이다(`lark-cli vc +<verb> [flags]`). Shortcut이 있는 작업은 이를 우선 사용한다.

| Shortcut | 설명 |
|----------|------|
| [`+search`](references/lark-vc-search.md) | Search meeting records (requires at least one filter) |
| [`+notes`](references/lark-vc-notes.md) | Query meeting notes (via meeting-ids, minute-tokens, or calendar-event-ids) |
| [`+recording`](references/lark-vc-recording.md) | Query minute_token from meeting-ids or calendar-event-ids |

- `+search` 명령을 사용할 때는 반드시 [references/lark-vc-search.md](references/lark-vc-search.md)를 읽고 검색 파라미터와 반환값 구조를 파악하세요.
- `+notes` 명령을 사용할 때는 반드시 [references/lark-vc-notes.md](references/lark-vc-notes.md)를 읽고 조회 파라미터, 산출물 유형, 반환값 구조를 파악하세요.
- `+recording` 명령을 사용할 때는 반드시 [references/lark-vc-recording.md](references/lark-vc-recording.md)를 읽고 조회 파라미터와 반환값 구조를 파악하세요.

## API Resources

```bash
lark-cli schema vc.<resource>.<method>   # API를 호출하기 전에 반드시 파라미터 구조부터 확인
lark-cli vc <resource> <method> [flags] # API 호출
```

> **중요**: 네이티브 API를 사용할 때는 반드시 먼저 `schema`를 실행해 `--data` / `--params` 파라미터 구조를 확인하고, 필드 형식을 추측하지 마세요.

### meeting

  - `get` — 회의 상세 조회(주제, 시간, 참석자, note_id)

```bash
# 회의 기본 정보 조회: 참석자 목록 미포함
lark-cli vc meeting get --params '{"meeting_id": "<meeting_id>"}'


# 회의 기본 정보 조회: 참석자 목록 포함
lark-cli vc meeting get --params '{"meeting_id": "<meeting_id>", "with_participants": true}'
```

### minutes(도메인 간, 자세한 내용은 [lark-minutes](../lark-minutes/SKILL.md))

  - `get` — Minutes 기본 정보 조회(제목, 길이, 커버). 회의록 **내용** 조회에는 `+notes --minute-tokens <minute-token>` 사용

## 권한 표

| 메서드 | 필요한 scope |
|------|-----------|
| `+notes --meeting-ids` | `vc:meeting.meetingevent:read`、`vc:note:read` |
| `+notes --minute-tokens` | `vc:note:read`、`minutes:minutes:readonly`、`minutes:minutes.artifacts:read`、`minutes:minutes.transcript:export` |
| `+notes --calendar-event-ids` | `calendar:calendar:read`、`calendar:calendar.event:read`、`vc:meeting.meetingevent:read`、`vc:note:read` |
| `+recording --meeting-ids` | `vc:record:readonly` |
| `+recording --calendar-event-ids` | `vc:record:readonly`、`calendar:calendar:read`、`calendar:calendar.event:read` |
| `+search` | `vc:meeting.search:read` |
| `meeting.get` | `vc:meeting.meetingevent:read` |

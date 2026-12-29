---
name: lark-workflow-meeting-summary
version: 1.0.0
description: "회의록 정리 워크플로: 지정한 기간의 회의록을 모아 구조화된 보고서를 생성한다. 사용자가 회의록 정리, 주간 회의 보고서 생성, 일정 기간의 회의 내용 회고를 원할 때 사용한다."
metadata:
  requires:
    bins: ["lark-cli"]
---

# 회의록 요약 워크플로

**CRITICAL — 시작하기 전에 MUST Read 도구로 [`../lark-shared/SKILL.md`](../lark-shared/SKILL.md)를 먼저 읽으세요. 인증과 권한 처리가 담겨 있습니다**. 그다음 [`../lark-vc/SKILL.md`](../lark-vc/SKILL.md)를 읽고 회의록 관련 작업을 파악하세요.

## 적용 시나리오

- "이번 주 회의록 정리해 줘" / "최근 회의 요약해 줘" / "주간 회의 보고서 만들어 줘"
- "오늘 어떤 회의를 했는지 보여 줘" / "지난 한 주 동안 어떤 회의를 했는지 돌아봐 줘"

## 전제 조건

**user 신원**만 지원합니다. 권한이 없으면 `cli-skills/lark-shared/SKILL.md` §Agent가 대신 인증 시작의 canonical 템플릿대로 보충하세요: 기본 scope(vc / drive 상용 등)가 없으면 먼저 `--recommend`로 권장 전체를 확보하고, 권장 외의 민감도 높은 scope(`vc:meeting.search:read` 등)가 없으면 `--scope` 증분으로 보충합니다. 둘 다 agent가 직접 `--no-wait --json` + 백그라운드 `--device-code`로 처리하며, 사용자는 승인 링크만 클릭합니다.

## 워크플로

```
{기간} ─► vc +search ──► 회의 목록 (meeting_ids)
                   │
                   ▼
               vc +notes ──► 회의록 문서 tokens
                   │
                   ▼
               drive metas batch_query 회의록 메타데이터
                   │
                   ▼
               구조화된 보고서
```

### Step 1: 기간 정하기

기본값은 **지난 7일**. 추론 규칙: "오늘"→당일, "이번 주"→이번 주 월요일~now, "지난주"→지난주 월요일~지난주 일요일, "이번 달"→1일~now.

> **주의**: 날짜 변환은 반드시 시스템 명령(`date` 등)을 호출해야 하며 암산하지 마세요. 기간 파라미터는 CLI가 실제로 요구하는 형식(보통 `YYYY-MM-DD` 또는 ISO 8601)에 맞춰야 합니다.

### Step 2: 회의 기록 조회

```bash
# page-size 최대값은 30
lark-cli vc +search --start "<YYYY-MM-DD>" --end "<YYYY-MM-DD>" --format json --page-size 30
```

- 기간 분할: 검색 기간은 최대 1개월입니다. 더 긴 기간의 회의를 검색하려면 1개월 단위로 나누어 여러 번 조회하세요.
- `--end`는 **당일을 포함하는** 날짜입니다(즉 "오늘"을 조회할 때는 start와 end 모두 오늘로 지정)
- `--format json`은 JSON 형식으로 출력합니다. 당신은 JSON 데이터 파싱에 더 능숙합니다.
- `--page-size 30` 페이지당 최대 30건.
- `page_token`이 있으면 반드시 계속 페이지를 넘겨 모든 `id` 필드(meeting-id)를 수집하세요

### Step 3: 회의록 메타데이터 가져오기

1. 회의에 연결된 회의록 정보 조회
```bash
lark-cli vc +notes --meeting-ids "id1,id2,...,idN"   
```
- 앞 단계에서 모은 `meeting-id`로 회의록을 조회하세요.
- 한 번에 최대 50개의 회의록 정보를 조회하며, 50개를 넘으면 나누어 호출해야 합니다.
- 일부 회의는 `no notes available`을 반환하므로 최종 출력에 "회의록 없음"으로 표시하세요
- 각 회의의 `note_doc_token`(회의록 문서 Token)과 `verbatim_doc_token`(축어록 문서 Token)을 기록하세요


2. 회의록 문서와 축어록 문서 링크 가져오기
```bash
# 명령 사용법 확인
lark-cli schema drive.metas.batch_query

# 회의록과 축어록 링크 일괄 조회: 한 번에 최대 10개 문서
lark-cli drive metas batch_query --data '{"request_docs": [{"doc_type": "docx", "doc_token": "<doc_token>"}], "with_url": true}'
```

### Step 4: 회의록 보고서 정리

기간에 따라 출력 형식을 선택하세요:

- **하루 요약**("오늘"/"어제"): "오늘의 회의 개요" 제목을 쓰고, 회의별로 회의 시간, 주제, 회의록 링크, 축어록 링크를 나열합니다.
- **여러 날/주간 보고**("이번 주"/"지난 7일" 등): "주간 회의록 보고" 제목을 쓰고, 개요 통계와 회의별 상세를 포함합니다.

### Step 5: 문서 생성(선택, 사용자가 요청할 때)

[`../lark-doc/SKILL.md`](../lark-doc/SKILL.md)를 읽고 클라우드 문서 skill을 익히세요.

```bash
lark-cli docs +create --title "회의록 요약 (<start> - <end>)" --markdown "<내용>"
# 또는 기존 문서에 추가
lark-cli docs +update --doc "<url_or_token>" --mode append --markdown "<내용>"
```

## 참고

- [lark-shared](../lark-shared/SKILL.md) — 인증, 권한(필독)
- [lark-vc](../lark-vc/SKILL.md) — `+search`, `+notes` 상세 사용법
- [lark-doc](../lark-doc/SKILL.md) — `+fetch`, `+create`, `+update` 상세 사용법
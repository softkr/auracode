---
name: lark-openapi-explorer
version: 1.0.0
description: "Lark 네이티브 OpenAPI 탐색: 공식 문서 저장소에서 CLI로 감싸지 않은 네이티브 OpenAPI 엔드포인트를 찾아낸다. 사용자의 요구를 기존 lark-* skill이나 lark-cli에 등록된 명령으로 충족할 수 없어 네이티브 Lark OpenAPI를 찾아 호출해야 할 때 사용한다."
metadata:
  requires:
    bins: ["lark-cli"]
---

# OpenAPI Explorer

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../lark-shared/SKILL.md)를 읽고 인증, 신원 전환, 보안 규칙을 파악하세요.

사용자의 요구를 **기존 skill이나 CLI에 등록된 API로 처리할 수 없을 때** 이 skill로 Lark 공식 markdown 문서 저장소에서 네이티브 OpenAPI 엔드포인트를 단계별로 찾아낸 뒤, `lark-cli api` 직접 호출로 작업을 완료하세요.

## 문서 저장소 구조

Lark OpenAPI 문서는 markdown 계층으로 구성된다:

```
llms.txt                          ← 최상위 색인, 모든 모듈 문서 링크를 나열
  └─ llms-<module>.txt            ← 모듈 문서, 기능 개요 + 하위 API 문서 링크 포함
       └─ <api-doc>.md            ← 개별 API의 전체 설명(메서드/경로/파라미터/응답/오류 코드)
```

문서 진입점:

| 브랜드 | 진입 URL |
|------|----------|
| Lark (Feishu) | `https://open.feishu.cn/llms.txt` |
| Lark | `https://open.larksuite.com/llms.txt` |

> 모든 문서는 **중국어**로 작성되어 있습니다. 사용자가 다른 언어로 대화하면 문서 내용을 그 언어(영어, 한국어 등)로 번역해 출력해야 합니다.

## 탐색 절차

다음 단계를 엄격히 따라 한 층씩 검색하고, **단계를 건너뛰거나 API를 추측하지 마세요**:

### Step 1: 기존 기능으로 부족한지 확인

```bash
# 대응하는 skill이나 등록된 API가 이미 있는지 먼저 확인
lark-cli <해당할 만한 service> --help
```

대응하는 명령이나 shortcut이 이미 있으면 그대로 사용하고 **더 탐색할 필요가 없습니다**.

### Step 2: 최상위 색인에서 모듈 찾기

WebFetch로 최상위 색인을 가져와 요구와 관련된 모듈 문서 링크를 찾으세요:

```
WebFetch https://open.feishu.cn/llms.txt
  → 추출 질문: "모든 모듈 문서 링크를 나열하고 <사용자 요구 키워드>와 관련된 링크를 찾아라"
```

- Feishu 브랜드는 `open.feishu.cn` 사용
- Lark 브랜드는 `open.larksuite.com` 사용
- 사용자의 브랜드가 불확실하면 기본값으로 Feishu 사용

### Step 3: 모듈 문서에서 구체적인 API 찾기

WebFetch로 모듈 문서를 가져와 구체적인 API의 문서 링크를 찾으세요:

```
WebFetch https://open.feishu.cn/llms-docs/zh-CN/llms-<module>.txt
  → 추출 질문: "<사용자 요구>와 관련된 API 설명과 문서 링크를 찾아라"
```

### Step 4: API 전체 명세 가져오기

WebFetch로 해당 API 문서를 가져와 전체 호출 명세를 추출하세요:

```
WebFetch https://open.feishu.cn/document/server-docs/.../<api>.md
  → 추출 질문: "전체 API 명세를 반환하라: HTTP 메서드, URL 경로, 경로 파라미터, 쿼리 파라미터, 요청 본문 필드(이름/타입/필수 여부/설명), 응답 필드, 필요 권한, 오류 코드"
```

### Step 5: CLI로 API 호출

`lark-cli api`로 직접 호출하세요:

```bash
# GET 요청
lark-cli api GET /open-apis/<path> --params '{"key":"value"}'

# POST 요청
lark-cli api POST /open-apis/<path> --data '{"key":"value"}'

# PUT 요청
lark-cli api PUT /open-apis/<path> --data '{"key":"value"}'

# DELETE 요청
lark-cli api DELETE /open-apis/<path>
```

## 출력 규격

탐색 결과를 사용자에게 보여 줄 때는 다음 형식으로 정리하세요:

1. **API 이름과 기능**: 한 문장 설명
2. **HTTP 메서드와 경로**: `METHOD /open-apis/...`
3. **주요 파라미터**: 필수 파라미터와 자주 쓰는 선택 파라미터 나열
4. **필요 권한**: scope 목록
5. **호출 예시**: `lark-cli api` 전체 명령 제시
6. **주의 사항**: 호출 빈도 제한, 특수 제약 등

사용자가 영어로 대화하면 위 내용을 모두 영어로 번역하세요.

## 보안 규칙

- **쓰기/삭제 API**(POST/PUT/DELETE)를 호출하기 전에 반드시 사용자 의도를 확인하세요
- 먼저 `--dry-run`으로 요청을 미리 보는 것을 권장합니다(지원하는 경우)
- API 경로나 파라미터를 추측하지 마세요. 반드시 문서에서 확인해야 합니다
- 민감한 작업(그룹 삭제, 멤버 제거 등)은 영향 범위를 사용자에게 설명하세요

## 사용 시나리오 예시

### 시나리오 1: 사용자가 그룹에 사람을 초대해야 함(CLI로 감싸지 않음)

```bash
# Step 1: CLI에 감싼 명령이 없는지 확인
lark-cli im --help
# → chat_members 관련 create 명령이 없음을 확인

# Step 2-4: 문서 탐색으로 API 명세 확보
# → POST /open-apis/im/v1/chats/:chat_id/members

# Step 5: 호출
lark-cli api POST /open-apis/im/v1/chats/oc_xxx/members \
  --data '{"id_list":["ou_xxx","ou_yyy"]}' \
  --params '{"member_id_type":"open_id"}'
```

### 시나리오 2: 사용자가 그룹 공지를 설정해야 함

```bash
# Step 1: CLI에 감싼 명령이 없는지 확인
lark-cli im --help
# → announcement 관련 명령이 없음

# Step 2-4: 문서 탐색
# → PATCH /open-apis/im/v1/chats/:chat_id/announcement

# Step 5: 호출
lark-cli api PATCH /open-apis/im/v1/chats/oc_xxx/announcement \
  --data '{"revision":"0","requests":["<html>공지 내용</html>"]}'
```

## 참고

- [lark-shared](../lark-shared/SKILL.md) — 인증 및 전역 파라미터
- [lark-skill-maker](../lark-skill-maker/SKILL.md) — 찾아낸 API를 새 Skill로 고정해야 할 때

# mail +draft-edit

> **전제 조건:** 먼저 [`../../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽어 인증, 전역 파라미터, 안전 규칙을 파악하세요.

기존 메일 임시 보관 메일을 편집한다. 명령은 현재 원본 EML을 읽고 최소한의 패치를 적용한 뒤, 업데이트한 임시 보관 메일을 다시 쓴다.

간단한 메타데이터 편집은 직접 파라미터를 사용한다:
- `--set-subject`
- `--set-to`
- `--set-cc`
- `--set-bcc`

**본문 편집과 기타 고급 작업은 반드시 `--patch-file`로 해야 한다**. `--set-body` flag는 없다.

### 본문 편집: 두 op의 선택

본문 편집은 `--patch-file`로 전달하며, 선택할 수 있는 op가 두 가지다:

| 상황 | op | 동작 |
|------|-----|------|
| 일반 임시 보관 메일(인용 영역 없음) | `set_body` | 본문 전체 교체 |
| 답장/전달 임시 보관 메일에서 사용자가 작성한 부분 편집 | `set_reply_body` | **인용 영역 앞의 사용자 작성 부분만 교체**하고 인용 영역은 자동으로 다시 이어 붙인다. 전달하는 value에는 새 사용자 작성 내용만 넣고 **인용 영역은 넣지 않는다** |
| 답장/전달 임시 보관 메일에서 인용 영역 내용 편집 | `set_body` | 본문 전체(인용 영역 포함)를 통째로 교체하며, 완전한 HTML을 직접 전달해야 한다 |
| 사용자가 인용 영역 제거를 명확히 요청 | `set_body` | 통째로 교체하되 인용 영역을 넣지 않으면 된다 |

**판단 방법:** `--inspect`를 실행해 `has_quoted_content: true`가 반환되면 임시 보관 메일에 인용 영역(`+reply` 또는 `+forward`가 생성)이 있다는 뜻이다.

**핵심 차이:**
- `set_reply_body`의 value = **순수 사용자 작성 내용**(인용 영역 제외). 인용 영역은 자동으로 다시 이어 붙는다
- `set_body`의 value = **전체 본문**(인용 영역 포함 여부 무관). 통째 교체

### 본문 편집: plain+HTML 결합 임시 보관 메일

임시 보관 메일에 `text/plain`과 `text/html` 파트가 모두 있으면 결합 쌍을 이룬다. `set_body`와 `set_reply_body`는 모두 HTML 본문을 업데이트하고 일반 텍스트 요약을 자동으로 다시 생성한다. 원래 주 본문이 `text/html`이므로 이때는 반드시 HTML을 입력으로 전달해야 한다.

## 안전 제약

이 명령은 실제 임시 보관 메일을 업데이트한다. 호출 전에 사용자에게 다음을 확인해야 한다:
1. 임시 보관 메일 ID
2. 최종 수신자 범위(To/Cc/Bcc)
3. 최종 제목과 본문
4. 첨부 파일, 삽입 이미지, 기타 고급 편집이 필요한지 여부

## 명령

```bash
# 임시 보관 메일 메타데이터 편집(제목, 수신자)
lark-cli mail +draft-edit --draft-id <draft-id> --set-subject '수정한 제목' --set-to alice@example.com,bob@example.com

# 임시 보관 메일 본문 편집(반드시 patch-file 사용)
lark-cli mail +draft-edit --draft-id <draft-id> --patch-file ./patch.json

# 임시 보관 메일 보기(읽기 전용) — has_quoted_content, attachments_summary, inline_summary를 포함한 투영을 반환
lark-cli mail +draft-edit --draft-id <draft-id> --inspect

# 패치 템플릿 출력
lark-cli mail +draft-edit --print-patch-template

# Dry Run(요청만 출력하고 실행하지 않음)
lark-cli mail +draft-edit --draft-id <draft-id> --set-subject '테스트' --dry-run
```

## 공통 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--mailbox <email>` | 아니요 | 임시 보관 메일이 속한 메일함 이메일 주소(기본값은 `--from`, 그다음 `me`로 폴백). `--from`보다 우선. `accessible_mailboxes`로 사용 가능한 메일함 조회 |
| `--draft-id <id>` | 예 | 대상 임시 보관 메일 ID. `--print-patch-template`만 단독으로 쓸 때만 생략 가능 |
| `--set-subject <text>` | 아니요 | 이 값으로 제목 교체 |
| `--set-to <emails>` | 아니요 | 여기 제공한 주소로 To 수신자 목록 전체 교체 |
| `--set-cc <emails>` | 아니요 | 여기 제공한 주소로 Cc 참조 목록 전체 교체 |
| `--set-bcc <emails>` | 아니요 | 여기 제공한 주소로 Bcc 숨은 참조 목록 전체 교체 |
| `--patch-file <path>` | 아니요 | 모든 본문 편집, 증분 수신자 편집, 메일 헤더 편집, 첨부 변경, 삽입 이미지 변경의 진입점. 상대 경로. 먼저 `--print-patch-template`을 실행해 JSON 구조를 확인 |
| `--print-patch-template` | 아니요 | `--patch-file`의 JSON 템플릿과 지원 작업을 출력. 패치 파일을 만들기 전에 이 명령을 먼저 실행하는 것을 권장. 임시 보관 메일을 읽거나 쓰지 않는다 |
| `--inspect` | 아니요 | 수정하지 않고 임시 보관 메일 보기. `has_quoted_content`(인용 영역 유무), `attachments_summary`(첨부별 `part_id`, `cid`, `filename` 포함), `inline_summary`를 포함한 임시 보관 메일 투영을 반환 |
| `--format <mode>` | 아니요 | 출력 형식: `json`(기본값) / `pretty` / `table` / `ndjson` / `csv` |
| `--dry-run` | 아니요 | 요청만 출력하고 실행하지 않음 |

## `--patch-file` 형식

권장 워크플로:

1. `--inspect`를 실행해 임시 보관 메일의 현재 상태(인용 영역, 첨부 파일 유무 등) 확인
2. `--print-patch-template`을 실행해 JSON 구조 확인
3. 그 구조에 맞는 패치 파일 생성
4. `--patch-file` 실행

`--patch-file`은 프로젝트 전용의 타입 지정 패치 JSON 형식을 받으며, RFC 6902 JSON Patch가 아니다.

최상위 구조:

```json
{
  "ops": [
    { "op": "set_subject", "value": "수정한 제목" }
  ],
  "options": {
    "rewrite_entire_draft": false,
    "allow_protected_header_edits": false
  }
}
```

`options` 필드:

- `rewrite_entire_draft`: 기본값 `false`. 본문 파트를 합성하거나 재구성해야 하는 편집(예: 빠진 주 본문 파트 추가)일 때만 `true`로 설정한다. 일반적인 제목, 수신자, 본문, 첨부, 삽입 이미지 편집은 `false`를 유지한다.
- `allow_protected_header_edits`: 기본값 `false`. 사용자가 보호된 메일 헤더 편집을 명확히 원하고 스레드 분류나 전달에 위험이 있을 수 있음을 이해한 경우에만 `true`로 설정한다. 정상 사용에서는 `false`를 유지한다.

### 제목과 본문

`set_subject`

```json
{ "op": "set_subject", "value": "수정한 제목" }
```

`set_body` — 본문 전체를 통째로 교체

```json
{ "op": "set_body", "value": "<p>완전히 새로운 본문 내용</p>" }
```

> **주의:** `set_body`는 **인용 영역을 포함한** 본문 전체를 교체한다. 답장/전달 임시 보관 메일에서 사용자 작성 부분만 수정하고 인용 영역을 남기려면 `set_reply_body`를 사용한다.

`set_reply_body` — 사용자 작성 부분만 교체하고 인용 영역은 자동 유지

```json
{ "op": "set_reply_body", "value": "<p>새 답장 내용</p>" }
```

> **value에는 사용자 작성 내용만 전달하고 인용 영역은 넣지 않는다.** 인용 영역은 원본 임시 보관 메일에서 자동으로 추출해 value 뒤에 다시 이어 붙인다.
>
> 사용자가 인용 영역 안의 내용을 수정하려 하면(예: 인용 속 오류 정정), `set_body`로 완전한 HTML(수정한 인용 영역 포함)을 통째로 전달해야 한다.
>
> 임시 보관 메일에 인용 영역이 없으면 `set_reply_body`의 동작은 `set_body`와 같다.

### 수신자

`set_recipients`

```json
{ "op": "set_recipients", "field": "to", "addresses": [{ "address": "alice@example.com", "name": "Alice" }] }
```

`add_recipient`

```json
{ "op": "add_recipient", "field": "cc", "address": "alice@example.com", "name": "Alice" }
```

`remove_recipient`

```json
{ "op": "remove_recipient", "field": "cc", "address": "alice@example.com" }
```

### 메일 헤더

`set_header`

```json
{ "op": "set_header", "name": "X-Custom", "value": "abc" }
```

`remove_header`

```json
{ "op": "remove_header", "name": "X-Custom" }
```

### 첨부 파일과 삽입 이미지

**`part_id` / `cid`를 얻는 방법:** `remove_attachment`, `remove_inline`, `replace_inline`은 대상 파트를 찾기 위해 `part_id`나 `cid`가 필요하다. 이 값들은 임시 보관 메일의 MIME 구조에서 오며, 공개 API의 첨부 ID와는 **다르다**. 이 값을 얻으려면 먼저 `--inspect`를 실행한다:

```bash
lark-cli mail +draft-edit --draft-id <draft_id> --inspect
```

반환된 `projection.attachments_summary`와 `projection.inline_summary`에는 파트별 `part_id`, `cid`, `filename`, `content_type`이 나열된다. `remove_attachment` / `remove_inline` / `replace_inline` 작업에서 이 값들을 사용한다.

`add_attachment`

```json
{ "op": "add_attachment", "path": "./report.pdf" }
```

`remove_attachment`

```json
{ "op": "remove_attachment", "target": { "part_id": "1.3" } }
{ "op": "remove_attachment", "target": { "cid": "logo" } }
```

`target`은 `part_id` 또는 `cid`를 받는다. 우선순위: `part_id` > `cid`.

`add_inline`

```json
{ "op": "add_inline", "path": "./logo.png", "cid": "logo" }
```

> **권장 방식:** `set_body`/`set_reply_body`의 HTML에서 `<img src="./logo.png" />`(상대 경로)를 바로 쓰면, 시스템이 MIME 삽입 파트를 자동 생성하고 CID를 만들어 `cid:` 참조로 바꾼다. 상대 경로(예: `./logo.png`)만 지원하며 절대 경로는 지원하지 않는다. `<img>` 태그를 삭제하거나 교체하면 해당 MIME 파트는 자동 정리된다. 자세한 내용은 [본문에 삽입 이미지 넣기](#본문에-삽입-이미지-넣기)를 참고한다.
>
> `add_inline`은 CID 이름을 정확히 제어해야 할 때만 사용한다. 사용할 때도 HTML 본문에 `<img src="cid:...">` 참조를 넣어야 한다.

`replace_inline`

```json
{ "op": "replace_inline", "target": { "part_id": "1.2" }, "path": "./new-logo.png", "filename": "new-logo.png", "content_type": "image/png" }
{ "op": "replace_inline", "target": { "cid": "logo" }, "path": "./new-logo.png" }
```

`replace_inline`에서 `filename`과 `content_type`은 선택 사항이다. 생략하면 원래 삽입 파트의 파일 이름과 콘텐츠 유형을 유지한다. `target`은 `part_id` 또는 `cid`를 받는다.

`remove_inline`

```json
{ "op": "remove_inline", "target": { "part_id": "1.2" } }
{ "op": "remove_inline", "target": { "cid": "logo" } }
```

`insert_signature`

```json
{ "op": "insert_signature", "signature_id": "<서명 ID>" }
```

본문 끝(인용 블록 앞)에 서명을 삽입한다. 이미 서명이 있으면 먼저 제거한 뒤 삽입한다. `mail +signature`로 사용 가능한 서명 ID를 확인한다. 서명의 템플릿 변수는 자동 치환되고 인라인 이미지는 자동으로 다운로드해 삽입한다.

`remove_signature`

```json
{ "op": "remove_signature" }
```

임시 보관 메일의 기존 서명(서명 앞의 빈 줄 간격 포함)을 제거한다. 서명에 인라인 이미지가 있고 본문이 더 이상 그 이미지를 참조하지 않으면 해당 MIME part도 함께 제거한다.

유의 사항:

- `ops`는 순서대로 실행된다
- `target`은 `part_id` 또는 `cid`를 받는다. 우선순위: `part_id` > `cid`
- **모든 파일 경로(`--patch-file`과 ops의 `path`)는 반드시 상대 경로여야 한다**
- **본문 편집에는 flag가 없으며 반드시 `--patch-file`로 해야 한다**
- **`set_body`는 전체 교체다** — 인용 영역을 포함한 본문 내용 전체를 교체한다
- **`set_reply_body`는 인용 영역 앞의 사용자 작성 부분만 교체한다** — 인용 영역은 자동으로 다시 이어 붙는다. value에는 사용자 작성 내용만 전달하고 인용 영역은 넣지 않는다. 사용자가 인용 영역 내용을 수정하려 하면 `set_body`로 통째로 덮어쓴다
- `--inspect`가 반환하는 `has_quoted_content` 필드로 임시 보관 메일에 인용 영역이 있는지 판단할 수 있다
- `--inspect`가 반환하는 `has_signature` / `signature_id` 필드로 임시 보관 메일에 서명이 있는지 판단할 수 있다

## 반환값

성공 시:

```json
{
  "ok": true,
  "data": {
    "draft_id": "임시 보관 메일 ID",
    "warning": "This edit flow has no optimistic locking. If the same draft is changed concurrently, the last writer wins."
  }
}
```

## 대표 시나리오

### 임시 보관 메일 조회 → 편집 → 발송

```bash
# 1. 임시 보관 메일의 현재 상태 확인
lark-cli mail +draft-edit --draft-id <draft_id> --inspect

# 2. 임시 보관 메일 편집(메타데이터는 flag, 본문은 patch-file)
cat > ./patch.json << 'EOF'
{ "ops": [{ "op": "set_body", "value": "<p>수정한 내용</p>" }] }
EOF
lark-cli mail +draft-edit --draft-id <draft_id> --set-subject '최종 버전' --patch-file ./patch.json

# 3. 임시 보관 메일 발송
lark-cli mail user_mailbox.drafts send --params '{"user_mailbox_id":"me","draft_id":"<draft_id>"}'
```

### 답장/전달 임시 보관 메일의 본문 편집

답장이나 전달 임시 보관 메일의 본문에는 인용 영역(원본 메일 인용 블록)이 있다. 편집할 때는 `set_reply_body`를 써서 인용 영역을 유지해야 한다.

```bash
# 1. 임시 보관 메일을 보고 인용 영역이 있는지 확인
lark-cli mail +draft-edit --draft-id <draft_id> --inspect
# 반환 내용:
#   has_quoted_content: true  ← 인용 영역이 있으므로 set_reply_body를 써야 함
#   body_html_summary: "<div>기존 답장 내용</div>..."

# 2. set_reply_body로 본문 편집(value에는 사용자 작성 내용만 전달하고 인용 영역은 제외)
cat > ./patch.json << 'EOF'
{ "ops": [{ "op": "set_reply_body", "value": "<p>수정한 답장 내용</p>" }] }
EOF
lark-cli mail +draft-edit --draft-id <draft_id> --patch-file ./patch.json
```

**주의:** `set_body`를 잘못 쓰면 인용 영역이 덮어써져 사라진다. 사용자가 인용 영역 제거나 인용 영역 내용 수정을 명확히 원할 때는 `set_body`를 써야 한다.

### 임시 보관 메일에서 첨부 파일 제거

```bash
# 1. 임시 보관 메일을 보고 첨부의 part_id / cid 얻기
lark-cli mail +draft-edit --draft-id <draft_id> --inspect
# 반환에는 projection.attachments_summary가 포함된다. 예:
#   [{"part_id":"1.3","filename":"report.pdf","content_type":"application/pdf"}]

# 2. 1단계에서 얻은 part_id로 패치 파일 작성
cat > ./patch.json << 'EOF'
{
  "ops": [
    { "op": "remove_attachment", "target": { "part_id": "1.3" } }
  ],
  "options": {}
}
EOF

# 3. 패치 적용
lark-cli mail +draft-edit --draft-id <draft_id> --patch-file ./patch.json
```

### 본문에 삽입 이미지 넣기

`set_body`/`set_reply_body`의 HTML에서 상대 경로를 바로 쓰면 된다(예: `./logo.png`, 절대 경로 미지원). 시스템이 MIME 삽입 파트를 자동 생성하고 `cid:` 참조로 바꾼다.

```bash
# 1. 임시 보관 메일을 보고 현재 HTML 본문 얻기
lark-cli mail +draft-edit --draft-id <draft_id> --inspect

# 2. 패치 작성 — 상대 경로를 바로 사용(주의: 답장 임시 보관 메일은 set_reply_body, 일반 임시 보관 메일은 set_body)
cat > ./patch.json << 'EOF'
{
  "ops": [
    { "op": "set_body", "value": "<div>내용<img src=\"./logo.png\" /><img src=\"./photo.jpg\" /></div>" }
  ]
}
EOF

# 3. 패치 적용
lark-cli mail +draft-edit --draft-id <draft_id> --patch-file ./patch.json
```

삽입 이미지의 추가, 삭제, 변경은 HTML 본문을 통해 자동으로 연동된다:
- **추가**: HTML에 `<img src="./image.png" />`를 쓰면 MIME 파트를 자동 생성
- **삭제**: HTML에서 `<img>` 태그를 제거하면 해당 MIME 파트를 자동 정리
- **교체**: `src`를 새 상대 경로로 바꾸면 이전 MIME 파트는 자동 제거되고 새 파트가 자동 생성

> **고급 사용법:** CID 이름을 정확히 제어해야 할 때는 `add_inline`으로 MIME 파트를 직접 추가하고 HTML에서 `<img src="cid:your-cid">`로 참조할 수도 있다.

### patch-file을 사용한 고급 편집

```bash
# 1. 패치 템플릿 확인
lark-cli mail +draft-edit --print-patch-template

# 2. 패치 파일 작성(예: 참조 하나 추가와 첨부 하나 제거)
cat > ./patch.json << 'EOF'
{
  "ops": [
    { "op": "add_recipient", "field": "cc", "address": "carol@example.com", "name": "Carol" },
    { "op": "remove_attachment", "target": { "part_id": "1.3" } }
  ],
  "options": {}
}
EOF

# 3. 패치 적용
lark-cli mail +draft-edit --draft-id <draft_id> --patch-file ./patch.json
```

## 관련 명령

- `lark-cli mail +draft-create` — 새 임시 보관 메일 생성
- `lark-cli mail user_mailbox.drafts get` — 임시 보관 메일 원본 내용 조회
- `lark-cli mail user_mailbox.drafts send` — 기존 임시 보관 메일 발송

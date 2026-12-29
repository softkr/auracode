
# docs +update (Lark 클라우드 문서 업데이트)

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

Lark 클라우드 문서 내용을 업데이트하며 7가지 업데이트 모드를 지원한다. 부분 업데이트(replace_range/append/insert_before/insert_after)를 우선 사용하고 overwrite는 신중히 사용하세요(문서를 비우고 다시 쓰므로 이미지, 댓글 등이 사라질 수 있음).

## 중요 안내
> **⚠️ 이 문서에서 언급하는 html 태그는 Markdown에서 이스케이프할 필요가 없습니다! 이스케이프하면 관련 표, Base, 화이트보드 등의 block 삽입이 실패합니다**

## 명령

```bash
# 내용 추가
lark-cli docs +update --doc "<doc_id_or_url>" --mode append --markdown "## 새 장\n\n추가 내용"

# 위치 지정 교체(내용 기준)
lark-cli docs +update --doc "<doc_id>" --mode replace_range --selection-with-ellipsis "이전 제목...이전 끝" --markdown "## 새 내용"

# 위치 지정 교체(제목 기준)
lark-cli docs +update --doc "<doc_id>" --mode replace_range --selection-by-title "## 기능 설명" --markdown "## 기능 설명\n\n새 내용"

# 전체 치환
lark-cli docs +update --doc "<doc_id>" --mode replace_all --selection-with-ellipsis "김민수" --markdown "이영희"

# 앞에 삽입
lark-cli docs +update --doc "<doc_id>" --mode insert_before --selection-with-ellipsis "## 위험한 작업" --markdown "> 경고: 아래 내용은 주의가 필요합니다!"

# 뒤에 삽입
lark-cli docs +update --doc "<doc_id>" --mode insert_after --selection-with-ellipsis "코드 예시" --markdown "**출력 예시**: result = 42"

# 내용 삭제
lark-cli docs +update --doc "<doc_id>" --mode delete_range --selection-by-title "## 폐기된 장"

# 덮어쓰기(주의)
lark-cli docs +update --doc "<doc_id>" --mode overwrite --markdown "# 완전히 새로운 내용"

# 제목도 함께 업데이트
lark-cli docs +update --doc "<doc_id>" --mode append --markdown "## 변경 이력" --new-title "문서 v2.0"

# 지정한 내용 뒤에 빈 화이트보드 두 개 추가
lark-cli docs +update --doc "<doc_id>" --mode insert_after --selection-with-ellipsis "순서 있는 목록" --markdown $'<whiteboard type="blank"></whiteboard>\n<whiteboard type="blank"></whiteboard>'
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--doc` | 예 | 문서 URL 또는 token |
| `--mode` | 예 | 업데이트 모드(아래 7가지 모드 설명 참고) |
| `--markdown` | 모드에 따름 | 새 내용(Lark-flavored Markdown). delete_range 모드에는 필요 없고 다른 모드에서는 필수. 빈 화이트보드를 추가하려면 `<whiteboard type="blank"></whiteboard>`를 그대로 전달. 화이트보드가 여러 개 필요하면 같은 markdown 안에 태그를 여러 번 반복 |
| `--selection-with-ellipsis` | 모드에 따름 | 내용 기준 위치 지정(예: `"시작...끝"`). `--selection-by-title`과 함께 사용 불가 |
| `--selection-by-title` | 모드에 따름 | 제목 기준 위치 지정(예: `"## 장 이름"`). `--selection-with-ellipsis`와 함께 사용 불가 |
| `--new-title` | 아니요 | 문서 제목도 함께 업데이트 |

# 위치 지정 방식

위치 지정 모드(replace_range/replace_all/insert_before/insert_after/delete_range)는 두 가지 방식을 지원하며 하나를 선택한다.

## selection-with-ellipsis - 내용 기준

두 가지 형식 지원:

1. **범위 일치**: `시작 내용...끝 내용`
   - 시작부터 끝까지의 모든 내용(중간 내용 포함)과 일치
   - 고유성을 보장하려면 10-20자 권장

2. **정확 일치**: `전체 내용` (`...` 없음)
   - 전체 텍스트 내용과 일치
   - 짧은 텍스트, 키워드 등의 교체에 적합

**이스케이프 설명**: 일치시킬 내용 자체에 `...`이 있으면 `\.\.\.`로 글자 그대로의 점 세 개를 표현한다.

예시:
- `안녕...세계` → "안녕"부터 "세계"까지 사이의 임의 내용과 일치
- `안녕\.\.\.세계` → 글자 그대로 "안녕...세계"와 일치

**권장**: 문서에 `...`이 여러 개 있으면 모호함을 피하도록 더 긴 문맥으로 정확히 지정하는 것을 권장.

## selection-by-title - 제목 기준

형식: `## 장 제목` (# 접두사는 있어도 되고 없어도 됨)

장 전체를 자동으로 지정한다(해당 제목부터 다음 같은 수준 또는 상위 수준 제목 전까지).

**예시**:
- `## 기능 설명` → 2단계 제목 "기능 설명"과 그 아래 모든 내용 지정
- `기능 설명` → 수준에 관계없이 "기능 설명" 제목과 그 내용 지정

# 선택 파라미터

## new-title

문서 제목을 업데이트한다. 이 파라미터를 지정하면 문서 내용을 업데이트한 뒤 문서 제목도 함께 업데이트한다.

**특성**:
- 순수 텍스트만 지원하며 서식 있는 텍스트는 미지원
- 길이 제한: 1-800자
- 모든 mode와 함께 사용 가능
- 제목 업데이트는 내용 업데이트 후에 실행

# 반환값

## 성공

```json
{
  "success": true,
  "doc_id": "문서 ID",
  "mode": "사용한 모드",
  "board_tokens": ["선택: 새로 만든 화이트보드 token 목록"],
  "message": "문서를 업데이트했습니다(xxx 모드)",
  "warnings": ["선택: 경고 목록"],
  "log_id": "요청 로그 ID"
}
```

이번 `docs +update`로 화이트보드를 만들었다면 응답에 `board_tokens`가 추가로 반환된다. CLI의 성공 JSON 출력에서는 이후 화이트보드 편집 시 `data.board_tokens`를 읽어야 한다.

## 비동기 모드 (대용량 문서 시간 초과)

```json
{
  "task_id": "async_task_xxxx",
  "message": "문서 업데이트를 비동기 처리로 제출했습니다. task_id로 상태를 조회하세요",
  "log_id": "요청 로그 ID"
}
```

## 오류

```json
{
  "error": "[오류 코드] 오류 메시지\n💡 Suggestion: 수정 제안\n📍 Context: 컨텍스트 정보",
  "log_id": "요청 로그 ID"
}
```

---

# 사용 예시

## append - 끝에 추가

```bash
lark-cli docs +update --doc "문서 ID 또는 URL" --mode append --markdown "## 새 장\n\n추가한 내용..."
```

## replace_range - 위치 지정 교체

`--selection-with-ellipsis` 사용:
```bash
lark-cli docs +update --doc "문서 ID" --mode replace_range --selection-with-ellipsis "## 이전 제목...이전 끝." --markdown "## 새 제목\n\n새 내용..."
```

`--selection-by-title` 사용(장 전체 교체):
```bash
lark-cli docs +update --doc "문서 ID" --mode replace_range --selection-by-title "## 기능 설명" --markdown "## 기능 설명\n\n업데이트한 내용..."
```

## replace_all - 전체 치환

```bash
lark-cli docs +update --doc "문서 ID" --mode replace_all --selection-with-ellipsis "김민수" --markdown "이영희"
```

반환값에는 치환 횟수를 나타내는 `replace_count` 필드가 포함된다.

**주의**:
- `replace_range`와 달리 `replace_all`은 여러 개의 일치를 허용
- 일치하는 내용이 없으면 오류 반환
- `--markdown`은 빈 문자열일 수 있으며, 일치하는 모든 내용을 삭제한다는 뜻

## delete_range - 내용 삭제

```bash
lark-cli docs +update --doc "문서 ID" --mode delete_range --selection-by-title "## 폐기된 장"
```

주의: delete_range 모드에는 `--markdown` 파라미터가 필요 없다.

## overwrite - 전체 덮어쓰기

⚠️ 문서를 비우고 다시 쓰므로 이미지, 댓글 등이 사라질 수 있다. 문서를 완전히 다시 만들어야 할 때만 사용하세요.

```bash
lark-cli docs +update --doc "문서 ID" --mode overwrite --markdown "# 새 문서\n\n완전히 새로운 내용..."
```

## 빈 화이트보드 생성

사용자가 "빈 화이트보드 추가"를 원하면 Mermaid 자리표시 그림을 쓰지 말고 whiteboard 태그를 `--markdown`으로 바로 전달하세요.

자연어 요청 예시:
- "이 문서 끝에 빈 화이트보드 하나 추가해 줘"

```bash
# 빈 화이트보드 하나 추가
lark-cli docs +update --doc "문서 ID" --mode append --markdown '<whiteboard type="blank"></whiteboard>'

# 지정한 내용 뒤에 빈 화이트보드 두 개 추가
lark-cli docs +update --doc "문서 ID" --mode insert_after --selection-with-ellipsis "순서 있는 목록" --markdown $'<whiteboard type="blank"></whiteboard>\n<whiteboard type="blank"></whiteboard>'
```

성공하면 응답의 `data.board_tokens`가 새로 만든 화이트보드의 token 목록이다. 이후에 이 화이트보드를 계속 편집하려면 이 token을 그대로 사용한다.

---

# 모범 사례

## 중요: 화이트보드 편집

> **⚠️ docs +update는 기존 화이트보드 내용을 편집할 수 없지만 새 빈 화이트보드는 만들 수 있습니다**

화이트보드 편집: [SKILL.md](../SKILL.md#중요-안내-화이트보드-편집) 참고

## 작은 단위의 정밀 교체

문서 내용을 수정할 때는 **지정 범위가 작을수록 안전합니다**. 특히 표, 다단 같은 중첩 블록은 다른 내용에 영향을 주지 않도록 수정할 텍스트를 정확히 지정하세요.

## 다시 만들 수 없는 내용 보호

이미지, 화이트보드, 스프레드시트, Base, 작업 같은 내용은 token 형태로 저장되므로 **읽어 낸 뒤 그대로 다시 쓸 수 없다**.

**보호 전략**:
- 교체할 때 이런 내용이 포함된 영역은 피하기
- 순수 텍스트 부분을 정확히 지정해 수정

## 전체 덮어쓰기보다 단계별 업데이트

여러 곳을 수정할 때:
- ✅ 작은 범위를 여러 번 교체하며 단계적으로 수정
- ⚠️ 위험이 완전히 통제된다고 판단하지 않는 한 `overwrite`로 문서 전체를 다시 쓰는 것은 신중히

**이유**: 부분 업데이트는 기존 미디어, 댓글, 협업 이력을 유지하므로 더 안전하고 믿을 만하다.

## insert 모드에서 지정 범위를 넓힐 때 삽입 위치 주의

`insert_before` 또는 `insert_after`를 사용할 때 대상 내용이 반복해서 나타나면 `--selection-with-ellipsis` 범위를 넓혀 유일하게 지정해야 한다.

**핵심**: 삽입 위치는 일치 범위의 **경계**를 기준으로 한다.
- `insert_after` → 일치 범위의 **끝** 뒤에 삽입
- `insert_before` → 일치 범위의 **시작** 앞에 삽입

## 화이트보드 문법 오류 수정

`docs +create` 또는 `docs +update`가 화이트보드 쓰기 실패 warning을 반환하면:
1. warning에 whiteboard 태그가 포함됨(예: `<whiteboard token="xxx"/>`)
2. 오류 정보를 분석해 Mermaid/PlantUML 문법 수정
3. `--mode replace_range`로 교체: `--selection-with-ellipsis`에는 warning의 whiteboard 태그를 사용하고, `--markdown`에는 수정한 코드 블록을 제공
4. 다시 제출해 검증

---

# 주의 사항

- **Markdown 문법**: Lark 확장 문법 지원. 자세한 내용은 [lark-doc-create](lark-doc-create.md) 도구 문서 참고

## 참고

- [lark-doc-fetch](lark-doc-fetch.md) — 문서 가져오기
- [lark-doc-create](lark-doc-create.md) — 문서 생성(전체 Markdown 형식 참조 포함)
- [lark-doc-media-insert](lark-doc-media-insert.md) — 문서에 이미지/파일 삽입
- [lark-shared](../../lark-shared/SKILL.md) — 인증과 전역 파라미터

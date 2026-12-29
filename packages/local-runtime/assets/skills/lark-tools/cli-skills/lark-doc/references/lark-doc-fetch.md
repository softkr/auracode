
# docs +fetch (Lark 클라우드 문서 가져오기)

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

## 명령

```bash
# 문서 내용 가져오기(기본 출력은 Markdown 텍스트)
lark-cli docs +fetch --doc "https://xxx.feishu.cn/docx/Z1FjxxxxxxxxxxxxxxxxxxxtnAc"

# token 직접 전달
lark-cli docs +fetch --doc Z1FjxxxxxxxxxxxxxxxxxxxtnAc

# 위키 URL도 지원
lark-cli docs +fetch --doc "https://xxx.feishu.cn/wiki/Z1FjxxxxxxxxxxxxxxxxxxxtnAc"

# 페이지 단위로 가져오기(대용량 문서)
lark-cli docs +fetch --doc Z1FjxxxxxxxxxxxxxxxxxxxtnAc --offset 0 --limit 50

# 사람이 읽기 쉬운 형식으로 출력
lark-cli docs +fetch --doc Z1FjxxxxxxxxxxxxxxxxxxxtnAc --format pretty
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--doc` | 예 | 문서 URL 또는 token(`/docx/`, `/wiki/` 링크 지원, 시스템이 token을 자동 추출) |
| `--offset` | 아니요 | 페이지 오프셋 |
| `--limit` | 아니요 | 페이지 크기 |
| `--format` | 아니요 | 출력 형식: json(기본값, title, markdown, has_more 등의 필드 포함) \| pretty |

## 중요: 이미지, 파일, 화이트보드 처리

**문서 안의 이미지, 파일, 화이트보드는 별도의 media shortcut으로 따로 가져와야 합니다.**

### 식별 형식

반환된 Markdown에서 미디어 파일은 HTML 태그 형태로 나타난다.

- **이미지**:
  ```html
  <image token="Z1FjxxxxxxxxxxxxxxxxxxxtnAc" width="1833" height="2491" align="center"/>
  ```

- **파일**:
  ```html
  <view type="1">
    <file token="Z1FjxxxxxxxxxxxxxxxxxxxtnAc" name="skills.zip"/>
  </view>
  ```

- **화이트보드**:
  ```html
  <whiteboard token="Z1FjxxxxxxxxxxxxxxxxxxxtnAc"/>
  ```
- 화이트보드 편집: [SKILL.md](../SKILL.md#중요-안내-화이트보드-편집) 참고

### 가져오기 단계

1. HTML 태그에서 `token` 속성 값 추출
2. 대상이 이미지/파일 소재이고 사용자가 보거나 미리 보려는 것뿐이라면 [`lark-doc-media-preview`](lark-doc-media-preview.md)(`docs +media-preview`) 호출:
   ```bash
   lark-cli docs +media-preview --token "추출한 token" --output ./preview_media
   ```
3. 사용자가 다운로드를 명확히 요청했거나 대상이 `<whiteboard token="..."/>`이면 [`lark-doc-media-download`](lark-doc-media-download.md)(`docs +media-download`) 호출:
   ```bash
   lark-cli docs +media-download --token "추출한 token" --output ./downloaded_media
   ```

## Wiki URL 처리 전략

위키 링크(`/wiki/TOKEN`) 뒤에는 클라우드 문서, 스프레드시트, Base 등 여러 유형의 문서가 있을 수 있다. 유형이 확실하지 않을 때는 **클라우드 문서라고 바로 가정하지 말고** 반드시 먼저 실제 유형을 조회하세요.

### 처리 절차

1. **먼저 lark-wiki를 호출해 wiki token 해석**
2. **반환된 `node`에서 `obj_type`(실제 문서 유형)과 `obj_token`(실제 문서 token) 가져오기**
3. **`obj_type`에 따라 해당 도구 호출**:

| obj_type | 도구 | 설명 |
|----------|------|------|
| `docx` | `lark-doc-fetch` | 클라우드 문서 |
| `sheet` | `lark-sheet` | 스프레드시트 |
| `bitable` | `lark-base` | Base |
| 기타 | 사용자에게 아직 지원하지 않는다고 안내 | — |

## 중요: 작업 카드 (task 태그)

`docs +fetch`는 기본적으로 문서에 임베드된 작업의 세부 정보(작업 제목, 상태, 담당자 등)를 조회하거나 펼치지 않는다.
반환되는 Markdown에 작업 참조를 남기고 작업 ID(GUID)를 반환한다. 예:

```html
<task task-id="30597dc9-262e-4597-97f4-f8efcd1aeb95"></task>
```

사용자가 해당 작업의 세부 정보를 보려면 반환된 `task-id`로 작업 CLI를 다시 호출해 조회해야 한다.

```bash
lark-cli task tasks get --as user --params '{"task_guid":"30597dc9-262e-4597-97f4-f8efcd1aeb95"}'
```

## 도구 조합

| 필요 | 도구 |
|------|------|
| 문서 텍스트 가져오기 | `docs +fetch` |
| 이미지/파일 소재 미리보기 | `docs +media-preview` |
| 이미지/파일/화이트보드 다운로드 | `docs +media-download` |
| 새 문서 생성 | `docs +create` |
| 문서 내용 업데이트 | `docs +update` |

## 참고

- [lark-doc-create](lark-doc-create.md) — 문서 생성
- [lark-doc-update](lark-doc-update.md) — 문서 업데이트
- [lark-doc-media-preview](lark-doc-media-preview.md) — 소재 미리보기
- [lark-doc-media-download](lark-doc-media-download.md) — 소재/화이트보드 썸네일 다운로드
- [lark-shared](../../lark-shared/SKILL.md) — 인증과 전역 파라미터

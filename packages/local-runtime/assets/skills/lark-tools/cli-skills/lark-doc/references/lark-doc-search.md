
# docs +search (드라이브 검색: 문서 / Wiki / 스프레드시트)

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

Search v2 API `POST /open-apis/search/v2/doc_wiki/search`를 기반으로 **사용자 신원**으로 드라이브 객체를 통합 검색한다.

API 이름은 `doc_wiki/search`지만 검색 결과는 문서 / Wiki에 한정되지 않고 `SHEET`, `BITABLE`, `FOLDER` 등 드라이브 객체도 반환한다. 따라서 드라이브 객체의 리소스 탐색 진입점으로 적합하다. 먼저 문서, 위키 노드, 스프레드시트, Base, 폴더, 그리고 사용자가 "표 / 보고서"라고 표현한 관련 객체를 찾은 다음, 해당 업무 skill로 돌아가 객체 내부 작업을 수행한다.

이 shortcut은 다음을 수행한다.

- 범위 필드를 지정하지 않으면 `doc_filter` / `wiki_filter`를 자동으로 채움
- `--filter`의 공통 필드를 검색 범위에 해당하는 filter에 자동으로 동기화. `folder_tokens`는 `doc_filter`에만, `space_ids`는 `wiki_filter`에만 전달
- `filter.open_time` / `filter.create_time`에서 ISO 8601 시간을 지원하며 Unix 초로 자동 변환
- 반환 결과의 `*_time` 필드에 `*_time_iso`를 추가(읽기 편하도록)
- `title_highlighted` / `summary_highlighted`에는 강조 태그(예: `<h>` / `<hb>`)가 포함될 수 있음

## 명령

> **핵심 제약: 검색 키워드는 반드시 `--query`로 전달해야 합니다.**
> 올바름: `lark-cli docs +search --query "방안"`
> 잘못됨: `lark-cli docs +search 방안`
> `+search`는 "검색어를 위치 인자로 넘기는" 작성법을 받지 않습니다. 키워드를 명령 바로 뒤에 붙이면 `query`에 들어가지 않아 빈 검색이 되거나 예상과 다른 결과가 반환됩니다.

```bash
# 키워드 검색
lark-cli docs +search --query "분기 결산"

# 제목에 "평가 결과"가 들어간 스프레드시트 / 문서 검색
lark-cli docs +search --query "평가 결과"

# 제목에 키워드 포함(기본은 키워드 검색이며 제목 정확 일치는 아님)
lark-cli docs +search --query "방안"

# 서버의 제목 한정 문법 사용
lark-cli docs +search --query 'intitle:방안'

# 구문 정확 일치
lark-cli docs +search --query '"분기 결산"'

# 논리 OR / 제외
lark-cli docs +search --query '방안 OR 초안'
lark-cli docs +search --query '방안 -초안'

# 제목 구문 정확 일치
lark-cli docs +search --query 'intitle:"분기 결산"'

# 최근 연 시간으로 필터
lark-cli docs +search \
  --query "방안" \
  --filter '{"open_time":{"start":"2025-09-24T00:00:00+08:00","end":"2025-12-24T23:59:59+08:00"}}'

# 문서 소유자로 필터(creator_ids에는 이메일 / user_id가 아닌 문서 소유자 open_id 전달)
lark-cli docs +search \
  --query "분기 결산" \
  --filter '{"creator_ids":["ou_7890123456abcdef"]}'

# 지정한 유형만 검색
lark-cli docs +search \
  --query "평가 결과" \
  --filter '{"doc_types":["SHEET","DOCX"]}'

# 지정한 폴더 아래의 문서만 검색(folder_token은 보통 /drive/folder/<token>에서 얻음)
lark-cli docs +search \
  --query "방안" \
  --filter '{"folder_tokens":["fld_123456"]}'

# 본문 / 요약은 빼고 제목만 검색
lark-cli docs +search \
  --query "주간 보고" \
  --filter '{"only_title":true}'

# 제목 / 본문은 빼고 댓글만 검색
lark-cli docs +search \
  --query "지연 원인" \
  --filter '{"only_comment":true}'

# 지정한 그룹 채팅에 공유된 문서만 검색(chat_id는 최대 20개)
lark-cli docs +search \
  --query "방안" \
  --filter '{"chat_ids":["oc_1234567890abcdef"]}'

# 지정한 공유자가 공유한 문서만 검색(sharer_ids에 공유자 open_id 전달, 최대 20개)
lark-cli docs +search \
  --query "회고" \
  --filter '{"sharer_ids":["ou_7890123456abcdef"]}'

# 생성 시간으로 필터하고 정렬 방식 지정
lark-cli docs +search \
  --query "방안" \
  --filter '{"create_time":{"start":"2026-01-01","end":"2026-03-31"},"sort_type":"CREATE_TIME"}'

# 여러 필터 조건 조합
lark-cli docs +search \
  --query "프로젝트 회고" \
  --filter '{"creator_ids":["ou_7890123456abcdef"],"doc_types":["DOCX","SHEET"],"only_title":true,"sort_type":"OPEN_TIME","open_time":{"start":"2026-01-01T00:00:00+08:00"}}'

# 지정한 지식 공간의 Wiki만 검색
lark-cli docs +search \
  --query "개발 규정" \
  --filter '{"space_ids":["space_1234567890fedcba"]}'

# 빈 검색(query를 전달하지 않거나 빈 문자열): 최근 조회 등 기본 규칙으로 반환
lark-cli docs +search

# 사람이 읽기 쉬운 형식으로 출력
lark-cli docs +search --query "OKR" --format pretty

# 원본 JSON을 반환하고 page_token으로 페이지 넘기기
lark-cli docs +search --query "방안" --format json
lark-cli docs +search --query "방안" --format json --page-token '<PAGE_TOKEN>'
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--query <text>` | 아니요 | 검색 키워드. 검색 정확도를 높이는 **고급 Boolean 문법 지원**:<br>1. 공백은 AND(예: `방안 설계`).<br>2. `OR`는 논리 OR(예: `방안 OR 초안`).<br>3. `-`는 제외(예: `방안 -초안`).<br>4. 큰따옴표 `""`는 구문 정확 일치.<br>5. `intitle:`는 키워드가 제목에 나타나도록 한정(예: `intitle:결산` 또는 `intitle:"분기 결산"`). 미전달/빈 문자열은 빈 검색. **키워드가 있으면 항상 `--query`로 명시해 전달하고, 위치 인자로 쓰지 마세요.** |
| `--filter <json>` | 아니요 | JSON 객체. 공통 필드는 기본적으로 `doc_filter` / `wiki_filter`에 동시 적용. `folder_tokens`를 전달하면 `doc_filter`만, `space_ids`를 전달하면 `wiki_filter`만 보냄. 둘을 동시에 전달할 수 없음 |
| `--page-size <n>` | 아니요 | 페이지당 개수(기본 15, 최대 20) |
| `--page-token <token>` | 아니요 | 페이지 넘김 표시(`has_more`와 함께 사용) |
| `--format` | 아니요 | 출력 형식: json(기본값) \| pretty |

## `--query` 고급 문법

다음 문법은 서버 검색 기능이 처리하며, 필터 로직을 가능한 한 검색 쪽으로 내리는 데 적합하다.

- 공백은 AND: `방안 설계`
- `OR`는 논리 OR: `방안 OR 초안`
- `-`는 제외: `방안 -초안`
- 큰따옴표는 구문 정확 일치: `"분기 결산"`
- `intitle:`는 제목 한정: `intitle:결산`
- 제목 구문 정확 일치: `intitle:"분기 결산"`

## `--filter` 필드 빠른 참조

`--filter`는 JSON 객체다. 대부분의 필드는 기본적으로 `doc_filter`와 `wiki_filter` 모두에 적용된다. 단, `folder_tokens`는 문서 쪽에만, `space_ids`는 Wiki 쪽에만 쓰인다.

### 필드 소속

- `doc_filter` / `wiki_filter` 공통 필드: `creator_ids`, `doc_types`, `chat_ids`, `sharer_ids`, `only_title`, `only_comment`, `open_time`, `sort_type`, `create_time`
- `doc_filter` 전용 필드: `folder_tokens`
- `wiki_filter` 전용 필드: `space_ids`
- `folder_tokens`를 전달하면 shortcut은 `doc_filter`만 전송
- `space_ids`를 전달하면 shortcut은 `wiki_filter`만 전송
- `folder_tokens`와 `space_ids`를 동시에 전달하면 shortcut이 바로 오류를 내며, 문서 폴더 범위와 지식 공간 범위를 동시에 조회할 수 없음

| 필드 | 적용 범위 | 타입 | 설명 |
|------|----------|------|------|
| `creator_ids` | 문서 + Wiki | `string[]` | 소유자 목록. `user_id` / `union_id` / 이메일이 아닌 **open_id를 전달해야 함**. 예: `["ou_xxx"]`. 이름만 있으면 먼저 `lark-contact`로 open_id 조회 |
| `doc_types` | 문서 + Wiki | `string[]` | 리소스 유형 필터. 자주 쓰는 값: `DOC`, `DOCX`, `SHEET`, `BITABLE`, `FILE`, `WIKI`, `SLIDES`, `FOLDER`, `CATALOG`, `SHORTCUT` |
| `chat_ids` | 문서 + Wiki | `string[]` | 그룹 채팅 ID 목록. 해당 채팅에 공유된 문서만 검색하며 최대 20개. 보통 그룹 `chat_id`(예: `oc_xxx`)를 전달. 사용자가 그룹 이름만 주면 먼저 `lark-im`으로 그룹 찾기 |
| `sharer_ids` | 문서 + Wiki | `string[]` | 공유자 목록. **공유자 open_id를 전달해야 하며** 최대 20개. "누군가 공유한 문서"에 적합. 이름만 있으면 먼저 `lark-contact`로 open_id 조회 |
| `folder_tokens` | 문서 전용 | `string[]` | 지정한 드라이브 폴더 아래의 문서만 검색. 값은 보통 폴더 URL `/drive/folder/<folder_token>`에서 얻음 |
| `space_ids` | Wiki 전용 | `string[]` | 지정한 지식 공간의 Wiki 노드만 검색 |
| `only_title` | 문서 + Wiki | `boolean` | 제목만 검색. "제목 정확 일치"가 아니라 검색 범위를 제목으로 제한할 뿐임 |
| `only_comment` | 문서 + Wiki | `boolean` | 댓글만 검색. `only_title`과 비슷하게 검색 범위를 댓글 영역으로 제한할 뿐임. 기본값 `false` |
| `open_time` | 문서 + Wiki | `object` | 최근 연 시간 범위, `{ "start": "...", "end": "..." }` 지원. shortcut은 ISO 8601 / `YYYY-MM-DD` / Unix 초를 지원하며 초 단위 타임스탬프로 자동 변환 |
| `sort_type` | 문서 + Wiki | `string` | 정렬 방식. 자주 쓰는 값: `DEFAULT_TYPE`, `OPEN_TIME`, `EDIT_TIME`, `EDIT_TIME_ASC`, `CREATE_TIME` |
| `create_time` | 문서 + Wiki | `object` | 문서 / Wiki 생성 시간 범위, 구조는 `open_time`과 동일 |

### 필드 사용 권장 사항

- `creator_ids`: "특정인이 만든 문서 / 표 / Wiki 찾기"에 적합. 사용자가 이름만 주면 ID를 추측하지 말고 먼저 그 사람의 `open_id`를 조회하세요.
- `doc_types`: 사용자가 **리소스 유형을 명확히 지정한** 경우에만 사용하며, 리소스 유형을 먼저 좁히기에 적합. 명시적 유형 단어는 다음과 같이 대응: `표 / 스프레드시트 / spreadsheet -> ["SHEET"]`, `Base / base / bitable -> ["BITABLE"]`, `위키 / wiki -> ["WIKI"]`, `폴더 -> ["FOLDER"]`, `일반 문서` 또는 "문서 유형만 보고 표 / Wiki는 제외" 요청이 명확한 경우 -> `["DOC","DOCX"]`. 사용자가 말로 "문서"라고 했다고 해서 기본으로 `DOC` / `DOCX`를 넣지 마세요. 많은 상황에서 "문서"는 드라이브 객체를 두루 가리키는 말일 뿐입니다.
- `chat_ids`: "특정 그룹에 공유된 문서 검색", "특정 그룹 채팅의 방안 보기"에 적합. 사용자가 그룹 이름만 주면 먼저 `lark-im`으로 전환해 그룹 검색으로 `chat_id`를 얻은 뒤 `docs +search`로 돌아오세요.
- `sharer_ids`: "특정인이 공유한 문서 찾기", "특정 동료가 전달한 자료 보기"에 적합. 사용자가 이름만 주면 ID를 추측하지 말고 먼저 `lark-contact`로 공유자 `open_id`를 조회하세요.
- `folder_tokens`: "특정 드라이브 폴더 안에서 문서 검색"에 적합. 지식 공간 `space_id`와 다르므로 혼용하지 마세요.
- `only_title`: "제목에 특정 단어가 있는" 상황에 적합. 사용자가 제목 한정을 명확히 표현하면 `--query`에서 바로 `intitle:`를 써도 됩니다. 사용자가 "제목 정확 일치"를 원하면 `intitle:"전체 제목"`을 우선 사용하고, 필요하면 클라이언트에서 정확히 확인하세요.
- `only_comment`: "댓글에 특정 단어 언급", "댓글 영역에서 논의한 일만 찾기"에 적합. `only_title`처럼 검색 범위를 특정 영역으로 좁히며, 여기서는 댓글 영역으로 제한합니다.
- `open_time`: "최근에 연 / 최근에 본" 같은 표현에 적합. 사용자가 상대 시간을 말하면 먼저 명확한 절대 시간으로 환산해 전달하세요.
- `sort_type`: `CREATE_TIME_ASC`는 프로토콜에 "아직 미지원"으로 표시되어 있고 `ENTITY_CREATE_TIME_ASC` / `ENTITY_CREATE_TIME_DESC`는 폐기되었으므로, 기본적으로 먼저 사용하지 마세요.
- `create_time`: "올해 새로 만든", "지난달에 생성한" 같은 조건에 적합. `start` / `end`를 쓰지 않으면 프로토콜 기본 기간은 "요청 시각 1년 전"부터 "요청 시각"까지입니다.

### 자주 쓰는 `--filter` JSON 조각

```json
{"creator_ids":["ou_7890123456abcdef"]}
{"doc_types":["SHEET","DOCX"]}
{"chat_ids":["oc_1234567890abcdef"]}
{"sharer_ids":["ou_7890123456abcdef"]}
{"folder_tokens":["fld_123456"]}
{"only_title":true}
{"only_comment":true}
{"open_time":{"start":"2026-01-01T00:00:00+08:00","end":"2026-03-31T23:59:59+08:00"},"sort_type":"OPEN_TIME"}
{"create_time":{"start":"2026-01-01","end":"2026-03-31"},"sort_type":"CREATE_TIME"}
{"space_ids":["space_1234567890fedcba"]}
```

## 결과 판별

- `result_meta.doc_types == SHEET`: 스프레드시트, 이후 `lark-sheets`로 전환
- 기타 유형: 해당 skill 또는 API로 계속 처리

## 판단 규칙

- 파라미터 전달: 사용자가 검색 키워드를 줬다면 반드시 `--query "<키워드>"`를 명시해 사용하세요. `lark-cli docs +search 방안`, `lark-cli docs +search xxx(검색 키워드)` 같은 위치 인자 작성법은 생성하지 마세요.
- 조회 의미: --query의 고급 문법(intitle:, "", - 등)을 우선 활용해 필터 로직을 서버로 내려야 합니다. 사용자가 "제목이 정확히 X"를 요구하면 --query "intitle:\"X\""를 바로 사용하고, 먼저 퍼지 검색을 한 뒤 클라이언트에서 2차 선별하는 것은 절대 금지합니다. 서버 문법으로 처리할 수 없는 복잡한 로컬 비교 상황에서만 클라이언트 필터를 허용하며, 비교 전에 반드시 title_highlighted의 강조 태그를 제거하세요.
- 개체 보완: 사용자가 "특정 그룹에 공유된 문서"로 검색하려면 먼저 `lark-im`으로 `chat_id`를 얻어 `chat_ids`를 채우세요. "특정인이 공유한 문서"로 검색하려면 먼저 `lark-contact`로 `open_id`를 얻어 `sharer_ids`를 채우세요.
- 결과 0건 폴백: 사용자의 명시적 유형 제약 때문에 `doc_types`를 넣었는데 결과가 0건이면 "지정한 유형에서는 찾지 못했습니다"라고 알릴 수 있습니다. 사용자의 명확한 제약을 어기지 않는 전제에서만 유형을 넓혀 다시 시도하자고 제안하세요.
- 진입점 선택: 사용자가 "표 제목 찾아 줘", "이름이 `X`인 스프레드시트 찾아 줘", "특정 보고서 검색"이라고 할 때도 기본적으로 `docs +search`를 사용하세요. 파일 간 검색에 `sheets +find`를 잘못 쓰지 마세요.
- 페이지 전략: 기본적으로 **첫 페이지**만 반환하고 `has_more` / `page_token`을 설명하세요. 사용자가 "전체 결과", "계속 다음 페이지", "전수 스캔", "모든 결과", "전체 목록"을 명확히 요구할 때만 계속 페이지를 넘기세요.
- 페이지 상한: 사용자가 전체를 요구해도 한 턴에 최대 **5페이지**까지만 먼저 가져오세요(기본 `page-size=20` 기준 최대 약 100건). 상한에 도달하면 현재 진행 상황과 추가 페이지 여부를 먼저 알리고, 다음 묶음을 계속할지는 사용자가 정하게 하세요.
- 총수 기준: `total`은 OpenAPI의 검색 결과 총수이며 클라이언트 2차 선별 후의 정확한 수와 같지 않을 수 있습니다. 로컬 필터, 중복 제거, 제목 정확 일치에 의존하는 상황에서는 "정확한 총수"를 기본으로 약속하지 마세요.
- 원본 반환: 사용자가 "API 데이터를 그대로 반환 / 원본 반환"을 요청하면 `--format json`을 우선 사용하고, 추가 제목 정확 필터나 요약 재작성은 하지 마세요.
- 시간 표현: 사용자가 "3~6개월 전", "최근 반년" 같은 상대 시간을 말하면 먼저 명확한 절대 시간으로 변환한 뒤 `filter.open_time` / `filter.create_time`에 쓰세요.
- skill 간 handoff: 검색 대상이 특정 spreadsheet라면 일치한 제목, URL, token 등 위치 정보를 반환한 뒤 `lark-sheets`로 전환해 이후 작업을 이어 가고, `docs +search`를 객체 내부 조회로 취급하지 마세요.

## 권한

| 작업 | 필요한 scope |
|------|-----------|
| 드라이브 객체 검색(문서 / Wiki / 표 리소스 탐색 포함) | `search:docs:read` |

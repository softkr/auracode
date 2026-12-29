# base shortcut record JSON 규격(lark-base-shortcut-record-value)

> 적용 명령: `lark-cli base +record-upsert`

이 문서는 AI가 한 번에 올바르게 쓰도록, **shortcut으로 레코드를 쓸 때** 권장하는 `--json` 형식을 정의한다.

## 1. 최상위 규칙(반드시 준수)

- `--json`은(는) 반드시 JSON 객체여야 한다.
- 최상위에 필드 매핑을 바로 전달한다: `{"필드 이름 또는 필드 ID": 값}`.
- 한 payload에서 같은 필드는 한 가지 key(필드 이름 또는 필드 ID)만 사용하고 중복하지 않는다.
- 쓰기 전에 `+field-list`(으)로 필드의 `type/style/multiple`을 가져온 뒤 값을 구성한다.

## 2. 유형별 값 형식과 예시

### 2.1 text / phone / url

**권장 값**: 문자열.

```json
{
    "제목": "Hello",
    "연락처": "1380000000000",
    "공식 사이트": "https://example.com"
}
```

**Schema**

```json
{ "type": "string", "description": "text field cell, example: \"one string and [one url](https://foo.bar)\"" }
```

### 2.2 number

**권장 값**: 숫자.

```json
{
    "작업 시간": 12.5,
    "예산": 3000
}
```

**Schema**

```json
{ "type": "number", "description": "number field cell, can be any float64 value" }
```

### 2.3 select(단일 선택/다중 선택/단계)

**권장 값**:
- 단일 선택: 문자열
- 다중 선택: 문자열 배열

```json
{
    "상태": "Todo",
    "태그": ["백엔드", "우선순위 높음"]
}
```

**Schema**

```json
{ "type": "array", "items": { "type": "string", "description": "option name" }, "description": "select field cell, example: [\"option_1\", \"option_2\"]" }
```

### 2.4 datetime

**권장 값**: `YYYY-MM-DD HH:mm:ss` 문자열(안전한 작성법).

```json
{
    "마감 시간": "2026-03-24 10:00:00"
}
```

**Schema**

```json
{ "type": "string", "description": "datetime field cell. accepts common datetime strings and timestamp-like values. Prefer \"YYYY-MM-DD HH:mm:ss\" in requests because it is the most stable format and matches the API output. Example: \"2026-01-01 19:30:00\"" }
```

### 2.5 checkbox

**권장 값**: 불리언.

```json
{
    "완료됨": true
}
```

**Schema**

```json
{ "type": "boolean", "description": "checkbox field cell" }
```

### 2.6 user

**권장 값**: 객체 배열. 각 요소에는 최소한 `id`가 있어야 한다.

```json
{
    "담당자": [
      { "id": "ou_xxx" }
    ]
}
```

**Schema**

```json
{ "type": "array", "items": { "type": "object", "properties": { "id": { "type": "string", "description": "user id" } }, "required": ["id"], "additionalProperties": false }, "description": "user field cell, example: [{\"id\": \"ou_123\"}]" }
```

### 2.7 link

**권장 값**: 객체 배열. 각 요소에는 최소한 `id`가 있어야 한다.

```json
{
    "연결 작업": [
      { "id": "rec_xxx" }
    ]
}
```

**Schema**

```json
{ "type": "array", "items": { "type": "object", "properties": { "id": { "type": "string", "description": "record id" } }, "required": ["id"], "additionalProperties": false }, "description": "link field cell, example: [{\"id\": \"rec_123\"}]" }
```

### 2.8 location

**권장 값**: 객체 `{lng, lat}`.

```json
{
    "좌표": {
      "lng": 116.397428,
      "lat": 39.90923
    }
}
```

**Schema**

```json
{
  "type": "object",
  "properties": { "lng": { "type": "number", "description": "Longitude" }, "lat": { "type": "number", "description": "Latitude" } },
  "required": ["lng", "lat"],
  "additionalProperties": false,
  "description": "location field cell, example: {\"lng\": 113.94765, \"lat\": 22.528533}"
}
```

### 2.9 attachment

agent에게 첨부 파일 업로드는 **별도 경로**이다. 사용자가 로컬 파일을 레코드에 추가하려면 반드시 `lark-cli base +record-upload-attachment`(으)로 기존 레코드에 업로드해야 한다.

**Schema - attachment**

```json
{
  "type": "array",
  "items": { "type": "object", "properties": { "file_token": { "type": "string", "minLength": 0, "maxLength": 50 }, "name": { "type": "string", "minLength": 1, "maxLength": 255 } }, "required": ["file_token", "name"], "additionalProperties": false },
  "description": "attachment field cell. For agent, do not synthesize this payload via +record-upsert; must use +record-upload-attachment to upload files."
}
```

## 3. 읽기 전용 필드(쓰지 말 것)

다음 필드는 레코드를 쓸 때 읽기 전용으로 간주한다:
- `auto_number`
- `lookup`
- `formula`
- `created_time` / `modified_time`
- `created_by` / `modified_by`

## 4. 바로 쓸 수 있는 전체 예시

```json
{
    "제목": "Created from shortcut",
    "상태": "Todo",
    "태그": ["높은 우선순위", "외부 의존"],
    "작업 시간": 8,
    "마감 시간": "2026-03-24 10:00:00",
    "완료됨": false,
    "담당자": [{ "id": "ou_123" }],
    "연결 작업": [{ "id": "rec_456" }],
    "좌표": { "lng": 116.397428, "lat": 39.90923 }
}
```

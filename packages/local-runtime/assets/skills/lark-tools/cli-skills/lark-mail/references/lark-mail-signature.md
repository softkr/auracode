# mail +signature

> **전제 조건:** 먼저 [`../../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽어 인증, 전역 파라미터, 안전 규칙을 파악하세요.

메일함 서명 목록이나 상세 정보를 조회한다. 서명 유형, 기본 사용 여부, 내용 미리보기 등을 반환한다. TENANT(기업) 서명의 템플릿 변수는 실제 값으로 자동 치환된다.

이 skill에 대응하는 shortcut: `lark-cli mail +signature`.

## 명령

```bash
# 모든 서명 나열
lark-cli mail +signature

# 특정 서명의 상세 정보 보기(렌더링된 내용 미리보기, 템플릿 변수 값, 이미지 정보)
lark-cli mail +signature --detail <signature_id>

# 메일함 지정
lark-cli mail +signature --from shared@example.com
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--from <email>` | 아니요 | 메일 주소(기본값 `me`) |
| `--detail <id>` | 아니요 | 서명 ID, 상세 조회. 생략하면 모든 서명을 나열 |

## 반환값

**목록 모드:**

```json
{
  "ok": true,
  "data": {
    "signatures": [
      {
        "id": "<서명ID>",
        "name": "개인 서명",
        "type": "USER",
        "content_preview": "이것은 내 서명 내용입니다 [image] 하이퍼링크 하하"
      },
      {
        "id": "<서명ID>",
        "name": "기업 서명",
        "type": "TENANT",
        "is_send_default": true,
        "is_reply_default": true,
        "content_preview": "기업 서명 이름: 김민수 부서: 개발팀"
      }
    ]
  }
}
```

**상세 모드(`--detail`):**

```json
{
  "ok": true,
  "data": {
    "id": "<서명ID>",
    "name": "기업 서명",
    "type": "TENANT",
    "is_send_default": true,
    "is_reply_default": true,
    "images": [
      {"cid": "76CEB29E-...", "file_key": "121011...", "image_name": "image.png"}
    ],
    "template_vars": {"B-NAME": "김민수", "B-DEPARTMENT": "개발팀"},
    "content_preview": "기업 서명 이름: 김민수 부서: 개발팀"
  }
}
```

## 필드 설명

| 필드 | 설명 |
|------|------|
| `type` | `USER`(사용자 서명, 편집 가능) 또는 `TENANT`(기업 서명, 관리자 템플릿으로 제어) |
| `is_send_default` | 새 메일의 기본 서명인지 여부 |
| `is_reply_default` | 답장/전달의 기본 서명인지 여부 |
| `images` | 서명 인라인 이미지 메타데이터(상세 모드에서만) |
| `template_vars` | TENANT 서명에서 치환된 템플릿 변수 값(상세 모드에서만) |
| `content_preview` | 서명 내용의 일반 텍스트 미리보기(`<img>`는 `[image]`로 표시, 최대 200자) |

## compose shortcut과 함께 사용

서명 ID를 확인한 뒤 발송/답장/전달할 때 서명을 첨부할 수 있다:

```bash
# 서명 목록을 조회해 ID 확인
lark-cli mail +signature

# 메일 발송 시 서명 첨부
lark-cli mail +send --to alice@example.com --subject '안녕하세요' --body '<p>내용</p>' --signature-id <서명ID>
```

# base +dashboard-block-list

> **전제 조건:** 먼저 [lark-base-dashboard.md](lark-base-dashboard.md)를 읽고 전체 워크플로를 파악하세요.

대시보드의 모든 컴포넌트(Block)를 페이지 단위로 나열한다. 주로 1) 대시보드에 어떤 컴포넌트가 있는지 확인, 2) 이후 편집/삭제에 쓸 컴포넌트 ID와 유형 획득에 쓴다.

## 권장 명령

```bash
lark-cli base +dashboard-block-list \
  --base-token bascn***************CtadY \
  --dashboard-id blkxxx
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base Token |
| `--dashboard-id <id>` | 예 | 대시보드 ID |
| `--page-size <n>` | 아니요 | 페이지당 개수, 기본 20, 최대 100 |
| `--page-token <token>` | 아니요 | 페이지 마커 |
| `--format <fmt>` | 아니요 | 출력 형식: json / pretty / table / csv / ndjson |
| `--dry-run` | 아니요 | API 호출 미리보기, 실행하지 않음 |

## 반환 예시

```json
{
  "items": [
    {"block_id": "chtxxxxxxxx", "name": "차트", "type": "column"},
    {"block_id": "chtxxxxxxxx", "name": "총이익", "type": "statistics"}
  ],
  "total": 4,
  "has_more": false
}
```

## 반환 핵심

| 필드 | 설명 |
|------|------|
| `items` | 컴포넌트 목록, 각 항목은 `block_id`(ID), `name`(이름), `type`(유형) 포함|
| `total` | 컴포넌트 총수 |
| `has_more` | 컴포넌트가 더 있는지 여부(`true`이면 `page_token`으로 계속 조회)|

## 함정

- `+dashboard-block-list`는 동시 호출 금지. 일괄 실행할 때는 직렬로만 실행.

## 참고

- [lark-base-dashboard.md](lark-base-dashboard.md) — dashboard 모듈 안내

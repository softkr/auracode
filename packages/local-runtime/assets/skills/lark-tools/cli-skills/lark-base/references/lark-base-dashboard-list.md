# base +dashboard-list

> **전제 조건:** 먼저 [lark-base-dashboard.md](lark-base-dashboard.md)를 읽고 전체 워크플로를 파악하세요.

Base 하나의 모든 대시보드를 페이지 단위로 나열한다. 주로 1) 현재 어떤 대시보드가 있는지 확인, 2) 이후 작업(컴포넌트 추가, 상세 조회 등)에 쓸 dashboard_id 획득에 쓴다.

## 핵심 제약

- `+dashboard-list`는 동시 호출 금지. 여러 Base를 일괄 조회할 때는 반드시 직렬로 실행.

## 권장 명령

```bash
lark-cli base +dashboard-list \
  --base-token VwGhb**************fMnod
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base Token |
| `--page-size <n>` | 아니요 | 페이지당 개수 |
| `--page-token <token>` | 아니요 | 페이지 마커 |
| `--format <fmt>` | 아니요 | 출력 형식: json / pretty / table / csv / ndjson |
| `--dry-run` | 아니요 | API 호출 미리보기, 실행하지 않음 |

## 반환 예시

```json
{
  "items": [
    {"dashboard_id": "blkxxxxxxxxxxxx", "name": "상품 종합 대시보드"},
    {"dashboard_id": "blkxxxxxxxxxxxx", "name": "주문 종합 대시보드"},
    {"dashboard_id": "blkxxxxxxxxxxxx", "name": "매출 데이터 분석 대시보드"}
  ],
  "total": 3,
  "has_more": false
}
```

## 반환 핵심

| 필드 | 설명 |
|------|------|
| `items` | 대시보드 목록, 각 항목은 `dashboard_id`(ID)와 `name`(이름) 포함|
| `total` | 총수 |
| `has_more` | 다음 페이지 존재 여부(`true`이면 `page_token`으로 계속 조회)|

## 참고

- [lark-base-dashboard.md](lark-base-dashboard.md) — dashboard 모듈 안내

# base +dashboard-get

> **전제 조건:** 먼저 [lark-base-dashboard.md](lark-base-dashboard.md)를 읽고 전체 워크플로를 파악하세요.

대시보드 상세(이름, 테마 설정, 포함된 모든 컴포넌트 목록)를 조회한다. 주로 1) 대시보드에 어떤 컴포넌트가 있는지 확인, 2) 이후 편집/삭제에 쓸 컴포넌트 ID 획득에 쓴다.

## 권장 명령

```bash
lark-cli base +dashboard-get \
  --base-token VwGhb**************fMnod \
  --dashboard-id blkxxxxxxx
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base Token |
| `--dashboard-id <id>` | 예 | 대시보드 ID |
| `--format <fmt>` | 아니요 | 출력 형식 |
| `--dry-run` | 아니요 | API 호출 미리보기, 실행하지 않음 |

## 반환 예시

```json
{
  "dashboard_id": "blkxxxxxxxxxxxx",
  "name": "데이터 분석 대시보드",
  "theme": {
    "theme_style": "default"
  },
  "blocks": [
    {
      "block_id": "chtxxxxxxxx",
      "block_name": "총순이익",
      "block_type": "statistics"
    },
    {
      "block_id": "chtxxxxxxxx",
      "block_name": "품목 비중",
      "block_type": "pie"
    }
  ]
}
```

## 반환 핵심

| 필드 | 유형 | 설명 |
|------|------|------|
| `dashboard_id` | string | 대시보드 ID(예: `blkxxxxxxxxxxxx`)|
| `name` | string | 대시보드 이름 |
| `theme.theme_style` | string | 테마 스타일: `default` / `SimpleBlue` / `DarkGreen` / `summerBreeze` / `simplistic` / `energetic` / `deepDark` / `futuristic` |
| `blocks` | []object | 컴포넌트 목록, 각 항목은 `block_id`(컴포넌트ID), `block_name`(이름), `block_type`(유형, 예: `column`/`line`/`pie`) 포함|

## 참고

- [lark-base-dashboard.md](lark-base-dashboard.md) — dashboard 모듈 안내

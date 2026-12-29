# base +dashboard-block-get

> **전제 조건:** 먼저 [lark-base-dashboard.md](lark-base-dashboard.md)를 읽고 전체 워크플로를 파악하세요.

대시보드의 단일 컴포넌트 상세(data_config 전체 설정 포함)를 조회한다. 주로 1) 컴포넌트의 전체 설정 확인, 2) 컴포넌트 편집 전 현재 설정 파악에 쓴다.

## 권장 명령

```bash
lark-cli base +dashboard-block-get \
  --base-token bascn***************CtadY \
  --dashboard-id blkxxx \
  --block-id chtxxxxxxxx
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base Token |
| `--dashboard-id <id>` | 예 | 대시보드 ID |
| `--block-id <id>` | 예 | Block ID |
| `--user-id-type <type>` | 아니요 | 사용자 ID 유형: open_id / union_id / user_id |
| `--format <fmt>` | 아니요 | 출력 형식 |
| `--dry-run` | 아니요 | API 호출 미리보기, 실행하지 않음 |

## 반환 예시

```json
{
  "block": {
    "block_id": "chtxxxxxxxx",
    "name": "세로 막대 차트",
    "type": "column",
    "data_config": {
      "table_name": "전자상거래 거래 내역",
      "series": [{"field_name": "마케팅 비용", "rollup": "SUM"}],
      "group_by": [{"field_name": "품목", "mode": "integrated"}]
    },
    "layout": {"x": 0, "y": 0, "w": 6, "h": 4}
  }
}
```

## 반환 핵심

| 필드 | 설명                            |
|------|-------------------------------|
| `block.block_id` | 컴포넌트 ID                     |
| `block.name` | 컴포넌트 이름                     |
| `block.type` | 컴포넌트 유형(예: `column`/`line`/`pie`) |
| `block.data_config` | 데이터 설정(컴포넌트 생성/편집 시 이 필드를 바탕으로 수정 가능) |
| `block.layout` | 레이아웃 정보(읽기 전용, x/y/w/h 좌표와 크기) |

## 참고

- [lark-base-dashboard.md](lark-base-dashboard.md) — dashboard 모듈 안내

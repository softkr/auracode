# base +dashboard-block-update

> **전제 조건:** 먼저 [lark-base-dashboard.md](lark-base-dashboard.md)를 읽고 전체 워크플로를 파악하세요
> **핵심:** 업데이트 전에 반드시 [dashboard-block-data-config.md](dashboard-block-data-config.md)를 읽고 data_config 구조와 업데이트 규칙을 파악하세요

대시보드 컴포넌트의 이름이나 데이터 설정을 업데이트한다.

## 핵심 제약

- **`type`과 `layout`은 수정 불가** — `name`과 `data_config`만 업데이트할 수 있다.
- **`data_config`는 최상위 key 단위로 merge** — 수정할 최상위 필드만 전달하면 되고, 전달하지 않은 필드는 원래 값이 유지된다. 단, 각 필드 내부는 전체 교체다(예: 새 `filter`를 전달하면 옛 `filter`를 완전히 덮어씀).
- **`series`와 `count_all`은 택일** — 최소 하나는 제공해야 한다.
- **테이블은 ID가 아니라 name 사용** — `table_name`은 테이블 이름(예: “주문 테이블”)에 해당하며 `table_id`가 아니다.
- **`user_id_type`**은 filter에 사용자 필드가 관련될 때만 의미가 있다.

> [!TIP]
> CLI는 기본으로 `data_config`를 가볍게 검사하고 정규화한다. 특수한 상황에 맞춰야 하면 `--no-validate`를 붙여 건너뛸 수 있다.

## 권장 명령

```bash
# 예시 1: 컴포넌트 이름 업데이트
lark-cli base +dashboard-block-update \
  --base-token xxx \
  --dashboard-id blk_xxx \
  --block-id chtxxxxxxxx \
  --name "새 이름"

# 예시 2: 데이터 설정 업데이트(바꿀 필드만 전달, 전달하지 않은 필드는 원래 값 유지)
lark-cli base +dashboard-block-update \
  --base-token xxx \
  --dashboard-id blk_xxx \
  --block-id chtxxxxxxxx \
  --data-config '{"filter":{"conjunction":"and","conditions":[{"field_name":"상태","operator":"is","value":"완료"}]}}'
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base Token |
| `--dashboard-id <id>` | 예 | 대시보드 ID |
| `--block-id <id>` | 예 | Block ID |
| `--name <name>` | 아니요 | 새 이름 |
| `--data-config <json>` | 아니요 | 데이터 설정 JSON. **구조는 block의 `type`에 따라 달라짐**. **⚠️ 구성 방법은 반드시 [dashboard-block-data-config.md](dashboard-block-data-config.md)를 읽고 파악할 것** |
| `--user-id-type <type>` | 아니요 | 사용자 ID 유형, filter에 사용자 필드가 관련될 때 사용 |
| `--no-validate` | 아니요 | data_config 로컬 검사를 건너뜀(특수한 상황 호환용) |
| `--dry-run` | 아니요 | API 호출 미리보기, 실행하지 않음 |

## 반환 예시

```json
{
  "block": {
    "block_id": "chtxxxxxxxx",
    "name": "새 이름",
    "type": "column",
    "data_config": {
      "table_name": "주문 테이블",
      "series": [{"field_name": "금액", "rollup": "SUM"}],
      "group_by": [{"field_name": "카테고리", "mode": "integrated"}]
    }
  },
  "updated": true
}
```

## 반환 핵심

| 필드 | 설명 |
|------|------|
| `block.block_id` | 컴포넌트 ID |
| `block.name` | 업데이트 후 이름 |
| `block.type` | 컴포넌트 유형(수정 불가)|
| `block.data_config` | 업데이트 후 데이터 설정 |
| `updated` | 업데이트 성공 여부 |

> [!CAUTION]
> 이는 **쓰기 작업**이다 — 실행 전에 반드시 사용자에게 확인해야 한다.

## 참고

- [lark-base-dashboard.md](lark-base-dashboard.md) — dashboard 모듈 안내
- [dashboard-block-data-config.md](dashboard-block-data-config.md) — data_config 구조, 차트 유형, filter 규칙

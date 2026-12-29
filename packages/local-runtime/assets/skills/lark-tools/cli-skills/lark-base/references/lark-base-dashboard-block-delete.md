# base +dashboard-block-delete

> **전제 조건:** 먼저 [lark-base-dashboard.md](lark-base-dashboard.md)를 읽고 전체 워크플로를 파악하세요.

대시보드의 컴포넌트(Block) 하나를 삭제한다. 복구할 수 없다.

## 권장 명령

```bash
lark-cli base +dashboard-block-delete \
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
| `--dry-run` | 아니요 | API 호출 미리보기, 실행하지 않음 |

## 반환 예시

```json
{
  "block_id": "chtxxxxxxxx",
  "deleted": true
}
```

## 반환 핵심

| 필드 | 설명 |
|------|------|
| `block_id` | 삭제된 컴포넌트 ID |
| `deleted` | 삭제 성공 여부 |

> [!CAUTION]
> 이는 **쓰기 작업**이며 **되돌릴 수 없다** — 실행 전에 반드시 사용자에게 확인해야 한다.

## 참고

- [lark-base-dashboard.md](lark-base-dashboard.md) — dashboard 모듈 안내

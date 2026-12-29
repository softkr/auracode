# base +dashboard-arrange

> **전제 조건:** 먼저 [lark-base-dashboard.md](lark-base-dashboard.md)를 읽고 전체 워크플로를 파악하세요

대시보드 컴포넌트 레이아웃을 자동으로 재배치한다. 서버가 컴포넌트 수와 유형에 따라 레이아웃을 지능적으로 최적화한다.

## 사용 시나리오

| 시나리오 | 설명 |
|------|------|
| **0에서 1까지 구축한 뒤** | `+dashboard-create`와 `+dashboard-block-create`로 대시보드를 만든 뒤 기본 레이아웃이 정돈되어 보이지 않을 수 있으므로, 이 명령으로 전체를 한 번 재배치하는 것을 권장 |
| **사용자가 명확히 요구** | 사용자가 기존 대시보드의 레이아웃 재배치나 보기 좋게 다듬기를 직접 요청할 때 |

> [!CAUTION]
> - 사용자가 명확히 요구하지 않았는데 기존 대시보드에 이 명령을 자동 호출하는 것은 **권장하지 않음**
> - 배치 결과는 **서버의 지능형 추천**이며 사용자 기대와 완전히 일치하지 않을 수 있음
> - 구체적인 위치를 지정할 수 없음(예: “첫 줄에 A, 둘째 줄에 B”). 배치 논리는 **적응형**임

## 권장 명령

```bash
# 기본 사용법
lark-cli base +dashboard-arrange \
  --base-token xxx \
  --dashboard-id blk_xxx
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base Token |
| `--dashboard-id <id>` | 예 | 대시보드 ID |
| `--user-id-type <type>` | 아니요 | 사용자 ID 유형: open_id / union_id / user_id |
| `--dry-run` | 아니요 | API 호출 미리보기, 실행하지 않음 |

## 반환 예시

```json
{
  "dashboard_id": "blk_xxx",
  "name": "데이터 분석",
  "blocks": [
    {
      "block_id": "chtbxxxx",
      "block_name": "총매출액",
      "block_type": "statistics",
      "layout": {
        "x": 0,
        "y": 0,
        "w": 6,
        "h": 6
      }
    },
    {
      "block_id": "chtbcrxxxx",
      "block_name": "월별 추세",
      "block_type": "column",
      "layout": {
        "x": 6,
        "y": 0,
        "w": 6,
        "h": 6
      }
    }
  ],
  "arranged": true
}
```

## 반환 핵심

| 필드 | 설명 |
|------|------|
| `blocks[].layout` | 재배치 후 레이아웃 정보, x/y/w/h 포함 |
| `arranged` | 재배치 성공 여부 |

> [!CAUTION]
> 이는 **쓰기 작업**이다 — 실행 전에 반드시 사용자에게 확인해야 한다.

## 참고

- [lark-base-dashboard.md](lark-base-dashboard.md) — dashboard 모듈 안내

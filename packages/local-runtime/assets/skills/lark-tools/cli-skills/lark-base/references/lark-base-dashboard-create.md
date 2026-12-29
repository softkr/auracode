# base +dashboard-create

> **전제 조건:** 먼저 [lark-base-dashboard.md](lark-base-dashboard.md)를 읽고 전체 워크플로를 파악하세요.

빈 대시보드를 생성한다. 생성에 성공하면 반환된 `dashboard_id`를 반드시 기록한다. 이후 컴포넌트 추가와 대시보드 관리에 필요하다.

## 핵심 제약

- **dashboard_id**는 create 반환값에서 얻으며, 이후 get/update/delete에 사용한다.

## 권장 명령

```bash
# 대시보드 생성
lark-cli base +dashboard-create \
  --base-token VwGhb**************fMnod \
  --name "매출 리포트"

# 대시보드 생성(테마 지정)
lark-cli base +dashboard-create \
  --base-token VwGhb**************fMnod \
  --name "매출 리포트" \
  --theme-style default
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base Token |
| `--name <name>` | 예 | 대시보드 이름 |
| `--theme-style <style>` | 아니요 | 테마 스타일(아래 열거값 참고) |
| `--dry-run` | 아니요 | API 호출 미리보기, 실행하지 않음 |

### theme-style 열거값

| 값 | 설명 |
|------|------|
| `default` | 기본 테마 |
| `SimpleBlue` | 심플 블루 |
| `DarkGreen` | 진녹색 |
| `summerBreeze` | 여름 산들바람 |
| `simplistic` | 간결 |
| `energetic` | 활기 |
| `deepDark` | 어두운 색 |
| `futuristic` | 미래적 |

## 반환 예시

```json
{
  "dashboard_id": "blkxxxxxxxxxxxx",
  "name": "데이터 분석 대시보드",
  "theme": {
    "theme_style": "default"
  }
}
```

## 반환 핵심

| 필드 | 설명 |
|------|------|
| `dashboard_id` | 대시보드 ID(예: `blkxxxxxxxxxxxx`). 이후 작업에 모두 필요하므로 반드시 기록 |
| `name` | 대시보드 이름 |
| `theme.theme_style` | 테마 스타일 |

> [!CAUTION]
> 이는 **쓰기 작업**이다 — 실행 전에 반드시 사용자에게 확인해야 한다.

## 참고

- [lark-base-dashboard.md](lark-base-dashboard.md) — dashboard 모듈 안내

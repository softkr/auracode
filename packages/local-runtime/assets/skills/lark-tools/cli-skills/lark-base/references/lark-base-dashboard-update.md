# base +dashboard-update

> **전제 조건:** 먼저 [lark-base-dashboard.md](lark-base-dashboard.md)를 읽고 전체 워크플로를 파악하세요.

대시보드 이름이나 테마를 업데이트한다.

## 권장 명령

```bash
lark-cli base +dashboard-update \
  --base-token VwGhb**************fMnod \
  --dashboard-id blkxxxxxxx \
  --name "새 이름" \
  --theme-style default
```

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base Token |
| `--dashboard-id <id>` | 예 | 대시보드 ID |
| `--name <name>` | 아니요 | 새 이름 |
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
  "dashboard": {
    "dashboard_id": "blkxxxxxxxxxxxx",
    "name": "새 이름",
    "theme": {
      "theme_style": "default"
    }
  },
  "updated": true
}
```

## 반환 핵심

| 필드 | 설명 |
|------|------|
| `dashboard` | 업데이트된 대시보드 객체 |
| `dashboard.name` | 새 이름(업데이트한 경우)|
| `dashboard.theme.theme_style` | 새 테마(업데이트한 경우)|
| `updated` | 업데이트 성공 여부 |

> [!CAUTION]
> 이는 **쓰기 작업**이다 — 실행 전에 반드시 사용자에게 확인해야 한다.

## 참고

- [lark-base-dashboard.md](lark-base-dashboard.md) — dashboard 모듈 안내

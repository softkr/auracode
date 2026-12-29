# base +dashboard-block-create

> **전제 조건:** 먼저 [lark-base-dashboard.md](lark-base-dashboard.md)를 읽고 전체 워크플로를 파악하세요
> **핵심:** 생성 전에 반드시 [dashboard-block-data-config.md](dashboard-block-data-config.md)를 읽고 컴포넌트 유형과 data_config 구조를 파악하세요

대시보드에 컴포넌트(Block) 하나를 생성한다.

## 핵심 제약

- **`type`은 생성 후 변경 불가**이므로 생성할 때 반드시 올바르게 선택
- **`data_config` 구조는 `type`에 따라 달라지며** 컴포넌트 유형마다 필드가 다름. **⚠️ 구성 방법은 반드시 [dashboard-block-data-config.md](dashboard-block-data-config.md)를 읽고 파악할 것**
- **컴포넌트 생성은 반드시 직렬로 실행**하며 동시 실행 불가

## 권장 명령

```bash
# 간단한 예시: 지표 카드 생성(레코드 수 통계)
lark-cli base +dashboard-block-create \
  --base-token xxx \
  --dashboard-id blk_xxx \
  --name "총 레코드 수" \
  --type statistics \
  --data-config '{"table_name":"주문 테이블","count_all":true}'

# 텍스트 컴포넌트 예시(Markdown 서식 텍스트)
lark-cli base +dashboard-block-create \
  --base-token xxx \
  --dashboard-id blk_xxx \
  --name "설명 문구" \
  --type text \
  --data-config '{"text":"# 제목\n## 부제목\n**굵게** *기울임* ~~삭제~~\n1. 목록1\n2. 목록2"}'

# 복잡한 설정은 파일로 전달
lark-cli base +dashboard-block-create \
  --base-token xxx \
  --dashboard-id blk_xxx \
  --name "매출액 추세" \
  --type line \
  --data-config @config.json
```

전체 절차는 [lark-base-dashboard.md](lark-base-dashboard.md)의 「시나리오 1: 0에서 1까지 대시보드 만들기」 참고

## 파라미터

| 파라미터 | 필수 | 설명 |
|------|------|------|
| `--base-token <token>` | 예 | Base Token |
| `--dashboard-id <id>` | 예 | 대시보드 ID(`+dashboard-list/get`으로 획득) |
| `--name <name>` | **예** | 컴포넌트 이름(중복 허용) |
| `--type <type>` | **예** | 컴포넌트 유형, 아래 열거값 참고. **type마다 data_config 구조가 다름**. 자주 쓰는 값: `column`(세로 막대 차트), `line`(꺾은선 차트), `pie`(원형 차트), `statistics`(지표 카드), `text`(텍스트) |
| `--data-config <json>` | 아니요 | 데이터 설정 JSON, **구조는 type에 따라 달라짐**. **⚠️ 구성 방법은 반드시 [dashboard-block-data-config.md](dashboard-block-data-config.md)를 읽고 파악할 것**. 생성 시 로컬 검사를 하고, 업데이트 시에는 백엔드가 검사 |
| `--user-id-type <type>` | 아니요 | 사용자 ID 유형, filter에 사용자 필드가 관련될 때 사용 |
| `--dry-run` | 아니요 | API 호출 미리보기, 실행하지 않음 |

### type 열거값

| 값 | 설명 |
|----|------|
| `column` | 세로 막대 차트 |
| `bar` | 가로 막대 차트 |
| `line` | 꺾은선 차트 |
| `pie` | 원형 차트 |
| `ring` | 도넛 차트 |
| `area` | 영역 차트 |
| `combo` | 혼합 차트 |
| `scatter` | 분산형 차트 |
| `funnel` | 깔때기 차트 |
| `wordCloud` | 워드 클라우드 |
| `radar` | 레이더 차트 |
| `statistics` | 지표 카드 |
| `text` | 텍스트(Markdown 지원) |

## 반환 예시

```json
{
  "block": {
    "block_id": "chtxxxxxxxx",
    "name": "총 레코드 수",
    "type": "statistics",
    "data_config": {
      "table_name": "전자상거래 거래 내역",
      "count_all": true
    }
  },
  "created": true
}
```

## 반환 핵심

| 필드 | 설명 |
|------|------|
| `block.block_id` | 컴포넌트 ID. 이후 편집/삭제에 필요하므로 반드시 기록 |
| `block.name` | 컴포넌트 이름 |
| `block.type` | 컴포넌트 유형 |
| `block.data_config` | 실제 생성된 데이터 설정(백엔드가 자동 추가한 기본값이 포함될 수 있음)|
| `created` | 생성 성공 여부 |

> [!CAUTION]
> 이는 **쓰기 작업**이다 — 실행 전에 반드시 사용자에게 확인해야 한다.


## 참고

- [lark-base-dashboard.md](lark-base-dashboard.md) — dashboard 모듈 안내
- [dashboard-block-data-config.md](dashboard-block-data-config.md) — data_config 구조, 차트 유형, filter 규칙

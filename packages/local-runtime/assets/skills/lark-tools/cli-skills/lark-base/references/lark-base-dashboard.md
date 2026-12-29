# Dashboard(대시보드/데이터 현황판) 모듈 안내

> **전제 조건:** 먼저 [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md)를 읽고 인증, 전역 파라미터, 보안 규칙을 파악하세요.

Dashboard는 Base의 데이터 시각화 현황판으로, 테이블 데이터를 **컴포넌트**(차트, 지표 카드 등)로 만들어 보여 준다.

## 핵심 개념

- **Dashboard(대시보드)**: 컨테이너, 여러 컴포넌트를 포함
- **Block(컴포넌트)**: 대시보드의 개별 시각화 요소(세로 막대, 꺾은선, 원형 차트, 지표 카드 등)
- **data_config**: 컴포넌트의 데이터 소스 설정(테이블 이름, 필드, 그룹 등)

## 기능 한눈에 보기

| 하려는 작업 | 사용할 명령 | 핵심 문서 |
|------|-----------|---------|
| 생성/삭제/이름 변경 | `+dashboard-create/delete/update` | 이 페이지 아래 「대시보드 관리」 |
| 대시보드에 컴포넌트 추가 | `+dashboard-block-create` | 먼저 [lark-base-dashboard-block-create.md](lark-base-dashboard-block-create.md), 그다음 [dashboard-block-data-config.md](dashboard-block-data-config.md) 읽기 |
| 컴포넌트 수정 | `+dashboard-block-update` | 먼저 [lark-base-dashboard-block-update.md](lark-base-dashboard-block-update.md), 그다음 [dashboard-block-data-config.md](dashboard-block-data-config.md) 읽기 |
| 대시보드의 컴포넌트 확인 | `+dashboard-get` 또는 `+dashboard-block-list` | 이 페이지 아래 「대시보드 보기」 |
| 컴포넌트 레이아웃 지능형 재배치 | `+dashboard-arrange` | [lark-base-dashboard-arrange.md](lark-base-dashboard-arrange.md) |

## 대표 시나리오 워크플로

### 시나리오 1: 0에서 1까지 대시보드 만들기

예시: 매출 데이터 분석 대시보드 구축

```bash
# 1단계: 빈 대시보드 생성
lark-cli base +dashboard-create --base-token xxx --name "매출 데이터 분석"
# 반환된 dashboard_id 기록

# 2단계: 데이터 소스 정보 가져오기
lark-cli base +table-list --base-token xxx
lark-cli base +field-list --base-token xxx --table-id tbl_xxx

# 3단계: 생성할 컴포넌트 계획(사용자 요구에 따라 컴포넌트 유형과 수 결정)
# 예: 총매출액(지표 카드), 월별 추세(꺾은선 차트), 품목 비중(원형 차트)

# 4단계: 컴포넌트를 순서대로 생성(반드시 직렬 실행, 동시 실행 불가)
# 중요: 컴포넌트 생성 전에 [lark-base-dashboard-block-create.md](lark-base-dashboard-block-create.md)를 읽고 명령 파라미터 파악
# 이어서 [dashboard-block-data-config.md](dashboard-block-data-config.md)를 읽고 data_config 구조, 컴포넌트 유형, filter 규칙 파악

# 1번째 컴포넌트
lark-cli base +dashboard-block-create \
  --base-token xxx \
  --dashboard-id blk_xxx \
  --name "총매출액" \
  --type statistics \
  --data-config '{"table_name":"주문 테이블","series":[{"field_name":"금액","rollup":"SUM"}]}'

# 2번째 컴포넌트(앞의 것이 끝난 뒤 실행)
lark-cli base +dashboard-block-create \
  --base-token xxx \
  --dashboard-id blk_xxx \
  --name "월별 추세" \
  --type line \
  --data-config '{"table_name":"주문 테이블","series":[{"field_name":"금액","rollup":"SUM"}],"group_by":[{"field_name":"월","mode":"integrated"}]}'

# 나머지 컴포넌트 계속 생성...

# 5단계: 컴포넌트 생성이 끝나면 arrange 명령으로 레이아웃 지능형 재배치(선택이지만 권장)
# 기본 레이아웃은 보기 좋지 않을 수 있으며, arrange가 컴포넌트 수와 유형에 따라 레이아웃을 자동 최적화
lark-cli base +dashboard-arrange \
  --base-token xxx \
  --dashboard-id blk_xxx
```

### 시나리오 2: 기존 대시보드에 새 컴포넌트 추가

```bash
# 1단계: 대시보드 목록을 조회해 현재 대시보드 찾기
lark-cli base +dashboard-list --base-token xxx
# 대상 dashboard_id 획득

# 2단계: 사용자 요청에 따라 컴포넌트 유형과 데이터 소스 계획
# 중복 생성을 피하거나 참고하기 위해 현재 대시보드의 기존 컴포넌트를 먼저 확인 권장
lark-cli base +dashboard-get --base-token xxx --dashboard-id blk_xxx

# 3단계: 데이터 소스 정보 가져오기
lark-cli base +table-list --base-token xxx
lark-cli base +field-list --base-token xxx --table-id tbl_xxx

# 4단계: 새 컴포넌트를 순서대로 생성(반드시 직렬 실행, 동시 실행 불가)
# 중요: 먼저 [lark-base-dashboard-block-create.md](lark-base-dashboard-block-create.md)를 읽고 명령 파라미터 파악
# 이어서 [dashboard-block-data-config.md](dashboard-block-data-config.md)를 읽고 data_config 구조 파악
lark-cli base +dashboard-block-create \
  --base-token xxx \
  --dashboard-id blk_xxx \
  --name "새 컴포넌트 이름" \
  --type column \
  --data-config '{...}'
```

### 시나리오 3: 기존 컴포넌트 편집

> [!IMPORTANT]
> `+dashboard-block-update`는 **컴포넌트의 `type`(차트 유형)을 수정할 수 없으며**, `name`과 `data_config`만 업데이트할 수 있다.
> 컴포넌트 유형을 바꾸려면 반드시 삭제한 뒤 다시 생성해야 한다.

```bash
# 1단계: 대시보드 목록을 조회해 현재 대시보드 찾기
lark-cli base +dashboard-list --base-token xxx

# 2단계: 컴포넌트 목록에서 대상 컴포넌트 찾기
lark-cli base +dashboard-block-list --base-token xxx --dashboard-id blk_xxx
# 대상 block_id 획득
# 안내: 기존 컴포넌트를 참고하거나, 비슷한 컴포넌트를 중복 생성하는지 확인

# 3단계: 컴포넌트의 현재 상세 조회
lark-cli base +dashboard-block-get --base-token xxx --dashboard-id blk_xxx --block-id chtxxxxxxxx

# 4단계: 사용자의 편집 요청에 따라 업데이트 준비
# 편집 요청에 데이터 소스 변경이 포함되면 먼저 데이터 소스 정보를 가져와야 함
lark-cli base +table-list --base-token xxx
lark-cli base +field-list --base-token xxx --table-id tbl_xxx

# 5단계: 업데이트 실행
# 중요: 먼저 [lark-base-dashboard-block-update.md](lark-base-dashboard-block-update.md)를 읽고 명령 파라미터 파악
# 이어서 [dashboard-block-data-config.md](dashboard-block-data-config.md)를 읽고 data_config 업데이트 규칙 파악
lark-cli base +dashboard-block-update \
  --base-token xxx \
  --dashboard-id blk_xxx \
  --block-id chtxxxxxxxx \
  --data-config '{...}'
```

### 시나리오 4: 대시보드 레이아웃 재배치

사용자가 기존 대시보드의 레이아웃 재배치나 보기 좋게 다듬기를 명확히 요구할 때 사용한다.

> [!CAUTION]
> - 배치 결과는 **서버의 지능형 추천**이며 사용자 기대와 완전히 일치하지 않을 수 있음
> - 구체적인 위치를 지정할 수 없음(예: “첫 줄에 A, 둘째 줄에 B”). 배치 논리는 **적응형**임
> - 사용자가 명확히 요구하지 않았는데 기존 대시보드에 자동 호출하는 것은 **권장하지 않음**

```bash
# 1단계: 대시보드 목록을 조회해 대상 대시보드 찾기
lark-cli base +dashboard-list --base-token xxx

# 2단계: 지능형 재배치 실행
lark-cli base +dashboard-arrange \
  --base-token xxx \
  --dashboard-id blk_xxx
```

### 시나리오 5: 대시보드나 컴포넌트의 현황 읽기

**조회 방식 선택:**
- 대시보드 전체 구조(테마, 모든 컴포넌트 이름과 유형 포함)를 보려면 → **방식 A**
- 어떤 컴포넌트가 있는지만 빠르게 보려면 → **방식 B**
- 특정 컴포넌트의 상세 data_config 설정을 보려면 → **방식 C**

```bash
# 1단계: 대시보드 목록을 조회해 현재 대시보드 찾기
lark-cli base +dashboard-list --base-token xxx

# 2단계: 사용자 요청에 따라 상세 확인

# 방식 A: 대시보드 전체 상황 조회(모든 컴포넌트 목록 포함)
lark-cli base +dashboard-get --base-token xxx --dashboard-id blk_xxx

# 방식 B: 모든 컴포넌트 나열
lark-cli base +dashboard-block-list --base-token xxx --dashboard-id blk_xxx

# 방식 C: 특정 컴포넌트의 상세 설정 조회
lark-cli base +dashboard-block-get --base-token xxx --dashboard-id blk_xxx --block-id chtxxxxxxxx

# 마지막: 가져온 현황 정보를 정리해 사용자에게 알리기
```

## 컴포넌트 유형 선택

컴포넌트 `type`이 표시 형태를 결정한다:

| 사용자가 보려는 것 | 선택할 type | 설명 |
|-------------|------------|------|
| 데이터 추세(시간 변화) | line | 꺾은선 차트 컴포넌트 |
| 카테고리 비교(어느 쪽이 높고 낮은지) | column | 세로 막대 차트 컴포넌트 |
| 비중 분포(각 부분의 비율) | pie | 원형 차트 컴포넌트 |
| 단일 핵심 지표 | statistics | 지표 카드 컴포넌트 |
| 서식 있는 설명/제목/주석 | text | 텍스트 컴포넌트(Markdown 지원) |

컴포넌트 유형 상세와 data_config 전체 규칙: [dashboard-block-data-config.md](dashboard-block-data-config.md)

## 자주 묻는 질문

**Q: 컴포넌트 생성 명령과 data_config는 어떻게 작성하나?**
A:
1. 먼저 [lark-base-dashboard-block-create.md](lark-base-dashboard-block-create.md)를 읽고 `--name`, `--type`, `--data-config` 등의 파라미터 파악
2. 그다음 [dashboard-block-data-config.md](dashboard-block-data-config.md)를 읽고 다음을 파악:
   - 모든 컴포넌트 유형의 복사용 템플릿
   - filter 필터 조건 형식
   - 필드 유형과 연산자 대응표

**Q: 컴포넌트 생성은 왜 실패했나?**
A: 흔한 원인:
- `table_name`에 테이블 이름 대신 table_id를 사용함(반드시 테이블 이름 사용, 예: “주문 테이블”)
- `series`와 `count_all`이 동시에 존재함(상호 배타이므로 택일)
- 필드 이름 철자 오류(`+field-list`로 가져온 실제 필드 이름만 사용하며 추측 금지)
- 컴포넌트 생성을 동시에 실행함(직렬로, 앞의 것이 끝난 뒤 다음 것 실행)

**Q: 컴포넌트를 한 번에 여러 개 만들 수 있나?**
A: 불가능하며 직렬로 실행해야 한다. 앞의 `+dashboard-block-create`가 끝난 뒤 다음 것을 실행한다.

**Q: 컴포넌트의 `type`은 생성 후에 바꿀 수 있나?**
A: 불가능하다. `+dashboard-block-update`는 `name`과 `data_config`만 수정할 수 있고 `type`은 수정할 수 없다.

**Q: 컴포넌트 업데이트 명령과 data_config는 어떻게 작성하나?**
A:
1. 먼저 [lark-base-dashboard-block-update.md](lark-base-dashboard-block-update.md)를 읽고 업데이트 파라미터 파악
2. 그다음 [dashboard-block-data-config.md](dashboard-block-data-config.md)를 읽고 data_config 구조 파악

**data_config 업데이트 전략(최상위 key merge)**:
- 수정할 최상위 필드(예: `series`, `filter`)만 전달
- 전달하지 않은 최상위 필드(예: `group_by`)는 원래 값이 자동 유지
- 단, 전달한 각 필드의 내부는 **전체 교체**(예: 새 `filter`를 전달하면 옛 `filter`를 완전히 덮어씀)

**Q: 기존 컴포넌트를 확인하면 무엇에 좋은가?**
A: “새 컴포넌트 추가”나 “컴포넌트 편집” 전에 기존 컴포넌트를 확인하면:
- 현재 대시보드에 어떤 시각화가 있는지 파악
- 비슷한 컴포넌트의 중복 생성 방지
- 기존 컴포넌트의 data_config 구조를 템플릿으로 참고

## 명령 상세 문서

| CLI 명령 | 설명 | 상세 문서 |
|----------|------|----------|
| `+dashboard-list` | 모든 대시보드 나열 | [lark-base-dashboard-list.md](lark-base-dashboard-list.md) |
| `+dashboard-get` | 대시보드 상세 조회(모든 컴포넌트 포함)| [lark-base-dashboard-get.md](lark-base-dashboard-get.md) |
| `+dashboard-create` | 대시보드 생성 | [lark-base-dashboard-create.md](lark-base-dashboard-create.md) |
| `+dashboard-update` | 대시보드 수정 | [lark-base-dashboard-update.md](lark-base-dashboard-update.md) |
| `+dashboard-delete` | 대시보드 삭제 | [lark-base-dashboard-delete.md](lark-base-dashboard-delete.md) |
| `+dashboard-arrange` | 레이아웃 지능형 재배치 | [lark-base-dashboard-arrange.md](lark-base-dashboard-arrange.md) |
| `+dashboard-block-list` | 컴포넌트 나열 | [lark-base-dashboard-block-list.md](lark-base-dashboard-block-list.md) |
| `+dashboard-block-get` | 단일 컴포넌트 상세 조회 | [lark-base-dashboard-block-get.md](lark-base-dashboard-block-get.md) |
| `+dashboard-block-create` | 컴포넌트 생성 | [lark-base-dashboard-block-create.md](lark-base-dashboard-block-create.md) |
| `+dashboard-block-update` | 컴포넌트 업데이트 | [lark-base-dashboard-block-update.md](lark-base-dashboard-block-update.md) |
| `+dashboard-block-delete` | 컴포넌트 삭제 | [lark-base-dashboard-block-delete.md](lark-base-dashboard-block-delete.md) |

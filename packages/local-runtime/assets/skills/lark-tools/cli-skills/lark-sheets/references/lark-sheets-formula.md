
# Lark 시트 수식 규칙

> Lark 스프레드시트 수식을 만들거나 변환할 때의 참고 규칙. Lark는 Excel 365처럼 기본으로 spill하지 않는다. 일반 수식은 영역을 기본적으로 "투영"(현재 행/열에 해당하는 단일 값만 취함)하므로, 항목별로 펼치려면 `ARRAYFORMULA`나 네이티브 배열 함수를 명시적으로 써야 한다.

## 쓰기 방식

수식은 반드시 객체 형식으로 써야 한다(SKILL.md 「셀 데이터 타입」 참고):

```bash
--values '[[{"type":"formula","text":"=SUM(A1:A10)"}]]'
```

## ARRAYFORMULA 판단 절차

1. 결과가 **스칼라**(단일 값) → 필요 없음
2. 결과가 **배열**이고 수식에 네이티브 배열 함수가 **있음** → 필요 없음(배열 의미가 자동 전파)
3. 결과가 **배열**이고 수식에 네이티브 배열 함수가 **없으며** 영역에 스칼라 계산을 함 → `ARRAYFORMULA` 추가

```text
# 네이티브 배열 함수가 있으면 감쌀 필요 없음
=FILTER(A2:A10,B2:B10="x")+1          ✓
=XLOOKUP(E2:E10,A2:A10,B2:B10)*100    ✓
=MAP(A2:A10,LAMBDA(x,x*2))-1          ✓

# 네이티브 배열 함수가 없으면 반드시 감싸야 함
=ARRAYFORMULA(A2:A100*B2:B100)         ✓
=ARRAYFORMULA(IF(A2:A100>0,B2:B100,""))✓
```

## 네이티브 배열 함수 목록(ARRAYFORMULA 불필요)

`ARRAYFORMULA` `ARRAY_CONSTRAIN` `BYCOL` `BYROW` `CELL` `CHOOSECOLS` `CHOOSEROWS` `DROP` `EXPAND` `FILTER` `FLATTEN` `FREQUENCY` `GROWTH` `HSTACK` `IMPORTDATA` `IMPORTFEED` `IMPORTHTML` `IMPORTRANGE` `IMPORTXML` `LINEST` `LOGEST` `LOOKUP` `MAKEARRAY` `MAP` `MINVERSE` `MMULT` `MUNIT` `QUERY` `RANDARRAY` `REDUCE` `REGEXEXTRACT` `SCAN` `SEQUENCE` `SORT` `SORTBY` `SORTN` `SPLIT` `SUMPRODUCT` `SWITCH` `TAKE` `TEXTSPLIT` `TOCOL` `TOROW` `TRANSPOSE` `TREND` `UNIQUE` `VSTACK` `WRAPCOLS` `WRAPROWS` `XLOOKUP`

## 위험도가 높은 함수: INDEX / OFFSET / ROW / COLUMN / MATCH

행 번호/열 번호/오프셋 자체가 배열이면 명시적으로 감싸야 한다:

```text
=ARRAYFORMULA(INDEX(...))
=ARRAYFORMULA(ROW(...))
```

예외: 결과를 집계 함수가 바로 소비하면 필요 없음: `=SUM(INDEX(A1:B2,0,1))` ✓

## 암시적 항목별 계산 → MAP/LAMBDA

Excel에서는 `SUBTOTAL`, `INDIRECT`, `OFFSET` 등이 `SUMPRODUCT` 안에서 암시적으로 행별 계산되지만 Lark는 그렇지 않다. MAP으로 명시적으로 순회한다:

```text
# Excel
=SUMPRODUCT(SUBTOTAL(103,INDIRECT("E"&ROW($E$16:$E$387))))

# Lark
=SUMPRODUCT(MAP(ARRAYFORMULA(ROW($E$16:$E$387)),LAMBDA(r,SUBTOTAL(103,INDIRECT("E"&r)))))
```

같은 유형의 상황: `SUMIF/COUNTIF/SUMIFS`의 범위 인자가 `INDIRECT/OFFSET`에서 올 때도 MAP이 필요하다.

## 다차원 결과 차원 축소

Lark 수식 결과는 2차원만 가능하며 "영역의 목록"은 반환할 수 없다. 여러 영역을 합칠 때:

| 필요 | 작성법 |
|------|------|
| 위아래로 쌓기 | `=VSTACK(a, b, c)` |
| 좌우로 이어 붙이기 | `=HSTACK(a, b, c)` |
| 한 열로 만들기 | `=TOCOL(...)` |
| 한 행으로 만들기 | `=TOROW(...)` |
| 스칼라로 축약 | `=REDUCE(init, arr, LAMBDA(acc, x, ...))` |

## 날짜 차이

| 필요 | 올바른 작성법 | 잘못된 작성법 |
|------|---------|---------|
| 일수 차이 | `=DAYS(B2,A2)` 또는 `=DATEDIF(A2,B2,"D")` 또는 `=B2-A2` | `=DAY(B2-A2)` |
| 개월 차이 | `=DATEDIF(A2,B2,"M")` | `=MONTH(B2-A2)` |
| 연수 차이 | `=DATEDIF(A2,B2,"Y")` | `=YEAR(B2-A2)` |
| 근무일 차이 | `=NETWORKDAYS(A2,B2)` | — |

## Lark가 지원하지 않는 Excel 문법

| Excel 문법 | Lark 대체 방법 |
|-----------|---------|
| `=@A1:A10`(암시적 교차) | `=A1:A10`(Lark는 기본이 투영이므로 `@` 제거) |
| `=A1#`(spill range) | 명확한 범위로 바꾸거나 `TAKE`/`DROP`/`ARRAY_CONSTRAIN` 사용 |
| `=SUM(Table1[Amount])`(구조적 참조) | `=SUM(A2:A100)`(A1 영역으로 변경) |
| `{=A1:A10*B1:B10}`(CSE 중괄호) | `=ARRAYFORMULA(A1:A10*B1:B10)` |
| `STOCKHISTORY` / `WEBSERVICE` / `CUBE*` | Lark에 대응 함수 없음 |

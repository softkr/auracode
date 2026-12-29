
# Lark sheet formula rules

> Reference rules for creating or converting Lark spreadsheet formulas. Lark does not spill by default the way Excel 365 does. An ordinary formula "projects" a range by default (takes only the single value for the current row/column), so to expand item by item you must explicitly use `ARRAYFORMULA` or a native array function.

## How to write

Formulas must be written in the object format (see "Cell data types" in SKILL.md):

```bash
--values '[[{"type":"formula","text":"=SUM(A1:A10)"}]]'
```

## ARRAYFORMULA decision procedure

1. The result is a **scalar** (single value) → not needed
2. The result is an **array** and the formula **has** a native array function → not needed (array semantics propagate automatically)
3. The result is an **array**, the formula has **no** native array function, and it does scalar computation over a range → add `ARRAYFORMULA`

```text
# Has a native array function, no wrapping needed
=FILTER(A2:A10,B2:B10="x")+1          ✓
=XLOOKUP(E2:E10,A2:A10,B2:B10)*100    ✓
=MAP(A2:A10,LAMBDA(x,x*2))-1          ✓

# No native array function, must be wrapped
=ARRAYFORMULA(A2:A100*B2:B100)         ✓
=ARRAYFORMULA(IF(A2:A100>0,B2:B100,""))✓
```

## List of native array functions (no ARRAYFORMULA needed)

`ARRAYFORMULA` `ARRAY_CONSTRAIN` `BYCOL` `BYROW` `CELL` `CHOOSECOLS` `CHOOSEROWS` `DROP` `EXPAND` `FILTER` `FLATTEN` `FREQUENCY` `GROWTH` `HSTACK` `IMPORTDATA` `IMPORTFEED` `IMPORTHTML` `IMPORTRANGE` `IMPORTXML` `LINEST` `LOGEST` `LOOKUP` `MAKEARRAY` `MAP` `MINVERSE` `MMULT` `MUNIT` `QUERY` `RANDARRAY` `REDUCE` `REGEXEXTRACT` `SCAN` `SEQUENCE` `SORT` `SORTBY` `SORTN` `SPLIT` `SUMPRODUCT` `SWITCH` `TAKE` `TEXTSPLIT` `TOCOL` `TOROW` `TRANSPOSE` `TREND` `UNIQUE` `VSTACK` `WRAPCOLS` `WRAPROWS` `XLOOKUP`

## High-risk functions: INDEX / OFFSET / ROW / COLUMN / MATCH

When the row number/column number/offset is itself an array, you must wrap explicitly:

```text
=ARRAYFORMULA(INDEX(...))
=ARRAYFORMULA(ROW(...))
```

Exception: not needed when the result is consumed directly by an aggregate function: `=SUM(INDEX(A1:B2,0,1))` ✓

## Implicit per-item evaluation → MAP/LAMBDA

In Excel, `SUBTOTAL`, `INDIRECT`, `OFFSET`, etc. are implicitly evaluated row by row inside `SUMPRODUCT`, but Lark does not do this. Iterate explicitly with MAP:

```text
# Excel
=SUMPRODUCT(SUBTOTAL(103,INDIRECT("E"&ROW($E$16:$E$387))))

# Lark
=SUMPRODUCT(MAP(ARRAYFORMULA(ROW($E$16:$E$387)),LAMBDA(r,SUBTOTAL(103,INDIRECT("E"&r)))))
```

Similar situation: MAP is also needed when the range argument of `SUMIF/COUNTIF/SUMIFS` comes from `INDIRECT/OFFSET`.

## Reducing multi-dimensional results

Lark formula results can only be two-dimensional and cannot return a "list of ranges". When combining multiple ranges:

| Need | How to write |
|------|------|
| Stack vertically | `=VSTACK(a, b, c)` |
| Join side by side | `=HSTACK(a, b, c)` |
| Flatten into one column | `=TOCOL(...)` |
| Flatten into one row | `=TOROW(...)` |
| Reduce to a scalar | `=REDUCE(init, arr, LAMBDA(acc, x, ...))` |

## Date differences

| Need | Correct | Wrong |
|------|---------|---------|
| Difference in days | `=DAYS(B2,A2)` or `=DATEDIF(A2,B2,"D")` or `=B2-A2` | `=DAY(B2-A2)` |
| Difference in months | `=DATEDIF(A2,B2,"M")` | `=MONTH(B2-A2)` |
| Difference in years | `=DATEDIF(A2,B2,"Y")` | `=YEAR(B2-A2)` |
| Difference in working days | `=NETWORKDAYS(A2,B2)` | — |

## Excel syntax that Lark does not support

| Excel syntax | Lark alternative |
|-----------|---------|
| `=@A1:A10` (implicit intersection) | `=A1:A10` (Lark projects by default, so remove `@`) |
| `=A1#` (spill range) | Change to an explicit range, or use `TAKE`/`DROP`/`ARRAY_CONSTRAIN` |
| `=SUM(Table1[Amount])` (structured reference) | `=SUM(A2:A100)` (change to an A1 range) |
| `{=A1:A10*B1:B10}` (CSE braces) | `=ARRAYFORMULA(A1:A10*B1:B10)` |
| `STOCKHISTORY` / `WEBSERVICE` / `CUBE*` | No equivalent function in Lark |

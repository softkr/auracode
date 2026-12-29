# Chinese University Thesis Template Guide

## Why This Guide Exists

Chinese university thesis templates (.docx) have structural patterns that differ significantly
from Western templates. Agents that assume Western conventions (Heading1/Heading2/Normal) will
fail repeatedly. This guide documents the ACTUAL patterns found in Chinese templates.

## Common StyleId Patterns

### Pattern A: Numeric IDs (most common in Chinese Word templates)

| Style Purpose | styleId | w:name | w:basedOn |
|--------------|---------|--------|-----------|
| Normal body | `a` | "Normal" | — |
| Default paragraph font | `a0` | "Default Paragraph Font" | — |
| Heading 1 (chapter title) | `1` | "heading 1" | `a` |
| Heading 2 (section title) | `2` | "heading 2" | `a` |
| Heading 3 (subsection title) | `3` | "heading 3" | `a` |
| TOC 1 | `11` | "toc 1" | `a` |
| TOC 2 | `21` | "toc 2" | `a` |
| TOC 3 | `31` | "toc 3" | `a` |
| Header | `a3` | "header" | `a` |
| Footer | `a4` | "footer" | `a` |
| Table of Contents heading | `10` | "TOC Heading" | `1` |

### Pattern B: English IDs (less common, usually from international templates)
Standard Heading1/Heading2/Heading3/Normal — these follow the Western pattern.

### Pattern C: Mixed (some Chinese, some English)
Some templates define custom styles with Chinese names:
| Style Purpose | styleId | w:name |
|--------------|---------|--------|
| Thesis title | `lunwenbiaoti` | "论文标题" |
| Chapter title | `zhangbiaoti` | "章标题" |
| Body text | `zhengwen` | "正文" |

### How to Identify Which Pattern

```bash
# Extract all styleIds from the template
$CLI analyze --input template.docx --styles-only

# Or manually:
# unzip template.docx word/styles.xml
# Search for w:styleId= in the extracted file
```

Look at the first few styleIds. If you see `1`, `2`, `3`, `a`, `a0` → Pattern A.
If you see `Heading1`, `Normal` → Pattern B.

## Standard Thesis Structure

Chinese university theses follow a highly standardized structure:

```
┌─────────────────────────────────────┐
│ Cover Page                           │  ← Usually 1-2 pages
│   - University name, emblem          │
│   - Thesis title                     │
│   - Author, advisor, department, date│
├─────────────────────────────────────┤
│ Academic Integrity / Originality     │  ← 1 page
│   (Academic Integrity Declaration)   │
├─────────────────────────────────────┤
│ Chinese Abstract                     │  ← 1-2 pages
│   - "摘 要" heading                  │
│   - Abstract body                    │
│   - "关键词：" line                  │
├─────────────────────────────────────┤
│ English Abstract                     │  ← 1-2 pages
│   - "ABSTRACT" heading              │
│   - Abstract body                    │
│   - "Keywords:" line                 │
├─────────────────────────────────────┤
│ Table of Contents                    │  ← 1-3 pages
│   - Often inside SDT block           │
│   - Static example entries           │
│   - TOC field code                   │
├─────────────────────────────────────┤
│ Body                                 │  ← Main content
│   Chapter 1 Introduction             │
│   1.1 Research background            │
│   1.2 Research aims and significance │
│   Chapter 2 Literature review        │
│   ...                                │
│   Chapter N Conclusion and outlook   │
├─────────────────────────────────────┤
│ References                           │  ← Styled differently
├─────────────────────────────────────┤
│ Acknowledgments                      │  ← Optional
├─────────────────────────────────────┤
│ Appendices                           │  ← Optional
└─────────────────────────────────────┘
```

## Identifying Zone Boundaries in Templates

Templates contain EXAMPLE content that must be replaced. Here's how to find the zones:

### Zone A (Front matter) — KEEP from template
- Starts at: paragraph 0
- Ends at: the paragraph BEFORE the first chapter heading
- Contains: cover, declaration, abstracts, TOC
- How to detect end: search for first paragraph with style `1` (or Heading1) containing "第1章" or "绪论"

### Zone B (Body content) — REPLACE with user content
- Starts at: first chapter heading ("第1章...")
- Ends at: "参考文献" heading (inclusive) or last body paragraph before acknowledgments
- How to detect:
  ```python
  for i, el in enumerate(body_elements):
      text = get_text(el)
      style = get_style(el)
      if style in ('1', 'Heading1') and ('第1章' in text or '绪论' in text):
          zone_b_start = i
      if '参考文献' in text:
          zone_b_end = i
  ```

### Zone C (Back matter) — KEEP from template (or remove)
- Starts after: 参考文献
- Contains: Acknowledgments, Appendices, final sectPr

## Font Expectations in Chinese Thesis Templates

| Element | Font | Size (Chinese size name) | Size (pt) | w:sz |
|---------|------|------------|-----------|------|
| Thesis title | STZhongsong or SimHei | No. 2 or Small No. 2 | 22pt or 18pt | 44 or 36 |
| Chapter title (H1) | SimHei | No. 3 | 16pt | 32 |
| Section title (H2) | SimHei | No. 4 | 14pt | 28 |
| Subsection title (H3) | SimHei | Small No. 4 | 12pt | 24 |
| Body text | SimSun | Small No. 4 | 12pt | 24 |
| Header | SimSun | No. 5 | 10.5pt | 21 |
| Footer/page number | SimSun | No. 5 | 10.5pt | 21 |
| Table content | SimSun | No. 5 | 10.5pt | 21 |
| Reference entries | SimSun | No. 5 | 10.5pt | 21 |

## RunFonts for CJK Body Text

```xml
<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"
          w:eastAsia="宋体" w:cs="Times New Roman"/>
```

For headings:
```xml
<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"
          w:eastAsia="黑体" w:cs="Times New Roman"/>
```

IMPORTANT: When cleaning direct formatting, ALWAYS preserve w:eastAsia.
Removing it causes Chinese text to fall back to the wrong font.

## Common Mistakes with Chinese Templates

1. **Searching for `Heading1`** — Chinese templates use `1`, not `Heading1`
2. **Clearing all rFonts** — Must keep eastAsia font declarations
3. **Assuming "第1章" is the first paragraph** — It's typically paragraph 100+ after cover/abstract/TOC
4. **Ignoring SDT blocks in TOC** — The TOC is wrapped in an SDT, not just field codes
5. **Wrong line spacing** — Chinese theses typically use fixed 20pt (line="400") or 22pt (line="440"), not the 28pt used in government documents
6. **Missing section breaks** — Each zone (abstract, TOC, body) usually has its own sectPr for different headers/footers

## Style Mapping Quick Reference

When source document uses Western IDs and template uses Chinese numeric IDs:

```json
{
  "Heading1": "1",
  "Heading2": "2",
  "Heading3": "3",
  "Heading4": "3",
  "Normal": "a",
  "BodyText": "a",
  "ListParagraph": "a",
  "Caption": "a",
  "TOC1": "11",
  "TOC2": "21",
  "TOC3": "31"
}
```

When source uses Chinese numeric IDs and template uses Western IDs — reverse the mapping.

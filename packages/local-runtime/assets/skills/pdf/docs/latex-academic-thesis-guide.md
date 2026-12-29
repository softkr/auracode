# Guide: LaTeX Academic Thesis → PDF

Use this route when the user asks to generate, compile, or typeset an academic
thesis / dissertation / graduation thesis / bachelor thesis / master thesis / doctoral thesis using LaTeX,
especially with a university-provided template or Chinese national standard
format (GB/T 7714 bibliography, GB/T 7714 title rules, etc.).

This route does **not** write the thesis content for you — it provides the
toolchain, template scaffold, compilation workflow, and verification gates so
that a pre-authored `.tex` file (or a user's content) produces a correctly
formatted PDF.

---

## Trigger signatures

Match any of these; read the guide before doing anything:

- "Generate/typeset an academic paper with LaTeX"
- "Graduation thesis LaTeX template"
- "Merge the bachelor thesis PDF cover"
- "Compile LaTeX to generate a PDF"
- "GB/T 7714 reference numbering"
- "Different headers and footers on odd and even pages"
- "Table of contents with level 1-3 headings"
- "Three-line table format"
- "School thesis format A4"
- "Merge a cover PDF with qpdf"

---

## What this route does

1. **Scaffold** a Korean academic thesis `main.tex` covering all required
   structural components (cover, abstract, TOC, body, bibliography, appendix).
2. **Compile** with `tectonic` (preferred, auto-fetches packages) or `xelatex
   + bibtex` (fallback).
3. **Verify** page size, page numbering breaks, header/footer, undefined
   references/citations.
4. **Merge** a separate cover PDF with the body PDF via `qpdf` when the cover
   is provided as an external file.

---

## What this route does NOT do

- Do **not** write the thesis body content from scratch. Extract structure and
  formatting rules from the user's content; do not invent or alter text.
- Do **not** route DOCX/Word tasks here — use `docx`.
- Do **not** use HTML→PDF for an academic thesis that requires LaTeX typesetting.
- Do **not** ignore `undefined reference`, `undefined citation`, or `fatal`
  warnings in `main.log` — they indicate broken cross-references or bibliography.
- Do **not** re-number references on every re-citation — use the bibliography
  style's built-in compression (`sort&compress` with `natbib`).

---

## Input collection checklist

Before writing any LaTeX or running any compile, collect:

| Item | How to get it | Why it matters |
|---|---|---|
| University / degree level | Ask user | Determines title formatting, page geometry |
| Page geometry | A4; top/bottom/left/right mm values | Passed to `geometry` package |
| Font requirements | e.g. "Small No. 4 SimSun 20pt", "Times New Roman" | Sets `\zihao{}`, `\setCJKmainfont` |
| Heading hierarchy | e.g. level 1 Small No. 3 bold, level 2 No. 4, level 3 Small No. 4 | Sets `\ctexset{section/...}` |
| Bibliography style | GB/T 7714-2015 numeric; author-date | Sets `\bibliographystyle{gbt7714-numerical}` |
| Page numbering breaks | Roman (abstract/table of contents) → Arabic (body) | Sets `\pagenumbering{roman/arabic}` |
| Figure/table caption style | e.g. No. 5 SimSun, labelsep=space | Sets `\captionsetup` |
| Cover page | External PDF or LaTeX built-in? | Determines qpdf merge step |
| Whether `thebibliography` or BibTeX | Ask user or check source | Changes compile chain |
| External figure/table dirs | `graphicspath{{../charts/}{../photos/}}` | Resolves `\includegraphics` |
| Clickable TOC/index | All major sections, appendix, references | `hyperref` + `\tableofcontents` and live destinations |

---

## Implementation flow

### Step 1 — Write the compact template

Use the scaffold in `templates/latex-academic-thesis/source.tex` as the starting
point. Fill in the structural placeholders (title, author, supervisor, date,
school name). Keep all formatting commands — only replace content.

Key formatting blocks in the scaffold:

```latex
% Page geometry (Nanjing University of Science and Technology bachelor thesis spec)
\usepackage[a4paper, top=30mm, bottom=24mm, left=25mm, right=25mm,
  headheight=15pt, headsep=10mm, footskip=20mm]{geometry}

% Korean font: AppleMyungjo + Times New Roman
\usepackage{fontspec}
\setmainfont{Times New Roman}
\setCJKmainfont[AutoFakeBold=1.5]{AppleMyungjo}
\setCJKfamilyfont{song}[AutoFakeBold=1.5]{AppleMyungjo}
\renewcommand{\songti}{\CJKfamily{song}} % the ctex default has no hangul
\xeCJKsetup{CJKspace=true,CJKecglue={}} % Korean spacing: only the spaces typed in the source

% Title formatting (Nanjing University of Science and Technology spec)
\ctexset{
  section = { format = \raggedright\songti\bfseries\zihao{-3},
               beforeskip = 18pt, afterskip = 18pt, break = \clearpage },
  subsection = { format = \raggedright\songti\bfseries\zihao{4},
                 beforeskip = 12pt, afterskip = 12pt },
  subsubsection = { format = \raggedright\songti\bfseries\zihao{-4},
                    beforeskip = 6pt, afterskip = 6pt },
}

% Fancy header/footer (different odd/even pages)
\usepackage{fancyhdr}
\pagestyle{fancy}
\fancyhf{}
\fancyhead[CO]{...}\fancyhead[CE]{...}
\fancyfoot[LE,RO]{\thepage}
```

Clickable navigation is mandatory: keep `hyperref` enabled, keep
`\tableofcontents`, and use `\phantomsection` before every manual
`\addcontentsline` entry such as abstract, appendix, or references. Do not
replace the generated TOC with plain text page numbers.

### Step 2 — Compile

**Preferred — tectonic (no manual package install):**
```bash
cd /path/to/thesis-dir
tectonic main.tex --outdir . 2>&1
```

**Fallback — xelatex + bibtex:**
```bash
cd /path/to/thesis-dir
xelatex main.tex && bibtex main && xelatex main.tex && xelatex main.tex
```

> Always run xelatex **twice after bibtex** to resolve cross-references and
> thebibliography page numbers. Three total runs is the safe minimum.

### Step 3 — Verify

```bash
# 1. Page size must be A4
pdfinfo main.pdf | grep "Page size"
# Expected: A4 = 595 x 842 pts (or 210 x 297 mm)

# 2. For xelatex: check log for fatal / undefined errors
grep -i "fatal\|undefined" main.log
# Must be empty (warnings are OK; tectonic does not emit main.log)

# 3. For xelatex: check for undefined references
grep "undefined reference" main.log
# Must be empty

# 4. For xelatex: check for undefined citations
grep "undefined" main.log | grep citation
# Must be empty

# 5. Page count spot-check
pdfinfo main.pdf | grep Pages
# Confirm reasonable page count

# 6. Text extraction spot-check
pdftotext main.pdf - | head -50
# Verify Korean characters render (not CID-glyphs)

# 7. Navigation spot-check
# Open main.pdf and click several TOC entries; they must jump to the intended
# section pages. If the PDF was merged with an external cover, repeat this check
# on the final merged PDF because page offsets may change.
```

### Step 4 — Merge cover PDF (if external)

```bash
# Cover PDF (1 page) first, body PDF (1-z) after
# Correct order: cover → body
qpdf --empty --pages cover.pdf 1-z body.pdf 1-z -- final.pdf

# Verify the merge result
pdfinfo final.pdf | grep Pages
pdftotext final.pdf - | head -20
# Also open final.pdf and spot-click TOC entries; ensure cover merge did not
# break internal TOC destinations or page offsets.
```

---

## Recommended toolchain

| Tool | Purpose | Install |
|---|---|---|
| `tectonic` | LaTeX compiler, auto-fetches packages | `brew install tectonic` |
| `xelatex` + `bibtex` | Fallback compile chain | `brew install basictex` |
| `qpdf` | PDF merge / split | `brew install qpdf` |
| `pdfinfo` | Verify page size and page count | `brew install poppler` |
| `pdftotext` | Extract text to verify rendering | `brew install poppler` |
| `grep` | Check `main.log` for undefined/fatal | system |

---

## Common pitfalls

1. **Missing `\clearpage` before `\section`** — without `break = \clearpage`,
   long sections can cause page geometry violations.
2. **Roman → Arabic page numbering gap** — `\newpage\clearpage\pagestyle{plain}`
   before `\pagenumbering{arabic}` prevents orphaned headers.
3. **Caption font size ignored** — `\captionsetup{font=...}` must come **after**
   `\usepackage{fontspec}` to avoid interference.
4. **`AutoFakeBold` too heavy or too light** — values between 1.5–3.0 are
   typical; 1.5 is a good default for AppleMyungjo.
5. **`sort&compress` not working** — must use `natbib` with `numbers` option,
   not the default `authoryear`.
6. **qpdf merge creates blank pages** — ensure cover PDF page count is
   accounted for; use `qpdf --empty --pages` syntax precisely.
7. **Latin Modern / CM fonts for CJK** — always set `\setCJKmainfont`; never
   rely on the LaTeX default font for Korean characters.
8. **Multiple `hyperref` warnings** — load `hyperref` last (or nearly last) to
    avoid option conflicts with `caption`, `subcaption`, `booktabs`.
9. **Overfull `\hbox`** — add `\emergencystretch=0.5em` in the preamble.
10. **`\ref` vs `\pageref`** — use `\ref` for section/figure numbers; do not
     mix them in a single document without checking context.
11. **Plain-text TOC** — never hand-type a static table of contents; use
    `\tableofcontents` with `hyperref` so entries remain clickable. For manual
    front-matter entries, add `\phantomsection` immediately before
    `\addcontentsline` or links jump to the previous page.

---

## Reference

| File | Purpose |
|---|---|
| [`templates/latex-academic-thesis/source.tex`](templates/latex-academic-thesis/source.tex) | Compact scaffold — all structural components, minimal content |
| [`templates/latex-academic-thesis/README.md`](templates/latex-academic-thesis/README.md) | Template usage — fill-in-the-blanks recipe |
| [`docs/annual-report-financial-digest-latex-case.md`](docs/annual-report-financial-digest-latex-case.md) | Case: long annual-report PDF → compact LaTeX digest (LaTeX compile, tectonic, chart generation) |

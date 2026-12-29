# LaTeX template for Korean technical publications

A LaTeX template for publishing Korean technical books: computer science textbooks, algorithm books, system design
books and practical engineering books. It uses a `176mm × 250mm` page, close to B5 / 16mo, which is nearer to the
usual size of a Korean technical book than A4.

## Compile

```bash
latexmk -xelatex -interaction=nonstopmode main.tex
```

Or by hand:

```bash
xelatex main.tex
bibtex main
makeindex main
xelatex main.tex
xelatex main.tex
```

## File structure

```text
technical-book-latex-template/
├── main.tex
├── references.bib
├── frontmatter/
│   ├── copyright.tex
│   └── preface.tex
├── chapters/
│   ├── chapter01.tex
│   ├── chapter02.tex
│   └── chapter03.tex
├── backmatter/
│   └── appendix.tex
└── figures/
```

## Main features

- B5 / 16mo page size for Korean technical books: `176mm × 250mm`.
- Two-sided layout; chapters start on a right-hand page by default.
- Korean environment names: 정의 (definition), 정리 (theorem), 예 (example), 핵심 안내 (key note), 흔한 오해 (common
  misconception), 연습문제 (exercises), 이 장의 더 읽을거리 (further reading for this chapter).
- Supports algorithm pseudocode, code listings, tables, references and an index.
- Clickable table of contents and references through `hyperref`.

## Before formal publication

Before handing the book to a publisher, check the page size, type area, margins, font licenses, ISBN, copyright page,
CIP information, figure resolution, and the bleed and trim specification.

## Current style

The template was updated to the same technical-publishing style as the finished `harness-book`, with generic placeholder
content kept.

- O'Reilly / technical animal cover style, with a TikZ line drawing of an animal as the default placeholder. The earlier
  cover is kept as `\maketechbooktitleClassic` and is not compiled by default.
- Numbers and page numbers in the table of contents are highlighted in red; the entries themselves stay black.
- The body has drop caps, quote boxes, note boxes, diagram boxes, low-saturation code highlighting and inline code paths
  that wrap automatically.
- The header shows only the current section title; the footer shows the book title, the publisher mark and the page number.

For formal publication, replace the book metadata in `main.tex`, the preface, the chapter files and the cover illustration.

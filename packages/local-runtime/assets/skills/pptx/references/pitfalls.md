# QA Process & Common Pitfalls

## QA Process

A new deck nearly always has defects on the first pass: clipped text, a missing item, a leftover sample
line. Start QA expecting to find some. If a first check comes back clean, check again more closely before
you accept it.

### Delegate QA to a Subagent

**The QA process should be executed by a separate subagent** (not the same agent that created the slides). The creating agent is biased toward confirming its own work. A fresh subagent with no prior context will catch issues that the creator overlooks.

Spawn a subagent with:
- The compiled PPTX path
- The original source material (if any) for content verification
- The template PPTX path (if imitating a template) for visual conformance checking
- The instructions below as the QA checklist

The subagent should return a structured pass/fail report. If any check fails, the creating agent fixes the issues and re-runs QA (via the same or a new subagent).

### Content QA

Dump the text and compare it with the outline, slide by slide. Look for missing items, wrong order and
spelling mistakes:

```bash
uv run --with 'markitdown[pptx]' python -m markitdown <deck>.pptx > deck.md
```

Then search the dump for sample text that should have been replaced:

```bash
grep -niE 'lorem ipsum|click to (add|edit)|sample text|your (title|text) here|x{4,}|TBD' deck.md
```

Any match has to be fixed before delivery.

### Source Content Verification

**When the deck is derived from external source material** (paper, article, report, brief), verify content fidelity:

1. **Extract key claims**: List all important numbers, conclusions, and facts from the source material.
2. **Search the deck**: For each key claim, confirm it appears in the compiled PPTX text (via markitdown).
3. **Check placement**: Verify each claim is on the slide whose section topic matches (e.g., a key result number should be on the Results slide, not the Conclusion slide).
4. **Flag gaps**: Any missing or misplaced claim is a QA failure that must be fixed.

### Visual Conformance (Template Imitation)

**When imitating a template's visual style**, verify:

1. **Dark/light mode match**: Take a screenshot of the generated deck. Does its background color match the template's mode?
2. **Color palette**: Are the accent colors, text colors, and background colors consistent with the template's theme?
3. **Font families**: Are the generated deck's fonts the same as the template's (not the skill's default Arial)?
4. **Overall gestalt**: Compare template screenshots side-by-side with generated deck screenshots. The visual impression should be recognizably similar.

### Repeat Until Clean

Write down every defect, fix them all, then check the changed slides again: a longer title can push the
body text off the slide. Stop only after a complete pass finds nothing new. At least one round of fixing
and rechecking is expected before you report the deck as done.

### Per-Slide QA (for from-scratch creation)

```bash
python -m markitdown slide-XX-preview.pptx
```

Check for missing content, placeholder text, missing page number badge.

---

## Common Mistakes to Avoid

Design:

- **One layout for every slide.** Switch between columns, cards, callouts and full-width visuals.
- **Slides with only a title and bullets.** Give each slide something to look at: a chart, picture, icon or shape.
- **Titles barely larger than the body.** Use 36pt or more for titles against 14-16pt body text.
- **Centered paragraphs or lists.** Keep them left-aligned; centering suits titles only.
- **Blue by habit.** Take the palette from the subject.
- **Uneven gaps.** Pick 0.3" or 0.5" and use it throughout.
- **One polished slide among plain ones.** Apply the style to the whole deck or keep the whole deck simple.
- **Pale text or icons on a pale background.** Both need clear contrast.
- **A thin line under the title.** It looks generated. Separate the title with space or a background color.
- **Text that does not line up with the shape beside it.** Set `margin: 0` on the text box, or shift the shape.

Code (details below and in `pptxgenjs.md`):

- `#` or alpha digits in a color
- `async` / `await` in `createSlide()`
- One options object shared by several PptxGenJS calls

---

## Critical Pitfalls — PptxGenJS

### NEVER use async/await in createSlide()

```javascript
// WRONG - compile.js won't await
async function createSlide(pres, theme) { ... }

// CORRECT
function createSlide(pres, theme) { ... }
```

### NEVER use "#" with hex colors

```javascript
color: "FF0000"      // CORRECT
color: "#FF0000"     // CORRUPTS FILE
```

### NEVER encode opacity in hex strings

```javascript
shadow: { color: "00000020" }              // CORRUPTS FILE
shadow: { color: "000000", opacity: 0.12 } // CORRECT
```

### Prevent text wrapping in titles

```javascript
// Use fit:'shrink' for long titles
slide.addText("Long Title Here", {
  x: 0.5, y: 2, w: 9, h: 1,
  fontSize: 48, fit: "shrink"
});
```

### NEVER reuse option objects across calls

PptxGenJS converts units inside the object it receives, so a second call converts them again. Return a
new object from a function instead; `pptxgenjs.md` has an example.

### NEVER use non-ASCII characters in JS slide files

Chinese quotes (`\u201c` `\u201d` `\u2018` `\u2019`), full-width punctuation, and other non-ASCII
characters in JS source files cause `node` to throw syntax errors at compile time. This is the
**#1 cause of compile failures** — it triggers cascading fix attempts that waste 10+ tool calls.

Common sources of non-ASCII contamination:

- **Chinese smart quotes** `\u201c\u201d` instead of `"` — the most frequent offender
- **Full-width colons** `\uff1a` instead of `:`
- **Full-width parentheses** `\uff08\uff09` instead of `()`
- **Em-dashes** `\u2014` instead of `--`
- **Non-breaking spaces** `\u00a0` instead of regular space

Rules:

1. **All JS string literals must use only ASCII characters.** For CJK text content, write it
   directly with standard ASCII quotes wrapping the string — `"Chinese text here"` is correct.
2. **Never copy-paste text from user documents, PDFs, or web pages directly into JS string
   literals** without first checking for smart quotes and full-width punctuation.
3. **Use the pre-compile lint** (see below) before every `node compile.js` invocation.

```javascript
// WRONG — Chinese smart quotes break compilation
slide.addText("\u201c\u667a\u80fd\u52a9\u624b\u201d\u7684\u6838\u5fc3\u4ef7\u503c", { ... });

// CORRECT — ASCII quotes only in JS source
slide.addText('"\u667a\u80fd\u52a9\u624b"\u7684\u6838\u5fc3\u4ef7\u503c', { ... });
```

---

## Pre-Compile Lint

**Run this before every `node compile.js`.**  It catches non-ASCII quote issues before they
cascade into 10+ fix attempts.

```bash
# One-liner: scan all slide JS files for non-ASCII quotes and full-width punctuation
node -e "
const fs = require('fs');
const files = fs.readdirSync('./slides').filter(f => f.endsWith('.js'));
let ok = true;
const BAD = /[\u201c\u201d\u2018\u2019\u3001\u3002\uff0c\uff1b\uff1a\uff01\uff1f\uff08\uff09\u2014\u2013\u2026\u00a0]/g;
for (const f of files) {
  const src = fs.readFileSync('./slides/' + f, 'utf8');
  const lines = src.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(BAD);
    if (m) {
      console.error('NON-ASCII in slides/' + f + ':' + (i+1) + ' -> ' + JSON.stringify(m));
      ok = false;
    }
  }
}
if (!ok) { console.error('FIX non-ASCII characters before compiling!'); process.exit(1); }
else { console.log('Pre-compile lint passed.'); }
"
```

If the lint fails, replace all flagged characters with their ASCII equivalents before proceeding.
**Do not attempt to compile until the lint passes.**

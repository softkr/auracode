# Description Rubric — 4 elements of writing a good description

> `description` is the only basis on which the LLM decides whether to open a skill. Written badly → it is not used when it should be (missed trigger), or used when it should not be (false trigger). This document lays out the 4 elements and good/bad examples built from existing Aura skills.

## 4 elements

Every description must let another LLM answer all of the following 4 questions at once.

1. **What**: what this skill can do (one sentence, capability boundary)
2. **When**: what the user says when it should trigger (including concrete phrases/keywords)
3. **Near misses**: which adjacent requests **must not** trigger it
4. **Moderately pushy**: widen recall while keeping boundaries clear, to avoid "too vague, so not used"

## Example 1: the boundary between skill-creator and skill-refiner

Both skills deal with Skills but at different delivery stages. One creates a new Skill, the other improves an existing one.

**skill-creator**：
> Use when the user wants to create a new reusable Skill from requirements, examples, or an existing workflow. Do not use it merely to review or tune an existing Skill.

**skill-refiner**：
> Use when the user wants to review, debug, evaluate, or improve an existing Skill. Do not use it to scaffold a brand-new Skill from scratch.

**Why both descriptions are well written**:
- Both clearly declare the delivery stage (new versus existing)
- Both state the exclusion conditions for adjacent requests
- The input object and target state differ, so they do not trigger at the same time

## Example 2: telling apart the close pair docx and pptx

Both skills deal with Office documents but the file type and deliverable differ.

**docx**：
> Create, inspect, edit, repair, and verify Microsoft Word DOCX documents. Use this skill for formal Word deliverables, tracked document structure, WordprocessingML-level edits, rendering DOCX pages for visual QA, extracting text/styles/tables/images/comments, or preserving DOCX layout and section/header/footer behavior.

**pptx**：
> Read, inspect, generate, and edit PowerPoint PPTX presentations. Use this skill for extracting slide text, speaker notes, comments, embedded images, screenshots, metadata audits, creating new decks with PptxGenJS, imitating a reference deck's visual style, or editing an existing PPTX while preserving layout.

**What is done well**:
- Both declare the file type first (DOCX / PPTX), so the model can route quickly by extension and deliverable
- `docx` writes the Word-specific section/header/footer, WordprocessingML, and page render QA into its boundary
- `pptx` writes slide, speaker notes, screenshots, PptxGenJS, and reference deck imitation into its boundary
- Neither description uses a sweeping phrase like "Office files" any more, so not every Office request triggers the same skill

## Counterexamples: what a badly written description looks like

**Counterexample A** (too abstract, so triggering is unstable):
```
description: A useful skill for working with files.
```
Problem: which files? Which operations? The model cannot tell when to use it.

**Counterexample B** (only keywords piled up, with no when and no boundary):
```
description: PDF, text, extract, OCR, parse, document, file
```
Problem: any request mentioning PDF may trigger it, including requests that should really use `docx` or another adjacent skill.

**Counterexample C** (omits "when not to use"):
```
description: Use this skill to handle PDF files.
```
Problem: this skill also triggers when the user says "generate a PDF report".

## Self-check list

After writing a description, check it with the following questions.

- [ ] Did you say what it does in one sentence?
- [ ] Did you give ≥ 2 concrete trigger phrases (in both Korean and English if users mix them)?
- [ ] Did you explicitly list the adjacent cases that "should not trigger"?
- [ ] Is it moderately pushy (a clear tone such as "load this skill when" / "trigger on") without overstating capability?

## How "moderately pushy" to be

**Too weak**: `Can be useful for X` → the LLM reads it and still cannot tell whether to use it
**Right**: `Use this skill when X. Triggers on phrases like Y / Z` → the recall intent is clear
**Too much**: `MUST always use this skill for any X-related task` → ties the model down and causes overfitting instead

Refer to how the descriptions of existing mavis skills (`lark-tools` etc.) are written.
> Use this skill **whenever** the user mentions anything related to Feishu or Lark, including but not limited to: ...

`whenever` + `including but not limited to` is a model of moderate pushiness. It widens recall while leaving room for extension.

# Description Rubric — description을 잘 쓰는 4가지 요소

> `description`은 LLM이 skill을 열지 말지 결정하는 유일한 근거다. 잘못 쓰면 → 써야 할 때 안 쓰거나(트리거 누락), 쓰면 안 될 때 쓴다(오트리거). 이 문서는 4가지 요소와 Aura의 기존 skill로 만든 좋은 예/나쁜 예를 정리한다.

## 4가지 요소

모든 description은 다른 LLM이 다음 4가지 질문에 동시에 답할 수 있게 해야 한다.

1. **What**: 이 skill이 무엇을 할 수 있는가(한 문장, 기능 경계)
2. **When**: 사용자가 어떻게 말할 때 트리거해야 하는가(구체적인 문구/키워드 포함)
3. **Near misses**: 어떤 인접 요청은 트리거**하면 안 되는가**
4. **적당히 pushy**: 재현율을 넓히되 경계를 분명히 해, "모호해서 안 쓰는" 일을 피한다

## 예 1: skill-creator와 skill-refiner의 경계

두 skill 모두 Skill을 다루지만 전달 단계가 다르다. 하나는 새 Skill을 만들고, 하나는 기존 Skill을 개선한다.

**skill-creator**：
> Use when the user wants to create a new reusable Skill from requirements, examples, or an existing workflow. Do not use it merely to review or tune an existing Skill.

**skill-refiner**：
> Use when the user wants to review, debug, evaluate, or improve an existing Skill. Do not use it to scaffold a brand-new Skill from scratch.

**두 description이 모두 잘 쓰인 이유**:
- 둘 다 전달 단계(new와 existing)를 명확히 선언한다
- 둘 다 인접 요청의 제외 조건을 적었다
- 입력 대상과 목표 상태가 달라 동시에 트리거되지 않는다

## 예 2: docx와 pptx의 근접 구분

두 skill 모두 Office 문서를 다루지만 파일 형식과 산출물이 다르다.

**docx**：
> Create, inspect, edit, repair, and verify Microsoft Word DOCX documents. Use this skill for formal Word deliverables, tracked document structure, WordprocessingML-level edits, rendering DOCX pages for visual QA, extracting text/styles/tables/images/comments, or preserving DOCX layout and section/header/footer behavior.

**pptx**：
> Read, inspect, generate, and edit PowerPoint PPTX presentations. Use this skill for extracting slide text, speaker notes, comments, embedded images, screenshots, metadata audits, creating new decks with PptxGenJS, imitating a reference deck's visual style, or editing an existing PPTX while preserving layout.

**잘 쓴 점**:
- 둘 다 파일 형식(DOCX / PPTX)을 먼저 선언해, 모델이 확장자와 산출물로 빠르게 라우팅할 수 있다
- `docx`는 Word 고유의 section/header/footer, WordprocessingML, page render QA를 경계에 적었다
- `pptx`는 slide, speaker notes, screenshots, PptxGenJS, reference deck imitation을 경계에 적었다
- 두 description 모두 더는 "Office 파일" 같은 뭉뚱그린 표현을 쓰지 않아, 모든 Office 요청이 같은 skill을 트리거하지 않는다

## 반례: 잘못 쓴 description이란

**반례 A**(너무 추상적이어서 트리거가 불안정):
```
description: A useful skill for working with files.
```
문제: 어떤 파일? 어떤 작업? 모델은 언제 써야 하는지 알 수 없다.

**반례 B**(키워드만 쌓고 when과 경계가 없음):
```
description: PDF, text, extract, OCR, parse, document, file
```
문제: PDF를 언급한 모든 요청이 트리거할 수 있으며, 실제로는 `docx`나 다른 인접 skill을 써야 하는 요청도 포함된다.

**반례 C**("언제 쓰면 안 되는지"를 빠뜨림):
```
description: Use this skill to handle PDF files.
```
문제: 사용자가 "PDF 보고서 생성해 줘"라고 해도 이 skill이 트리거된다.

## 자체 점검 목록

description을 쓴 뒤 다음 질문으로 점검한다.

- [ ] 무엇을 하는지 한 문장으로 말했는가?
- [ ] 구체적인 트리거 문구를 ≥ 2개 주었는가(사용자가 섞어 쓰면 한국어와 영어 모두)?
- [ ] "트리거하면 안 되는" 인접 상황을 명시적으로 나열했는가?
- [ ] 적당히 pushy하되("load this skill when" / "trigger on" 같은 분명한 어조), 기능을 과장하지 않았는가?

## "적당히 pushy"의 정도

**너무 약함**: `Can be useful for X` → LLM이 보고도 써야 하는지 알 수 없다
**올바름**: `Use this skill when X. Triggers on phrases like Y / Z` → 재현 의도가 분명하다
**과함**: `MUST always use this skill for any X-related task` → 모델을 옭아매 오히려 과적합한다

mavis의 기존 skill description(`lark-tools` 등)의 작성 방식을 참고한다.
> Use this skill **whenever** the user mentions anything related to Feishu or Lark, including but not limited to: ...

`whenever` + `including but not limited to`는 적당히 pushy한 모범 사례다. 재현율을 넓히면서 확장 여지를 남긴다.

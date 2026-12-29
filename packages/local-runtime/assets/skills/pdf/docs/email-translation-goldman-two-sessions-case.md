# Case: EML research report → Korean layout-preserving PDF

Use this reference after `docs/pitfalls-index.md` §P5 matches a prompt like
"Translate this email report into Korean and save as PDF; keep content and
charts/icons unchanged." It records a Goldman Sachs macro research email run as
a reusable production case. The prompt below is optimized from the successful
run: it separates glossary, hard preservation rules, output schema, and QA flags
so the agent can reuse it without ad-hoc prompt writing.

## What already existed

Before this case, pdf already had:

- `docs/pitfalls-index.md` §P5 — canonical EML/PDF translation-preserve-layout trace.
- `templates/translate-preserve-layout/skeleton.html` — generic translated report skeleton.
- `templates/translate-preserve-layout/README.md` — m09 email translation pitfalls.

This case adds a concrete EML trace: MIME asset extraction, cid replacement,
Doctype-safe segment extraction, an optimized reusable LLM prompt, in-place HTML
mutation, A4 render, and image/link verification. The translated email itself is
not included: it is third-party content and carried a live tracking pixel.

## Trigger and boundary

Use this case when:

- Input is `.eml` with a formal research/newsletter report in `text/html`.
- User asks to translate the report, preserve layout/images/icons, and output PDF.
- Inline assets are referenced via `cid:` and charts are already raster/SVG images.
- Target language is Korean or another CJK language where line-height/font
  cascade must be controlled.

Do not use this case when:

- The email only contains a PDF/DOCX attachment to translate (route to the PDF or
  DOCX read/translate path first).
- The user asks for a summary instead of a faithful translated deliverable.
- The source is scanned/image-only content with no text layer; use vision/OCR per
  page before translation.

## Successful trace: Goldman Sachs "Two Sessions" email

User request:

```text
이 email에 있는 보고서를 한국어로 번역해서 pdf로 저장해 줘. 내용과 아이콘은 모두 그대로 유지해.
```

Source signals:

- Subject: `China: Local "Two Sessions" point to a lower national growth target this year than last year`.
- MIME parts: one `text/html` part (~106 KB), five inline PNG parts, plus one
  hidden remote tracking pixel.
- Visible report assets after rendering: Goldman Sachs logo + 4 exhibit charts.
  `pdfimages` lists 6 image rows because the transparent logo also creates an
  `smask` row.
- Source HTML rendered cleanly to A4 via Chromium: 7 pages, A4, image rows present.
- Final Korean output: 6 pages, A4, ~907 KB, 25 URI link annotations.

## Step-by-step workflow

### 1. Preflight and source parsing

```bash
bash <SKILL>/scripts/make.sh check 2><TMP>/check.log
```

Parse the EML with Python's `email` package and preserve every inline image as a
local file. Replace `cid:<content-id>` references with the exact local filename;
do not re-encode or run Pillow on the images.

```python
from email import policy
from email.parser import BytesParser
from pathlib import Path
import json
import re

src = Path("<INPUT.eml>")
out = Path("<TMP>/email")
out.mkdir(parents=True, exist_ok=True)
msg = BytesParser(policy=policy.default).parsebytes(src.read_bytes())
html = None
assets = []
for part in msg.walk():
    if part.is_multipart():
        continue
    payload = part.get_payload(decode=True) or b""
    ctype = part.get_content_type()
    if ctype == "text/html":
        html = payload.decode(part.get_content_charset() or "utf-8", errors="replace")
    elif ctype.startswith("image/"):
        cid = (part.get("content-id") or "").strip("<>")
        fn = part.get_filename() or f"{cid}.{ctype.split('/')[-1]}"
        (out / fn).write_bytes(payload)
        assets.append({"cid": cid, "filename": fn, "ctype": ctype, "bytes": len(payload)})
if html is None:
    raise SystemExit("no text/html part found")
for a in assets:
    html = html.replace(f"cid:{a['cid']}", a["filename"]).replace(f"cid%3A{a['cid']}", a["filename"])
# Loading a remote image tells the sender that the email was opened, so drop them before rendering.
html = re.sub(r"<img\b[^>]*\bsrc\s*=\s*[\"']?\s*(?:https?:)?//[^>]*>", "", html, flags=re.I)
(out / "source.html").write_text(html, encoding="utf-8")
(out / "assets.json").write_text(json.dumps(assets, ensure_ascii=False, indent=2), encoding="utf-8")
```

Baseline-render source HTML to establish page/image behavior:

```bash
bash <SKILL>/scripts/make.sh render \
  --in <TMP>/email/source.html \
  --out <TMP>/email/source_render.pdf \
  --format A4 --wait 15000 \
  2><TMP>/render-source.log
pdfinfo <TMP>/email/source_render.pdf | grep -E "Pages|Page size"
pdfimages -list <TMP>/email/source_render.pdf | wc -l
```

### 2. Extract stable translation units

Extract visible text nodes from the HTML. Skip `script/style/noscript/head`,
conditional comments, build artifacts, bare bullets and punctuation, and hidden
tracking boilerplate. Keep anchor tags in place; translate only their text node
content so the `href` target survives unchanged.

Important: BeautifulSoup can expose the doctype as a text-like node. Exclude
`bs4.element.Doctype`, otherwise the LLM output IDs shift by one and every
translation is applied to the wrong source node.

```python
from bs4 import BeautifulSoup, Doctype
from pathlib import Path
import json

soup = BeautifulSoup(Path("<TMP>/email/source.html").read_text(encoding="utf-8"), "html.parser")
skip_exact = {"|", "●", ":", ").", ",", "content", "Company Takeover Disclosure", "END OF DOCUMENT"}
segments = []
for s in soup.find_all(string=True):
    if isinstance(s, Doctype):
        continue
    if not s.parent or s.parent.name in ("script", "style", "noscript", "head"):
        continue
    txt = " ".join(str(s).split())
    if not txt or txt in skip_exact:
        continue
    if txt.startswith("[if") or "jcr_root" in txt or txt.startswith("// END") or txt.startswith("TODO:"):
        continue
    segments.append({"id": len(segments), "text": txt})
Path("<TMP>/email/translate_units.json").write_text(
    json.dumps(segments, ensure_ascii=False, indent=2), encoding="utf-8"
)
```

### 3. Optimized reusable translation prompt

Call an LLM for translation; do not hand-translate long financial/policy reports.
Use this optimized prompt instead of the rough one-off prompt from the original
run. It is designed to prevent terminology drift, ID mismatch, accidental link
translation, and prose-only preservation failures.

#### System prompt

```text
당신은 금융/거시 정책 연구 보고서를 전문으로 하는 영한 번역가입니다. HTML/EML에서 추출한 보이는 텍스트 노드를 한국어로 번역하고, 번역문을 원래 HTML에 그대로 넣을 수 있게 하세요.

엄격한 규칙:
1. 유효한 JSON만 출력하고, Markdown, 코드 블록, 설명, 앞뒤 텍스트를 넣지 마세요.
2. 입력은 JSON 배열이며 각 항목에는 id와 text가 있습니다. 출력은 길이가 같은 JSON 배열이어야 하며, 각 항목은 {"id": 원본id, "ko": "번역문"}만 포함합니다. 순서는 입력과 같아야 하고, 항목을 합치거나 나누거나 빠뜨리거나 추가하지 마세요.
3. 자연어만 번역하세요. 모든 숫자, 연도, 날짜, 시간, 통화 기호, 백분율, 구간, 괄호 안 약어, 이메일, 전화번호, URL, 주식/펀드 코드, HTML 엔티티, 자리표시자는 그대로 두세요.
4. 인명은 영어를 유지하세요. 공식 한국어 번역명이 없는 기관명도 영어를 유지하세요. Goldman Sachs, Wind는 영어로 둡니다.
5. 링크 앵커 텍스트는 번역할 수 있지만 URL을 고치거나 지어내지 마세요. text 자체가 이메일/URL/전화번호이면 그대로 반환하세요.
6. 도표를 해설하지 말고, 원문에 없는 정보를 보태지 말고, 장절을 재구성하지 말고, 짧은 앵커 텍스트를 긴 문장으로 늘리지 마세요.
7. 한국어는 전문적인 셀사이드 리서치 어조를 사용하세요. 정확하고 절제된 문어체로 쓰고, 구어체와 홍보성 말투는 피하세요.
8. 문장 부호는 한국어 본문 부호를 쓰되, 수치 표현의 반각 기호는 유지하세요(예: 4.5-5.0%, RMB4.6tn, 1pp).

고정 용어표(반드시 일치시킬 것):
- Two Sessions = 양회
- local Two Sessions = 지방 양회
- national Two Sessions = 전국 양회
- GDP growth target = GDP 성장 목표
- real GDP growth = 실질 GDP 성장률
- CPI inflation target = CPI 인플레이션 목표
- Central Economic Work Conference (CEWC) = 중앙경제공작회의(CEWC)
- Government Work Report = 정부업무보고
- local government special bond (LGSB) = 지방정부 특별채권(LGSB)
- central government special bond (CGSB) = 중앙정부 특별국채(CGSB)
- Augmented Fiscal Deficit (AFD) = 광의 재정적자(AFD)
- 15th Five-Year Plan (FYP) = “15·5” 계획
- 4th Plenum = 4중전회
- Pledged Supplementary Lending (PSL) = 담보보완대출(PSL)
- fiscal deficit = 재정적자
- effective on-budget fiscal deficit = 유효 예산 내 재정적자
- surveyed unemployment rate = 조사 실업률
- new urban jobs = 도시 신규 취업

품질을 자체 점검한 뒤 출력하세요:
- id가 하나씩 대응하는지;
- 용어가 완전히 일치하는지;
- 숫자/백분율/통화/약어가 바뀌지 않았는지;
- Markdown 코드 펜스가 없는지.
```

#### User prompt template

```text
아래 JSON 배열을 항목별로 한국어로 번역하세요. system prompt의 JSON 출력 형식을 엄격히 따르세요.

분야 안내: 셀사이드 거시경제 리서치 이메일이며, 주제는 중국 지방/전국 “양회”, GDP 성장 목표, 재정 예산, 인플레이션, 고용, “15·5” 계획입니다. 번역문은 원래 HTML에 다시 넣어 PDF로 렌더링하므로, 각 id의 텍스트는 독립적으로 유지해야 하며 id를 넘어 문장을 합치지 마세요.

입력 JSON:
<PASTE translate_units.json HERE>
```

#### Post-LLM validation

```python
import json
from pathlib import Path
src = json.loads(Path("<TMP>/email/translate_units.json").read_text(encoding="utf-8"))
out = json.loads(Path("<TMP>/email/translations.json").read_text(encoding="utf-8"))
assert len(src) == len(out)
assert [x["id"] for x in src] == [x["id"] for x in out]
for s, t in zip(src, out):
    for token in ("%", "RMB", "GDP", "AFD", "LGSB", "CGSB", "PSL"):
        if token in s["text"]:
            assert token in t["ko"], (token, s, t)
```

If the model returns fenced JSON, strip only the fence and re-parse. If IDs or
counts do not match, rerun translation with the validation error; do not guess a
mapping manually.

### 4. Mutate original HTML in place

Apply translations back to the original text nodes by ID. Preserve leading and
trailing whitespace so inline links remain readable. Then append a CJK-safe print
style block rather than rebuilding the whole report.

Append this style for the Goldman-style email layout:

```css
@page { size: A4 portrait; margin: 12mm 10mm; }
* { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body, table, td, p, span, font, a, b {
  font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB",
               "Microsoft YaHei", "Helvetica Neue", Arial, sans-serif !important;
}
p, td.copybody, .copybody, font { line-height: 1.6 !important; }
img { max-width: 100% !important; height: auto !important; }
figure, img { page-break-inside: avoid; }
a { color: #446EA6; }
@media screen {
  html { background:#d0d0d0; }
  body { margin:0; padding:20px 0; }
  #templateContainer { background:#fff; box-shadow:0 4px 24px rgba(0,0,0,.18); }
}
```

Do **not** set `page-break-inside: avoid` on every `table` or `tr` in table-heavy
email HTML. That caused unnecessary blank pages in this run. Protect images and
figures instead.

### 5. Render

```bash
bash <SKILL>/scripts/make.sh render \
  --in <TMP>/email/translated.html \
  --out <OUTPUT_PATH> \
  --format A4 --wait 15000 \
  2><TMP>/render-translated.log
```

### 6. Verification gates

```bash
pdfinfo <OUTPUT_PATH> | grep -E "Pages|Page size"
pdfimages -list <OUTPUT_PATH>
pdftotext -layout <OUTPUT_PATH> - | python3 -c "import sys; print(sys.stdin.read()[:2500])"
python3 - <<'PY'
from pypdf import PdfReader
r = PdfReader("<OUTPUT_PATH>")
links = 0
for page in r.pages:
    for a in page.get('/Annots') or []:
        obj = a.get_object(); aa = obj.get('/A')
        if aa and aa.get('/URI'):
            links += 1
print('links', links)
PY
```

Expected Goldman evidence:

```text
Pages:           6
Page size:       595.92 x 842.88 pts (A4)
PDF size:        ~907 KB
pdfimages rows:  8 total output lines; visible semantic images = logo + 4 exhibits
links:           25 URI annotations
Text extract:    readable Korean; includes 양회, GDP 성장 목표, 지방정부 특별채권, 광의 재정적자, 담보보완대출
```

Image count notes:

- `pdfimages -list | wc -l` includes the two header lines.
- Transparent PNG logos may create both `image` and `smask` rows.
- Hidden 1×1 tracking pixels should not be counted as semantic report assets;
  hiding them is acceptable if the visible report is unchanged.

### 7. Final polish checks

- Terminology: `Two Sessions → 양회`, `GDP growth target → GDP 성장 목표`,
  `AFD → 광의 재정적자(AFD)`, `PSL → 담보보완대출(PSL)`.
- Dates and punctuation: convert obvious English dates in Korean prose where
  useful (`3 February` → `2월 3일`, `4 March` → `3월 4일`).
- No tofu boxes or mojibake in `pdftotext` output.
- No huge blank pages introduced by over-broad `break-inside: avoid` rules.

## Reuse pattern for another EML report

1. Parse MIME, save inline assets, replace `cid:` with local filenames.
2. Baseline-render source HTML to measure pages/images.
3. Extract visible text nodes with stable IDs; exclude `Doctype` and artifacts.
4. Translate via LLM with the optimized prompt and frozen domain glossary.
5. Validate JSON length/IDs and preservation tokens before HTML mutation.
6. Mutate original HTML in place; preserve links and images; append CJK print CSS.
7. Render with `--format A4 --wait 15000`.
8. Verify A4, image presence, text readability, terminology, and URI annotations.

## Final response shape

```text
완료했습니다. 번역하여 PDF를 생성했습니다: <OUTPUT_PATH>
검증: A4; <N>쪽; 도표/이미지 보존; 링크 주석 <N>개; 한국어 텍스트 추출 가능 및 핵심 용어 확인 완료.
```

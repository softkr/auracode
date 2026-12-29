# Editing an Existing Deck

Use this workflow when the user's deck must keep its masters, layouts and styling. A `.pptx` file is a
zip of XML parts, and this workflow edits those parts directly. For a small text or value change,
`python-pptx` is safer and shorter: see `python-pptx-recipes.md`.

## 1. Work on a copy and learn the deck

```bash
cp "/path/to/deck.pptx" source.pptx
uv run --with python-pptx <skill_dir>/scripts/extract_pptx.py source.pptx > source-text.txt
uv run --with python-pptx <skill_dir>/scripts/audit_pptx.py source.pptx --sections masters,themes,shapes > source-audit.json
```

Take screenshots too where they are available. Never write to the user's original file.

## 2. Decide what each new slide is built from

List the new slides and, next to each one, the source slide whose structure fits its content. Let the
content choose: a comparison needs two columns, one strong number needs a callout, a process needs
steps. If the plan uses the same source slide again and again, look for others in the deck that would
serve; a run of identical bullet slides reads as unfinished.

Count the slots as well. Three people on a slide built for four means removing the fourth photo, name
and caption, not leaving them empty.

## 3. Unpack

```bash
mkdir deck && python3 -m zipfile -e source.pptx deck/
```

| Part | Holds |
| --- | --- |
| `ppt/presentation.xml` | Slide order, in `<p:sldIdLst>` |
| `ppt/_rels/presentation.xml.rels` | Which file each slide `r:id` points to |
| `ppt/slides/slideN.xml` | One slide's shapes and text |
| `ppt/slides/_rels/slideN.xml.rels` | That slide's layout, images, charts and notes |
| `[Content_Types].xml` | The type of every part |

A file number is not a slide position. Follow the ids in `presentation.xml`.

## 4. Change the structure first

Finish adding, removing and reordering slides before editing any text. Do this step yourself: these
changes share a few files, and parallel edits to them conflict.

- **Reorder**: move the `<p:sldId>` elements.
- **Remove**: delete the slide's `<p:sldId>`, its entry in `presentation.xml.rels`, its `<Override>` in
  `[Content_Types].xml`, the slide file and its `.rels` file. Then delete media, charts and notes that no
  remaining `.rels` file mentions.
- **Duplicate**: copy the slide file and its `.rels` file under an unused number. Remove the notes
  relationship from the copy, because one notes page cannot serve two slides. Add an `<Override>`, a new
  relationship in `presentation.xml.rels`, and a `<p:sldId>` with an unused `id` of 256 or more.

A copied slide that contains a chart still points to the original chart. Copy the chart part and its
workbook as well if the numbers will differ.

## 5. Edit the content

Each slide is now a separate file, so background sub-agents may take different slides if delegation is
available. Do not open user-visible sessions for this. Give each one its file paths, its final content
and the rules below.

For every slide, list all the sample content first (text, pictures, chart data, icons, captions), and
then replace or remove each item. Make targeted edits with the Edit tool. A search-and-replace script
over raw XML also hits attributes, and misses text that is split across runs.

### Keep the source formatting

- Change the text inside `<a:t>` and leave the run's `<a:rPr>` and the paragraph's `<a:pPr>` alone.
- Give every item its own `<a:p>`. To add one, copy a neighbouring paragraph, so that spacing and
  bullets come with it:

```xml
<a:p>
  <a:pPr marL="285750" indent="-285750"><a:buFont typeface="Arial"/><a:buChar char="&#8226;"/></a:pPr>
  <a:r><a:rPr lang="ko-KR" sz="1600" b="1"/><a:t>Owner: </a:t></a:r>
  <a:r><a:rPr lang="ko-KR" sz="1600"/><a:t>Platform team</a:t></a:r>
</a:p>
```

- Usually the layout already defines the bullet, and the paragraph needs no bullet element at all. Use
  `<a:buNone/>` to turn one off. Do not type a bullet character into `<a:t>`.
- Match the deck's emphasis. If its headings and lead-in labels are bold, yours carry `b="1"` too.
- Text that starts or ends with a space keeps it as written; DrawingML `<a:t>` does not take
  `xml:space`.
- Write `&`, `<` and `>` in text as `&amp;`, `&lt;` and `&gt;`. If an editing tool flattens curly quotes,
  write them as `&#8220;` `&#8221;` `&#8216;` `&#8217;`.

### Make the content fit

Source boxes were sized for the source text. When the new text is clearly longer, shorten it, or split
it over two slides, before you reduce the font size. Korean and other CJK text is wider per character
than Latin text at the same size, so check translated slides closely.

## 6. Repack and check

```bash
python3 - <<'PY'
import pathlib, xml.dom.minidom, zipfile

deck = pathlib.Path("deck")
parts = sorted(p for p in deck.rglob("*") if p.is_file())
for part in parts:
    if part.suffix in (".xml", ".rels"):
        xml.dom.minidom.parse(str(part))  # stops here if a part is malformed
types = deck / "[Content_Types].xml"
with zipfile.ZipFile("/tmp/edited.pptx", "w", zipfile.ZIP_DEFLATED) as out:
    for part in [types, *(p for p in parts if p != types)]:
        out.write(part, part.relative_to(deck).as_posix())
PY
cp /tmp/edited.pptx edited.pptx
uv run --with python-pptx <skill_dir>/scripts/extract_pptx.py edited.pptx
```

The file is built in `/tmp` first because some mounted folders do not support the seeking that zip
writing needs.

Then confirm that:

- the slide count and order match the plan;
- no sample text, spare picture or empty placeholder is left;
- every edited slide has been looked at as an image, not only as text;
- the QA process in `pitfalls.md` passes.

Deliver `edited.pptx` under a descriptive name, and leave the user's file unchanged.

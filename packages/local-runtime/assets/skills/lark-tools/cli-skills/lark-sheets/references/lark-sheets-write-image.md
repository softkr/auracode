
# sheets +write-image (write an image to a cell)

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Shortcut for this skill: `lark-cli sheets +write-image`.

Features:

- Writes a local image file into a given cell of a spreadsheet
- Supported formats: PNG, JPEG, JPG, GIF, BMP, JFIF, EXIF, TIFF, BPG, HEIC
- The start and end cells of `--range` must be the same (a single cell), e.g. `A1` or `<sheetId>!B2:B2`
- `--name` defaults to the file name of `--image`

> [!CAUTION]
> This is a **write operation**. You must confirm the intent of the user before executing. You can preview it first with `--dry-run`.

## Commands

```bash
# Write an image to a given cell
lark-cli sheets +write-image --spreadsheet-token "shtxxxxxxxx" \
  --range "<sheetId>!B2:B2" \
  --image "./logo.png"

# Use URL + sheet-id to specify a single cell
lark-cli sheets +write-image --url "https://example.larksuite.com/sheets/shtxxxxxxxx" \
  --sheet-id "<sheetId>" --range "C3" \
  --image "./chart.jpg"

# Custom image name
lark-cli sheets +write-image --spreadsheet-token "shtxxxxxxxx" \
  --range "<sheetId>!A1:A1" \
  --image "./output.png" --name "revenue_chart.png"

# Preview parameters only (no request is sent)
lark-cli sheets +write-image --spreadsheet-token "shtxxxxxxxx" \
  --range "<sheetId>!B2:B2" --image "./logo.png" --dry-run
```

## Parameters

| Parameter | Required | Description |
|------|----|------|
| `--url <url>` | No  | Spreadsheet URL (either this or `--spreadsheet-token`) |
| `--spreadsheet-token <token>` | No  | Spreadsheet token (either this or `--url`) |
| `--range <range>` | Yes  | Target cell: `<sheetId>!A1:A1`, `A1` (requires `--sheet-id`) |
| `--sheet-id <id>` | No  | Worksheet ID |
| `--image <path>` | Yes  | **Relative path** of the local image file (must be under the current directory, e.g. `./logo.png`; absolute paths are not supported)|
| `--name <filename>` | No  | Image file name (with extension; defaults to the file name of `--image`) |
| `--dry-run` | No  | Only print parameters; do not execute the request |

## Output

JSON, containing:

- `spreadsheetToken` — spreadsheet token
- `updateRange` — cell range where the image was written
- `revision` — worksheet version number

## See also

- [lark-sheets-write](lark-sheets-write.md) — write ordinary cell data
- [lark-sheets-read](lark-sheets-read.md) — the range can be verified with read before writing
- [lark-shared](../../lark-shared/SKILL.md) — authentication and global parameters


# sheets +batch-set-style (set cell styles in batch)

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Shortcut for this skill: `lark-cli sheets +batch-set-style`.

Sets different cell styles on multiple ranges in batch; one request can contain multiple groups of ranges and styles.

> [!CAUTION]
> This is a **write operation**. You must confirm the intent of the user before executing. You can preview it first with `--dry-run`.

## Commands

```bash
# Set a style on each of two groups of ranges
lark-cli sheets +batch-set-style --spreadsheet-token "shtxxxxxxxx" \
  --data '[{"ranges":["<sheetId>!A1:C3"],"style":{"font":{"bold":true},"backColor":"#21d11f"}},{"ranges":["<sheetId>!D1:F3"],"style":{"foreColor":"#ff0000"}}]'

# Apply the same style to multiple ranges
lark-cli sheets +batch-set-style --spreadsheet-token "shtxxxxxxxx" \
  --data '[{"ranges":["<sheetId>!A1:B2","<sheetId>!D4:E5"],"style":{"hAlign":1,"font":{"bold":true}}}]'

# Preview only
lark-cli sheets +batch-set-style --spreadsheet-token "shtxxxxxxxx" \
  --data '[{"ranges":["<sheetId>!A1:B2"],"style":{"backColor":"#0000ff"}}]' --dry-run
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--url <url>` | No | Spreadsheet URL (either this or `--spreadsheet-token`) |
| `--spreadsheet-token <token>` | No | Spreadsheet token (either this or `--url`) |
| `--data <json>` | Yes | JSON array, each item containing `ranges` (string array) and `style` (style object) |
| `--dry-run` | No | Only print parameters; do not execute the request |

### style object fields

Same as `+set-style`; see [lark-sheets-set-style](lark-sheets-set-style.md).

## Output

JSON, containing:

- `totalUpdatedRows/totalUpdatedColumns/totalUpdatedCells`: aggregated update counts
- `revision`: worksheet version number
- `responses[]`: update details for each range

## See also

- [lark-sheets-set-style](lark-sheets-set-style.md) — set style on a single range
- [lark-shared](../../lark-shared/SKILL.md) — authentication and global parameters

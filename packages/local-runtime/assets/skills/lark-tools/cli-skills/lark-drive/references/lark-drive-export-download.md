
# drive +export-download

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Downloads a local file using the `file_token` of an export task deliverable. Usually used together with `drive +task_result --scenario export`.

## Commands

```bash
# Download to the current directory under the file name returned by the server
lark-cli drive +export-download \
  --file-token "<EXPORTED_FILE_TOKEN>"

# Download to a specified directory
lark-cli drive +export-download \
  --file-token "<EXPORTED_FILE_TOKEN>" \
  --output-dir ./exports

# Specify the local file name
lark-cli drive +export-download \
  --file-token "<EXPORTED_FILE_TOKEN>" \
  --file-name "weekly-report.pdf" \
  --output-dir ./exports

# Allow overwriting
lark-cli drive +export-download \
  --file-token "<EXPORTED_FILE_TOKEN>" \
  --overwrite
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--file-token` | Yes | Token of the deliverable after the export completes |
| `--file-name` | No | Replaces the default file name |
| `--output-dir` | No | Local output directory. Defaults to the current directory |
| `--overwrite` | No | Overwrite an existing file |

## Order of use

1. Start the export with `drive +export`
2. If `ticket` / `next_command` is returned, continue querying with `drive +task_result --scenario export --ticket <ticket> --file-token <source_token>`
3. Once you get the `file_token`, download with `drive +export-download`

## See also

- [lark-drive](../SKILL.md) -- all Drive commands
- [lark-shared](../../lark-shared/SKILL.md) -- authentication and global parameters

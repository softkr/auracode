# drive +import

> **Prerequisite:** first read [`../lark-shared/SKILL.md`](../../lark-shared/SKILL.md) to understand authentication, global parameters and security rules.

Imports a local file (Word, TXT, Markdown, Excel and so on) and converts it into a Lark online cloud document (docx, sheet, bitable). Internally it creates an import task with the `POST /open-apis/drive/v1/import_tasks` API, and within the shortcut polls `GET /open-apis/drive/v1/import_tasks/:ticket` a limited number of times.

> [!IMPORTANT]
> When the user says "import a local Excel / CSV into a Base / bitable document", the first step MUST use `drive +import --type bitable`.
> This is a Drive import situation, not a `lark-base` table creation / record writing situation.
> Switch to `lark-cli base +...` for subsequent operations inside tables such as fields, records and views only after the import has finished and you have the `token` / `url` of the new document.

## Commands

```bash
# Import Markdown as a new-version document (docx)
lark-cli drive +import --file ./README.md --type docx

# Import Excel as a spreadsheet (sheet)
lark-cli drive +import --file ./data.xlsx --type sheet

# Import Excel as a Base (bitable)
lark-cli drive +import --file ./crm.xlsx --type bitable --name "Customer ledger"

# Import into a specified folder and specify the file name after import
lark-cli drive +import --file ./data.csv --type bitable --folder-token <FOLDER_TOKEN> --name "Imported table"

# Preview the underlying call chain (upload -> create task -> poll)
lark-cli drive +import --file ./README.md --type docx --dry-run
```

## Parameters

| Parameter | Required | Description |
|------|------|------|
| `--file` | Yes | Local file path. `file_extension` is inferred automatically from the file extension. The file must meet the import size limit of its format; if it exceeds 20MB but is within the allowed range, the upload switches to chunked upload automatically |
| `--type` | Yes | Target cloud document format to import into. Allowed values: `docx` (new-version document), `sheet` (spreadsheet), `bitable` (Base) |
| `--folder-token` | No | Target folder token. If not passed, `point.mount_key` in the request is an empty string, which the Import API interprets as importing into the Drive root directory |
| `--name` | No | Name of the imported online cloud document. If not passed, the local file name without its extension is used by default |

## Behavior

- **Full execution flow**: this shortcut wraps the whole flow internally:
  1. Automatically uploads the source file to obtain a `file_token`:
     - 20MB or less: calls the media upload API `POST /open-apis/drive/v1/medias/upload_all`
     - Over 20MB: automatically switches to chunked upload `upload_prepare -> upload_part -> upload_finish`
  2. Calls the `import_tasks` API to start the import task, automatically extracting the extension from the local file and building the mount point (`mount_point`) parameter
  3. Automatically polls the status of the import task. If it completes within the built-in polling window, the import result is returned directly; otherwise `ticket`, the current status and a follow-up query command are returned
- **Default root directory behavior**: if `--folder-token` is not passed, the shortcut keeps the empty `point.mount_key`, and the Lark Import API treats it as "import into the root directory of the caller".

### Supported file type conversions

The mapping between local file extensions and target cloud document types is as follows:

| Local file extension | Can be imported as | Description |
|--------------|---------|------|
| `.docx`, `.doc` | `docx` | Microsoft Word document |
| `.txt` | `docx` | Plain text file |
| `.md`, `.markdown`, `.mark` | `docx` | Markdown document |
| `.html` | `docx` | HTML document |
| `.xlsx` | `sheet`, `bitable` | Microsoft Excel sheet |
| `.xls` | `sheet` | Microsoft Excel 97-2003 sheet |
| `.csv` | `sheet`, `bitable` | CSV data file |

> [!IMPORTANT]
> "Base" / "bitable" as spoken by the user all correspond to `--type bitable` in the command.
>
> The file extension and the target document type must match; otherwise a validation error is returned:
> - Document files (.docx, .doc, .txt, .md, .html) can be imported **only** as `docx`
> - `.xlsx` / `.csv` files can be imported **only** as `sheet` or `bitable`
> - `.xls` files can be imported **only** as `sheet`
> - For example: a `.csv` file cannot be imported as `docx`, and a `.md` file cannot be imported as `sheet`

> [!IMPORTANT]
> When an online document is **created by importing with app identity (bot)**, as with `lark-cli drive +import --as bot`, then after some result **has returned the final online document target**, the CLI **attempts to automatically grant the current CLI user `full_access` (manage permission) on the resource**.
>
> There are two points at which this automatic authorization is triggered:
> - If it completes within the built-in polling window of `drive +import`, authorization happens automatically right in `+import`
> - If `drive +import` first returns `ready=false` / `timed_out=true` and you later run `lark-cli drive +task_result --scenario import --ticket <TICKET>`, authorization happens automatically when that query first receives the final online document target
>
> The `permission_grant` field, which states the authorization result explicitly, is returned only in the result that has received the final online document target:
> - `status = granted`: the current CLI user has received manage permission on the import result
> - `status = skipped`: no usable current-user `open_id` exists locally, or the current result does not yet have a target to authorize, so no automatic authorization is performed. You can tell the user to complete `lark-cli auth login` first, then have the AI / agent grant permission to the current user with app identity (bot)
> - `status = failed`: the import succeeded and returned the final online document, but automatically authorizing the user failed. The failure reason is included, along with a suggestion to retry later or keep handling the document with the bot identity
>
> `permission_grant.perm = full_access` means that "manage permission" has been granted on the resource.
>
> **Do not transfer the owner on your own.** If the user needs the owner transferred to themselves, you must confirm it separately.

### File size limits

Besides the match between extension and target type, `drive +import` validates the per-format size limit before the local upload:

| Local file extension | Import target | Size limit |
|--------------|---------|---------|
| `.docx`, `.doc` | `docx` | 600MB |
| `.txt` | `docx` | 20MB |
| `.md`, `.mark`, `.markdown` | `docx` | 20MB |
| `.html` | `docx` | 20MB |
| `.xlsx` | `sheet`, `bitable` | 800MB |
| `.csv` | `sheet` | 20MB |
| `.csv` | `bitable` | 100MB |
| `.xls` | `sheet` | 20MB |

- If the file exceeds that limit, the shortcut returns a validation error immediately, before the actual upload.
- "Switches automatically to chunked upload above 20MB" only means that the upload path changes to multipart; it does not mean that every format allows importing files larger than 20MB.

- If execution of the import task fails, the `job_status` at the time of failure and the error information are returned.
- If the built-in polling times out while the task is still being processed, the shortcut returns success and includes the following:
  - `ready=false`
  - `timed_out=true`
  - `next_command`: a follow-up query command that can be copied and run as is. Example: `lark-cli drive +task_result --scenario import --ticket <TICKET>`
- If you used `--as bot` and received the final online document within the built-in polling window, `permission_grant` is added to the output and reports whether manage permission was automatically granted to the current CLI user.
- If you used `--as bot` but only `ready=false` is returned for now, `permission_grant` is not returned yet. Keep running the `next_command` in the return value, and wait for automatic authorization to trigger after `drive +task_result --scenario import` receives the final document.
- An unsupported file extension causes a validation error at run time.

### Continuing to query after a timeout

If the built-in polling window of `+import` has ended and the task is not complete, keep querying with the `ticket` in the returned result:

```bash
lark-cli drive +task_result --scenario import --ticket <TICKET>
```

If this finally returns `ready=true` and you used `--as bot`, `permission_grant` is added to the result and reports whether manage permission was automatically granted to the current CLI user.

> [!CAUTION]
> `drive +import` is a **write operation** —— you MUST confirm the intent of the user before running it.

## See also

- [lark-drive](../SKILL.md) -- all Drive commands
- [lark-shared](../../lark-shared/SKILL.md) -- authentication and global parameters

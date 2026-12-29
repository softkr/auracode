# Skill Template — the Aura SKILL.md skeleton

> This is a fill-in-the-blank template for reference, not a format that "must be applied as is". First understand why each section exists, then decide whether this skill needs it.

## Frontmatter

```yaml
---
name: <kebab-case-name>     # required, same as the directory name
description: |              # required, trigger surface; the basis on which the LLM decides to open the skill
  One-sentence capability + concrete trigger situations + adjacent situations that should not trigger
---
```

For `description`, see `description-rubric.md`.

## Body sections (recommended order)

Principle: `description` handles triggering and the body handles execution. Do not write the same trigger conditions again in the body.

```markdown
# <Skill Name>

## Inputs to collect
- Information the LLM must confirm by asking the user or reading context before calling the skill
- Without this section, the model pushes ahead on wrong assumptions

## Procedure
- Step-by-step actions (imperative sentences)
- For each step, do not just give a command; write "the reason for doing it this way"
- Do not write ALWAYS / NEVER in steps. Write "why it is done this way" and "what happens if it is not"

## Output contract
- What form this skill should output
- A file, a message, or structured data

## Failure handling
- What to do on failure: give up, degrade, or report to the user
- Head off the places where it is easy to get stuck in advance

## Examples
- Real examples (input → output). They must not be made-up placeholders
- 1-2 are enough. Do not write 5
```

Optional section: `Inputs to collect`. It can be omitted if the skill input is very simple.

Optional section: `## Windows (win32) platform notes`. If the skill has shell commands, script calls, or `python3` references, add a Windows adaptation section providing PowerShell equivalents or cross-platform alternatives. Pure-procedure skills (no shell commands) may skip it.

Section not recommended: `When to use this skill`. Put trigger conditions in the frontmatter `description` to avoid occupying context twice.

## Template example: the filled-in version

Below is how a fictional `db-migrator` skill looks when written with this template.

```markdown
---
name: db-migrator
description: |
  Generate and apply Postgres schema migrations. Use when the user asks to
  "add a column", "migrate the database", "alter a table" or describes a
  schema change. Do NOT use for one-off SQL queries (use direct psql instead).
---

# DB Migrator

## Inputs to collect
- Target table name (ask if the user did not say)
- Change type and specific fields
- Whether it must run in production (affects whether to wrap in transaction)

## Procedure
1. Read the `migrations/` directory to confirm the next sequence number
   Reason: avoid sequence number collisions
2. Generate up/down SQL from the template
   Reason: the down migration is rollback insurance
3. Do a dry run on local docker postgres
   Reason: catch syntax errors without polluting the real database

## Output contract
- One file `migrations/NNNN_<description>.sql`
- Includes two sections, `-- up` and `-- down`

## Failure handling
- Dry run fails → report the error to the user and do not attempt to fix the SQL automatically
- Sequence number collision → skip the number; do not overwrite

## Examples
Input: "Add a last_login_at timestamp column to the users table"
Output: creates `migrations/0042_add_users_last_login_at.sql`
```

## Writing constraint list

- Body ≤ 500 lines. If longer, split into `references/<topic>.md` and reference it with `see references/...`
- In the body, give priority to execution actions, output constraints, and failure handling. Do not write README-style background introductions, feature tours, or modular API tutorials
- Put trigger conditions and near misses in the frontmatter `description`, and do not list them again in the body
- Keep only 1-2 canonical cases as examples, and let the model check the rest itself through script `--help`, reference files, and code
- Assume the reader is another model, and do not assume it already knows the project background
- If a paragraph is for people (teaching/historical background), mark it clearly so it does not pollute model context
- Section order may be changed, but the first few sections must quickly answer what inputs to supply, how to execute, and what to do on failure

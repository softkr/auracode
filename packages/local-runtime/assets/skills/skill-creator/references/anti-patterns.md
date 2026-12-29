# Anti-Patterns — skill counterexamples actually seen in Aura

> This list was not copied from elsewhere; it was distilled from skill failure cases actually seen in the Aura project. Each item states "why it is an anti-pattern + how to fix it".

## 1. Creating `.env` / `.env.example` / `.gitignore` by default

**Source of the counterexample**: an earlier version of `{{DATA_DIR}}/skills/skill-creator/SKILL.md` treated `.env.example` as a default scaffold.

**Why it is an anti-pattern**:
- Most skills need no external credentials (e.g. `pdf`, `mavis`)
- Creating `.env` without grounds gives the user the false impression that "it must be configured"
- `.gitignore` is a repository-level concern, so it must not go into a skill package

**How to fix**: create them only when the skill actually needs external credentials such as an API key. When creating a skill, first check "does it need external configuration?"

## 2. Putting README.md / CHANGELOG.md / INSTALLATION.md in the skill directory

**Source of the counterexample**: skills imported from an external marketplace (e.g. some ClawHub skills) had 5 `.md` files in the same directory.

**Why it is an anti-pattern**:
- The skill directory is read by the LLM; it is not product documentation shown to people
- README/CHANGELOG/INSTALLATION are for human users and eat up model context
- The model cannot tell whether it should read these files, so tokens are wasted

**How to fix**: keep only the files needed for LLM execution in the skill package. Put version change information in git history, and write usage notes in `When to use` of SKILL.md.

## 3. Tying the model down with ALWAYS / NEVER / MUST

**Counterexample**:
```markdown
## Procedure
1. ALWAYS read the entire codebase first
2. NEVER use any tool other than Read
3. MUST output JSON
```

**Why it is an anti-pattern**:
- A model that has read a pile of ALWAYS/NEVER overfits to the literal rules and loses judgment
- Without an explanation of why, the model executes rigidly at boundary cases or gives up altogether
- When it meets a reasonable exception (such as "this time only a small patch is needed and there is no need to read the whole codebase"), the model gets stuck

**How to fix**: write "why it is done this way" and "what happens if it is not". For example:
```markdown
1. First read the rough structure of the codebase (so as not to edit the wrong file based on unfounded assumptions)
2. Prefer Read, and Grep may also be used if needed (Read is slow but accurate, Grep is fast but may miss matches)
3. Output in JSON format, because a downstream script parses it. If JSON does not fit (e.g. a purely narrative answer), switch to markdown, but state clearly at the end "Output format: markdown"
```

## 4. Piling only keywords into description

**Counterexample**:
```yaml
description: PDF, text, extract, OCR, parse, document, file, read
```

**Why it is an anti-pattern**:
- It does not say "when to use", so the LLM triggers whenever keywords match, regardless of context
- It does not say "when not to use", so triggers collide with similar skills (pdf etc.)

**How to fix**: refer to `description-rubric.md`; What + When + Near misses must all be included.

## 5. Putting multiple sub-skills / sub-agents into one skill package

**Counterexample**: the directory of a skill copied from outside had the whole set of `agents/`, `sub-skills/`, `commands/`, `hooks/`.

**Why it is an anti-pattern**:
- A skill is a single-capability package, not a mini-platform
- Many sub-skills make triggering ambiguous, and the LLM does not know which to activate
- Aura already has Team Engine to handle multi-agent collaboration, so there is no need to build another one inside a skill

**How to fix**: one skill, one clear capability. If several agents need to collaborate, use a Team Engine plan and do not put it inside the skill.

## 6. SKILL.md is overlong (>500 lines) with everything in the main file

**Source of the counterexample**: some community skills have a SKILL.md of over 1000 lines, containing meta theory such as 11 thinking models / 4-tier complexity.

**Why it is an anti-pattern**:
- When the skill triggers, all of these 1000 lines enter the context and crowd out the space for the user conversation
- Much of the meta theory is for skill authors, not for the executing LLM

**How to fix**: keep the SKILL.md body at 500 lines or fewer, split detailed reference material into `references/<topic>.md`, and reference it from the main file with "see references/foo.md". The LLM reads it when needed.

## 6.5 Writing SKILL.md like a README / tutorial / API document

**Counterexample**: the main file is full of "What this tool does", "How it works", "Command line usage", "As a Python module", plus a long list of example commands.

**Why it is an anti-pattern**:
- A skill is executed by another model; it is not a product description for people to read
- Background introductions, feature tours, and module examples dilute the execution rules that really matter
- Such content most easily duplicates the trigger information in the frontmatter and just wastes context

**How to fix**:
- `description` answers "when to trigger / in which cases not to trigger"
- Keep only procedure / output contract / failure handling / a very small number of canonical examples in the body
- When details are needed, prefer having the model read the scripts, `--help`, or `references/`

## 7. Using a Python toolchain (inconsistent with the Aura ecosystem)

**Counterexample**: a skill copied from outside came with `requirements.txt`, Python scripts, and dependencies requiring `pip install`.

**Why it is an anti-pattern**:
- Aura daemon / CLI is Node.js / TypeScript ESM
- Bringing in Python dependencies complicates the user environment
- For the scripts most skills need (validation, aggregation), Node.js + the built-in fs is enough

**How to fix**: write scripts in Node.js and do not depend on third-party npm packages (except those Aura already installs).

## 8. Putting the scripts/templates/schema of an external skill into Aura as they are

**Counterexample**: the `quick_validate.py` / `evals.json` schema of the upstream skill-creator were copied, renamed, and used as they were.

**Why it is an anti-pattern**:
- External schemas are designed for external ecosystems (Python/external coding agent) and may be incompatible with Aura
- Even if the copy runs, it is a "foreign transplanted organ". Later maintenance cannot tell why it was written that way
- The context specific to Aura (Team Engine, scratchpad, agent system) needs a different design

**How to fix**: ideas may be borrowed, but implement each file yourself according to the actual needs of Aura. See `when-to-bundle-scripts.md` for details.

## 9. Not explaining "why this skill exists"

**Counterexample**: the frontmatter `description` is weak and the body goes straight into `## Procedure`, so the trigger boundary is unclear.

**Why it is an anti-pattern**:
- The LLM decides whether to open a skill mainly by looking at `description`
- If `description` does not make the capability boundary and near misses clear, the model may miss triggers or trigger wrongly

**How to fix**: first write What / When / Near misses into `description`. Add input requirements in the body only when truly needed, and do not copy the trigger list again.

## 10. Relying by default on external install scripts / install.sh

**Counterexample**: `install.sh` automatically modified the `~/.bashrc` / `~/.zshrc` of the user.

**Why it is an anti-pattern**:
- A skill is a protocol artifact, so it must have no side effects
- Users are extremely sensitive about changes to shell config
- Aura discovers and loads skills by itself, so no install script is needed

**How to fix**: do not put install.sh in a skill package. If an external dependency is really needed, state clearly "please do X yourself" in `## Setup` of SKILL.md (a section present only when needed this time).

## 11. Writing shell commands only for bash, without Windows adaptation

**Source of the counterexample**: early skills wrote only bash commands such as `python3 scripts/xxx.sh | grep "Page size"`, so Windows users could not run them.

**Why it is an anti-pattern**:
- Aura executes commands directly in PowerShell on Windows, with no Unix fallback layer
- `python3` (usually `python` on Windows), `grep`, `sed`, `/tmp/`, etc. do not exist in PowerShell or behave differently
- Users should not have to translate commands themselves just to run a skill

**How to fix**: if a skill has shell commands, script calls, or `python3` references, add a `## Windows (win32) platform notes` section providing PowerShell equivalents or cross-platform alternatives. Pure-procedure skills may skip it.

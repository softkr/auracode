# When to Bundle Scripts — when to create a script and when to use another mechanism

> A common mistake is "if a script can be written, write one". Aura already has several mechanisms for handling different types of work. First decide **what this job essentially is**, then decide what to use.

## Decision tree

```
There is an action in a skill that must be executed repeatedly →
│
├─ Is it a deterministic local computation (no LLM judgment needed)?
│   ├─ Yes → write a Node.js script (put it in scripts/)
│   └─ No → continue below
│
├─ Does a native Aura tool already support it?
│   ├─ Yes → call that tool (`mavis` / `skill` etc.) directly and do not write a script
│   └─ No → continue below
│
├─ Does it involve multi-agent collaboration / review / comparison?
│   ├─ Yes → use background Task subagents, and describe the division of work in the SKILL.md procedure
│   └─ No → continue below
│
├─ Does it involve passing state across sessions?
│   ├─ Yes → use the scratchpad (do not write files)
│   └─ No → continue below
│
└─ Is it judgment / creative work?
    └─ Have the LLM do it directly in the procedure of SKILL.md, without a script
```

## Mechanisms by type of work

### Use a script (scripts/*.js)

Suited to: **purely local deterministic computation / validation / formatting**

Examples:
- `lint-skill.js` — validates SKILL.md format and frontmatter
- File parsing, statistics, conversion

**Test**: the same input always produces the same output and no LLM involvement is needed.

**Constraint**: use Node.js + the built-in fs; depending on third-party npm packages is forbidden.

### Use native Aura tools

Suited to: **capabilities Aura already encapsulates**

Examples:
- Listing existing skills → check the `<available_skills>` block in the context
- Checking session state → `mavis({ command: "session list" })`
- Managing scheduled tasks → `mavis({ command: "cron list" })`

**Test**: see whether the action is already a standard Aura API. If so, call it directly and do not wrap it in a script.

### Use background Task subagents

Suited to: **multi-agent collaboration / comparative review / cases needing a verify loop** (task tool + `run_in_background: true`. Foreground task calls block sequentially; only background ones actually run in parallel)

Examples:
- Skill evaluation: run two background subagents, producer / baseline, in parallel + the main session writes the compare itself
- Multi-angle review: 3 reviewers independently review one document at the same time

**Test**: see whether the action needs to "hand work to several workers + wait for results + aggregate". If so, express it as background Task subagents in the SKILL.md procedure, and do not orchestrate it by hand in a script.

### Use the scratchpad

Suited to: **passing information across sessions**

Examples:
- Passing the feedback of cycle N to cycle N+1 during skill iterate
- Several workers sharing intermediate state

**Test**: see whether several sessions need to see the information. If so, write it to a scratchpad file and do not stuff it into agent memory (agent memory is for accumulating experience, not for temporary progress).

### Let the LLM do it directly

Suited to: **work needing judgment / creativity / understanding of context**

Examples:
- Naming a skill
- Writing a description
- Deciding whether to reuse or create
- Judging which of two skill outputs is better

**Test**: if a different input calls for a different way of handling it → let the LLM do it directly in the SKILL.md procedure.

## Counterexamples: scripts created by mistake

### Counterexample A: a script that scans existing skills

```js
// scan-existing-skills.js — unnecessary
const skills = fs.readdirSync('{{DATA_DIR}}/skills/');
const matches = skills.filter(s => s.includes(query));
```

**Problem**: the `<available_skills>` block in the context already lists all skills, so just look at it; no script is needed.

### Counterexample B: a script that runs eval

```js
// run-eval.js — unnecessary
runWorker(`load ${skillPath} and handle: ${prompt}`);
runWorker(prompt);  // baseline
compareOutputs();
```

**Problem**: this is a typical producer/baseline/compare workflow, so background Task subagents should be used. Manually spawning workers in a script amounts to rebuilding subagent orchestration.

### Counterexample C: a script that aggregates iteration feedback

```js
// summarize-iteration.js — unnecessary
const feedback = JSON.parse(fs.readFileSync('feedback.json'));
const summary = aggregateByCategory(feedback);
fs.writeFileSync('summary.md', summary);
```

**Problem**: this is judgment work (what is "important feedback" and what is "noise"), so the LLM should read the eval feedback + scratchpad in the SKILL.md procedure and handle it directly.

## The upstream advice to "look at transcripts to find reinvented wheels"

The upstream skill-creator mentions a useful way to judge. **After running several rounds of eval, look at the worker transcripts; only if several workers each independently wrote the same helper function should that action be bundled into a script**.

In other words:
- A script is not something decided on in advance; it is something you **discover** should be written during iteration
- Do not rush to write scripts for the first version of a skill; let the LLM do it directly first and see which actions are really frequent and deterministic
- Push down into scripts only the frequent and deterministic parts

## Summary: the Occam razor checklist

Before writing a script, ask.
- [ ] Does a native Aura tool already support it?
- [ ] Does it involve multiple agents (→ background Task subagents)?
- [ ] Does it involve passing across sessions (→ scratchpad)?
- [ ] Is it enough for the LLM to do it directly (→ write it straight into the procedure)?
- [ ] Is it really a deterministic local computation?

Answer all 5 questions, and write a script only if the answer to the last one is still "yes".

---
name: feature-dev-flow
description: Use when starting any feature-dev task — a new feature, screen, component, module, endpoint, service, or application. Triggers on phrases like "let's build", "let's implement", "create a new component", "add an endpoint", "vamos a implementar/crear", "armemos un flujo", "nova feature", or iteration references. Orchestrates the quality-gate chain (reality-check → brainstorm → plan → TDD → execute → verify → review → commit) and enforces token-hygiene discipline. Stack-agnostic.
---

# Feature Dev Flow

## Overview

A disciplined, **stack-agnostic workflow orchestrator** for feature development with Claude Code. It chains the superpowers skills you already have into a single predictable flow so that each feature starts and ships the same way, regardless of language, framework, or domain.

**Core principle:** quality gates are not optional steps you skip when busy — they are the steps that let you move fast without breaking things. You follow the chain end-to-end unless the user explicitly waives a step in writing for the current task.

**This skill does not replace** `superpowers:brainstorming`, `superpowers:test-driven-development`, `superpowers:verification-before-completion`, etc. It **orchestrates them** so they run in the right order at the right time, with the right context-hygiene discipline.

## When this skill applies

- The user initiates a new feature, page, screen, component, module, endpoint, service, or application.
- The user says "let's implement / build / create / add", "vamos a implementar / crear / armar", "construamos", "nova feature", or similar.
- The user references an iteration number, milestone, or ticket.
- The auto-trigger hook (if installed) fires on a matching prompt and injects this skill as mandatory.

## When this skill does NOT apply

You may skip this flow and respond directly when:
- The user asks a **question** about existing code ("how does X work?", "what does this service do?").
- The user is debugging an **existing bug** that does not require a new feature. Use `superpowers:systematic-debugging` instead.
- The user is making a **documentation-only** change (README, comments, memory files).
- The user explicitly says "skip the flow", "just do it", "no brainstorm for this one", for the current task.
- You are running as a subagent dispatched by another agent — the parent is responsible for the flow.

If in doubt, ask: *"Is this a feature-dev task? If yes, I'll run the flow; if not, I'll proceed directly."*

## Context & Token Hygiene — read this BEFORE starting the chain

A feature-dev session can burn 100k+ tokens on file reads, grep dumps, subagent transcripts, and test logs. Token waste is not a vanity metric — it shortens the usable conversation, pushes real context out of the window, and forces premature compactions that lose critical state. These rules are **mandatory for every feature**.

### The eight rules

1. **Subagent-first research (golden rule).** For ANY task that would require reading >2 files or running >1 grep to answer, dispatch a subagent (`Explore` for lookups, `general-purpose` for investigations, `feature-dev:code-explorer` for architecture mapping). The subagent consumes the raw content; you receive only its summary. Always include a word cap in the prompt: *"Report under 200 words."* Never grep the whole repo from the main thread.

2. **Plan files as external memory.** Once `superpowers:writing-plans` produces the plan, write it to a file (e.g. `plans/<feature>-<YYYYMMDD>.md`). Reference it by path going forward. Do not re-describe the plan inline across messages — a path is 20 tokens, re-describing is 2000.

3. **Memory snapshots at phase boundaries.** After each phase below completes, append a dated snapshot to a project-scoped memory file (e.g. `~/.claude/projects/<project>/memory/project_<feature>_state.md` if auto-memory is enabled, or `.feature-flow/state/<feature>.md` in the repo otherwise). The body is a 5-line state summary: *what's done, what's next, relevant files, open questions, token budget left*. These entries survive compaction and future sessions.

4. **Compact ONLY at phase boundaries, never mid-phase.** Safe points: after brainstorming, after tests are green-failing, after implementation, after verification, before commit. Unsafe: mid-debug, while iterating on tests, while a subagent is dispatched. Before every compact: run the Context Checkpoint below.

5. **Short contracts for subagents.** Every Agent dispatch must specify a word cap ("under 150 words", "bulleted list, 5 items max", "yes/no + one-line reason"). Without a cap, subagents ramble and each reply is ~2k tokens of overhead.

6. **Targeted reads.** Use `Grep` with `output_mode: "files_with_matches"` first to locate, then `Read` with `offset` + `limit` for the relevant slice. Never `Read` a file longer than ~1000 lines without a range. Never re-read a file you just edited.

7. **Parallel tool calls.** Independent operations (multiple file reads, multiple greps, lint + test + build) go in a single message with multiple tool blocks. Serial turns burn one assistant preamble each.

8. **TodoWrite housekeeping.** At every phase boundary, delete completed items. The todo list must reflect only the current and upcoming work, not history.

### Context Checkpoint (run before every compact AND at every phase boundary)

A 4-action sequence executed in-line:

```
1. Inventory: list the 3–5 biggest context consumers right now (which file reads, which subagent outputs, which tool results).
2. Extract: identify the facts, file paths, constants, and decisions that MUST survive.
3. Persist: write them to the memory snapshot for this feature (rule #3 above).
4. Trim: drop stale TodoWrite items; close any resolved debugging threads.
```

Only after these 4 actions complete is it safe to `/compact` or advance to the next phase.

### Anti-patterns — stop if you catch yourself doing these

| Anti-pattern | Why it burns tokens | Correct action |
|---|---|---|
| `grep -r "<keyword>" <large-dir>` from the main thread | Dumps 200+ matches into context | Dispatch an `Explore` subagent with the question |
| `Read` a 1000+ line file to understand one method | 10k tokens for 50 you needed | `Grep` the method name → `Read` with offset/limit |
| Re-describing the plan in every message | ~1k tokens per restatement | Reference `plans/<feature>.md` by path |
| Pasting full lint/test output into the conversation | Buries real signal | Summarize: "23 tests pass, 2 fail in foo.spec at lines 45 and 67" |
| `/compact` mid-iteration | Loses the live debugging rationale | Wait for a phase boundary, checkpoint, then compact |
| Leaving 15 completed todos on the list | ~500 tokens of noise | Delete after each phase |
| Reading a file immediately after `Edit` to "verify" | Edit tool already tracks state | Trust the Edit result; read only if the tool errored |

### Phase boundary = mandatory actions

At each transition between steps (0→1, 1→2, 2→3, ...):
1. Run the Context Checkpoint (4 actions above).
2. Decide: continue, compact-then-continue, or pause for user review.
3. If compacting, ensure the memory snapshot is written first.

## The Chain

Execute in order. Do not advance to step N+1 until step N has a green checkmark **and** a phase-boundary Context Checkpoint has been run.

### Step 0a — Reality Check (run if memory or docs could be stale)

Run this FIRST in any session that is the first of the day, the first after a multi-day gap, the first in a repo you have not touched recently, or whenever the user mentions a feature that "may already be implemented". Memory files and project docs drift faster than code — **trust git, not documentation**.

**The 5-step Reality Check:**

1. **Git archaeology.** Dispatch an `Explore` subagent: *"Run `git log --oneline -n 50` and `git log --all --grep='feat\\|fix' -n 30`. Group commits by module. Report under 250 words: what has shipped, what is unmerged, what looks like in-progress work."*

2. **Memory-vs-code diff.** For every memory or doc entry tagged TODO / pending / in-progress, dispatch a subagent to verify against the code. Prompt template: *"A memory entry claims feature X is TODO. Verify by checking these files: [...]. Report exactly one of: implemented+documented, implemented+undocumented, implemented+untested, partial, not-implemented. Quote only the critical lines. Under 300 words."*

3. **Test coverage audit for critical modules.** Identify the project's business-critical paths (auth, payments, user data, API surface, anything the user has flagged as sensitive in CLAUDE.md). Glob for their test files and report which paths have no tests. Missing tests on critical code is technical debt, not "fine for now".

4. **Project docs vs reality.** Dispatch a subagent: *"Compare the repo's CLAUDE.md / README / architecture docs against the actual source tree. Report discrepancies: described-but-missing, missing-but-present, wrong-path."*

5. **Consolidate findings to memory.** For each finding, update or create a `project`-type memory entry using the format `rule + Why + How to apply`. Update the memory index. **Never leave a finding un-persisted** — the whole point of this step is that future sessions do not repeat the audit.

**Output:** a short reality report to the user with three buckets:
- ✅ **Already done, now documented:** <list>
- ⚠️ **Done but untested / underdocumented:** <list with file references> — proposed as candidate top priority
- ❌ **Truly pending:** <list>

Ask the user which bucket to work on. **Do not proceed** to step 1 until this is answered. Even if the user originally asked for feature X, they may redirect once they see the reality report.

**When to skip Reality Check:** same-session continuation (you already ran it an hour ago), pure documentation task, or a single-line bug fix on code you just wrote. When in doubt, run it — it costs one subagent dispatch (<2k tokens) and prevents re-implementing existing features.

### Step 0b — Resume-or-start (always)

Check if the current feature has an in-flight memory snapshot:
1. Glob the project memory directory for `project_*_state.md`.
2. If a snapshot matches the current feature name, `Read` it. It contains: last phase reached, files touched, open questions.
3. If resuming, **skip ahead to the next unfinished phase**. Do not re-run brainstorming, TDD, or already-verified steps.
4. If no snapshot exists, this is a fresh feature — proceed to step 1.

This single check saves an entire brainstorm phase when resuming work across sessions.

### Step 1 — Discovery (before any code)

- **REQUIRED:** invoke `superpowers:brainstorming`. Confirm intent, scope, constraints, success criteria, and out-of-scope items with the user. No brainstorming = no code.
- If the task has 3+ sub-steps, also invoke `superpowers:writing-plans` and write the plan to a file the user can review.

### Step 2 — Design (only if the task touches user-facing UI)

- If the project has mockup, wireframe, or design-system references, **read them before** writing templates or styles. Pixel-perfect (or design-system-faithful) is the bar.
- For non-trivial visual decisions, invoke a design skill you have available (`ui-ux-pro-max`, `frontend-design:frontend-design`, or similar).
- If the project has a mockup-reviewer agent, dispatch it **after** implementation.

### Step 3 — Tests first (RED) — non-negotiable for business-critical code

- **REQUIRED:** invoke `superpowers:test-driven-development`.
- **Business-critical code MUST have a failing test written first.** Identify "business-critical" as any code that handles:
  - Money, pricing, billing, calculations with real-world consequences
  - Authentication, authorization, session management, credentials
  - User personal data, PII, legal compliance
  - External API contracts your product depends on
  - Database migrations, RLS/ACL policies, data integrity constraints
  - Anything the project's CLAUDE.md flags as sensitive
- Pure visual polish (colors, spacing, static text) may skip TDD but must still pass lint + build.
- If the project has no test framework yet, set one up as part of the first feature — do not postpone.

### Step 4 — Execution (GREEN)

- Invoke `superpowers:executing-plans` if a plan file exists, otherwise `feature-dev:feature-dev`.
- For 2+ independent sub-tasks (e.g. backend endpoint + frontend screen), dispatch them in parallel via `superpowers:dispatching-parallel-agents`.
- Honor the project's conventions as documented in CLAUDE.md. This skill does not prescribe architectural patterns — it assumes the project has already chosen them and Claude is following them.

### Step 5 — Verification (before ANY success claim)

- **REQUIRED:** invoke `superpowers:verification-before-completion`. Run the actual commands and read the output before saying "done".
- Minimum gates (adapt commands to your stack):
  - **Linter:** run the project's linter (`npm run lint`, `ruff`, `golangci-lint`, `rubocop`, etc.) — must be clean or only have acceptable warnings.
  - **Tests:** run the full suite for the affected module(s), not just the new tests.
  - **Build:** run the production build (`npm run build`, `cargo build --release`, `go build`, etc.) — must succeed.
  - **Database migrations** (if applicable): applied in the target environment, reversibility or rollback plan documented.
- Do not declare success until every gate shows green output you have actually read.

### Step 6 — Security review (mandatory for sensitive paths)

Run a security review if the diff touches any of:
- Authentication, authorization, session handling, password/PIN/token handling
- Encryption, key management, secrets, credentials
- Money movement, billing, payment processing
- Personal data, PII, KYC/compliance logic
- Database migrations that change access-control policies (RLS/ACL/roles)
- API endpoints that return sensitive data or accept sensitive input

**How to run it:**
- If the project has a custom `security-reviewer` agent, dispatch it.
- Otherwise, dispatch `feature-dev:code-reviewer` or `superpowers:code-reviewer` with an explicit security brief: *"Review this diff for security issues. Check for: broken access control, injection, hard-coded secrets, missing input validation, missing authorization checks, TOCTOU races, cryptographic misuse. Report high/critical findings first."*

A finding of high/critical severity is a **hard stop**: do not commit until resolved.

### Step 7 — Code review

- Invoke `superpowers:requesting-code-review`, or dispatch `feature-dev:code-reviewer` / `code-review:code-review`.
- Run `simplify` or a code-simplifier agent on the recent diff to catch bloat, unused helpers, premature abstractions, and dead code.

### Step 8 — Commit & ship

- **REQUIRED:** use `commit-commands:commit` (or `commit-commands:commit-push-pr` if the user wants a PR). The commit-commands skill respects the project's convention as documented in CLAUDE.md.
- If the project has no commit-commands skill, fall back to `git commit` directly, but still follow whatever convention CLAUDE.md defines.
- Write a commit message that explains **why** the change was made, not just what changed.

## Stop Criteria

Stop the flow and escalate to the user if:
- The brainstorm surfaces a conflict with existing architecture — the user decides, not you.
- Security review flags a high/critical finding — do not commit.
- A test you wrote in step 3 passes without any implementation — your test is wrong, revisit it.
- Build, lint, or tests fail twice after fix attempts — stop patching, run `superpowers:systematic-debugging`.
- Reality Check reveals that the feature is already implemented — ask what the user actually wants to do.

## Red Flags — STOP if you catch yourself thinking these

| Rationalization | Reality |
|---|---|
| "This is a trivial change, I can skip brainstorming." | Trivial changes that touch business-critical code are never trivial. |
| "I will write the test after I see it work." | That is not TDD. Delete the implementation and start with RED. |
| "I ran it locally, it is fine." | `verification-before-completion` exists because local success ≠ pipeline success. Run lint + build + tests. |
| "Security review is overkill for this small PR." | One-line changes in auth code have shipped breaches. Run it. |
| "The user is in a hurry." | This flow exists to resist exactly that pressure. Follow it. |
| "I already know how the codebase works." | Knowing the codebase is why you can finish fast **with** the flow, not a reason to skip it. |
| "There is no doc for this so it must not exist." | Run Reality Check — code is truth, docs drift. |
| "The memory file says it is TODO." | Memory drifts. Verify against git and code before believing it. |

## Quick Reference — the full chain

```
0a. Reality Check (git log, memory-vs-code, test audit, docs-vs-reality, consolidate)
0b. Resume-or-start (memory snapshot check)
1.  Discovery       → superpowers:brainstorming [+ writing-plans]
2.  Design          → design-skill [+ mockup-reviewer post-impl]
3.  Tests first     → superpowers:test-driven-development
4.  Execution       → superpowers:executing-plans / feature-dev:feature-dev
5.  Verification    → superpowers:verification-before-completion (lint + test + build)
6.  Security review → security-reviewer / code-reviewer with security brief (sensitive paths)
7.  Code review     → requesting-code-review + simplify
8.  Commit & ship   → commit-commands:commit / commit-push-pr
```

Context Checkpoint between every step. Memory snapshot at every phase boundary. No exceptions.

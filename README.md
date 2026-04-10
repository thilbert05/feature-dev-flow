# feature-dev-flow

> A stack-agnostic quality-gate orchestrator for Claude Code that auto-invokes a disciplined feature-development workflow whenever you start building something new.

**Status:** v0.1.0 — experimental, seeking feedback.

## What problem does this solve?

You know the feeling. You ask Claude to "add a new endpoint for X" and two hours later you have working code — but:

- No brainstorming happened, so you end up rewriting it after realizing scope was wrong
- No tests got written (or they got written *after* the code, which isn't TDD)
- Nobody ran lint + build + tests together before the "done ✅"
- The sensitive paths (auth, money, PII) didn't get a security review
- Memory files say the feature is "TODO" three weeks after it shipped
- Your context window is 80% full of grep dumps and file reads that a subagent could have condensed into 200 words
- The next session re-discovers everything from scratch

`feature-dev-flow` fixes this by chaining the skills you already have — `superpowers:brainstorming`, `superpowers:test-driven-development`, `superpowers:verification-before-completion`, `commit-commands:commit`, and others — into a single predictable workflow that **auto-activates whenever you start a feature-dev task** (no need to remember to invoke it).

## What's inside

1. **A skill** (`feature-dev-flow`) that orchestrates the full chain:

   `reality-check → brainstorm → plan → TDD → execute → verify → security-review → code-review → commit`

   With mandatory token-hygiene rules, a Context Checkpoint at every phase boundary, and cross-session memory snapshots.

2. **An auto-trigger hook** (`feature-dev-flow-trigger.py`) — a `UserPromptSubmit` hook that detects feature-dev intent in your prompts (English, Spanish, or Portuguese) and injects a mandatory skill invocation. You never have to remember to type `/feature-dev-flow`.

3. **A bonus defensive hook** (`sensitive-file-blocker.sh`) — a `PreToolUse` hook that blocks Edit/Write operations on `.env`, `.pem`, lock files, SSH keys, and other things you almost never want to touch by hand.

## Core ideas

### Reality Check first

Memory files drift. CLAUDE.md drifts. Issue trackers drift. **Git does not drift.** Before starting any feature in a stale session, the flow runs a 5-step Reality Check: git archaeology, memory-vs-code diff, test coverage audit, docs-vs-reality audit, and consolidation back to memory. This catches features that were already built but never documented (it happens more than you think).

### Token hygiene as discipline

The skill encodes 8 rules for minimizing token waste during a feature-dev session, including:
- **Subagent-first research** — never grep the main codebase from the main thread. Dispatch an `Explore` subagent with a word cap.
- **Plan files as external memory** — write plans to disk, reference by path.
- **Context Checkpoint** — a 4-action inventory/extract/persist/trim before any `/compact` or phase transition.
- **Memory snapshots at phase boundaries** — so the next session (or the next compact) does not lose state.

### Quality gates are not optional

TDD for business-critical code. Lint + build + tests before any "done" claim. Security review for any diff touching auth/money/PII. Code review via subagent. These are hard stops, not checkboxes.

### Stack-agnostic

The skill does not assume a language, framework, or domain. It references your project's conventions via CLAUDE.md and adapts to whatever commands your linter/tests/build use. You tell Claude about your stack via CLAUDE.md; this skill tells Claude about the *process*.

## Installation

### Option A — as a Claude Code plugin (recommended)

One command installs the skill **and** auto-registers both hooks. From inside any project with Claude Code:

```bash
# Add the marketplace (only needs to happen once per machine):
/plugin marketplace add thilbert05/feature-dev-flow

# Install the plugin:
/plugin install feature-dev-flow@feature-dev-flow-marketplace
```

That's it. After `/plugin install` completes:
- The `feature-dev-flow` skill is loaded and invocable.
- The `UserPromptSubmit` auto-trigger hook is registered — next time you say "let's build…" or "implementar un…", Claude Code will automatically read the skill before doing anything else.
- The `PreToolUse` sensitive-file-blocker is registered and will block accidental edits to `.env`, lock files, SSH keys, and credential manifests.

To verify: run `/plugin list` and look for `feature-dev-flow@feature-dev-flow-marketplace` in the output. To uninstall: `/plugin uninstall feature-dev-flow@feature-dev-flow-marketplace`.

### Option B — manual copy (starter template)

If you prefer to understand and adapt the files before committing to them, or you want to use the Python/Bash versions instead of Node:

```bash
# From your project root:
mkdir -p .claude/skills/feature-dev-flow
mkdir -p .claude/hooks

# Copy the skill:
curl -fsSL https://raw.githubusercontent.com/thilbert05/feature-dev-flow/main/plugins/feature-dev-flow/skills/feature-dev-flow/SKILL.md \
  -o .claude/skills/feature-dev-flow/SKILL.md

# Copy the Node hooks (recommended — zero deps, guaranteed to run under Claude Code):
curl -fsSL https://raw.githubusercontent.com/thilbert05/feature-dev-flow/main/plugins/feature-dev-flow/hooks/feature-dev-flow-trigger.mjs \
  -o .claude/hooks/feature-dev-flow-trigger.mjs
curl -fsSL https://raw.githubusercontent.com/thilbert05/feature-dev-flow/main/plugins/feature-dev-flow/hooks/sensitive-file-blocker.mjs \
  -o .claude/hooks/sensitive-file-blocker.mjs

# Or, if you prefer Python + Bash:
#   curl -fsSL .../feature-dev-flow-trigger.py -o .claude/hooks/feature-dev-flow-trigger.py
#   curl -fsSL .../sensitive-file-blocker.sh   -o .claude/hooks/sensitive-file-blocker.sh
```

Then register the hooks in `.claude/settings.local.json` (see `examples/settings.local.json` in this repo). Important: **merge with any existing hooks, do not replace**.

## Manual hook registration (Option B only)

If you installed via the plugin path (Option A), the hooks are registered automatically — you can skip this section.

If you copied files manually, add this to `.claude/settings.local.json` (personal, gitignored) or `.claude/settings.json` (team-shared, committed):

```json
{
  "hooks": {
    "UserPromptSubmit": [
      {
        "matcher": "",
        "hooks": [
          {
            "type": "command",
            "command": "node .claude/hooks/feature-dev-flow-trigger.mjs",
            "timeout": 10
          }
        ]
      }
    ],
    "PreToolUse": [
      {
        "matcher": "Edit|Write",
        "hooks": [
          {
            "type": "command",
            "command": "node .claude/hooks/sensitive-file-blocker.mjs",
            "timeout": 5
          }
        ]
      }
    ]
  }
}
```

After editing, open `/hooks` in Claude Code once to refresh the watcher (or restart the session). See `examples/settings.local.json` for the full example.

## Requirements

- **Claude Code** with access to the Skill tool and hook system (plugins require a Claude Code build that supports plugin marketplaces and `hooks/hooks.json`).
- **Node.js 18+** — already required by Claude Code itself, so you have this. The bundled hooks use Node with zero dependencies.
- **superpowers plugin** installed — this skill orchestrates `superpowers:brainstorming`, `superpowers:test-driven-development`, `superpowers:verification-before-completion`, etc. Without superpowers, the skill still provides value (Reality Check, token hygiene, commit discipline) but several steps will not have underlying implementations.
- Optional but recommended: `feature-dev`, `code-review`, `commit-commands`, `simplify`, `claude-md-management` plugins.

If you want to use the Python/Bash versions of the hooks (Option B manual path), you'll additionally need Python 3.8+ and Bash. The Node versions are the supported default and work everywhere.

## How to customize

The skill is agnostic but your project is not. Make it yours:

1. **In your project's CLAUDE.md**, document:
   - What counts as "business-critical code" in your stack (the skill will TDD these by default).
   - What commands run your linter, tests, and build (the skill asks Claude to run them during verification).
   - What paths require security review (so step 6 can key off them).
   - Your commit convention (the commit-commands skill respects this).

2. **Tune the trigger hook** — edit the `PATTERN` regex in `feature-dev-flow-trigger.py` to add keywords specific to your team's vocabulary.

3. **Tune the sensitive-file-blocker** — edit the `PATTERN` variable in `sensitive-file-blocker.sh` to match your project's sensitive paths. The default covers `.env`, SSH keys, common lock files, and `credentials`/`secrets` manifests.

## Design decisions

- **Why a hook instead of just a skill?** Because discipline that requires you to remember to invoke it is discipline that does not happen at 11pm on Friday. The hook makes the flow the default path, not the exceptional path.
- **Why Python for the hook?** It is on virtually every developer machine, has no third-party dependencies, handles UTF-8 and accent stripping correctly, and is trivial to read and modify. Compare to a shell pipeline with jq, which is neither cross-platform nor readable.
- **Why multilingual detection?** Because real teams mix languages. Spanish, Portuguese, and English cover the majority of Claude Code users; the pattern is easy to extend.
- **Why not block the user if they skip the flow?** Because the user is in charge. The hook injects mandatory *context* but does not block prompt submission. If the user explicitly says "skip the flow", Claude respects that — it is documented in the skill body.
- **Why separate plugin + manual-copy paths?** Because some users want a one-line install, others want to read and adapt before trusting it. Both are legitimate.

## Contributing

Issues and PRs welcome. Areas where contributions would help most:

- More trigger phrases for additional languages (French, German, Italian, etc.)
- Preset `project-config.json` examples for common stacks (Next.js, NestJS, Django, Rails, Go, Rust)
- Real-world case studies: what the flow caught that ad-hoc workflows missed
- Pattern tuning for the sensitive-file-blocker

Please do not open PRs that make the skill opinionated about a specific stack. Stack-specific guidance belongs in the user's own CLAUDE.md, not in this skill. Keep the core agnostic.

## License

MIT — see [LICENSE](LICENSE).

## Credits

Inspired by the [superpowers](https://github.com/obra/superpowers) skills by Jesse Vincent and the discipline-first philosophy they document. This project is not affiliated with Anthropic or the superpowers team; it is an independent orchestrator built on top.

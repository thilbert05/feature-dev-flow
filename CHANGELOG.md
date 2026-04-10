# Changelog

All notable changes to feature-dev-flow will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.1] — 2026-04-10

### Added
- `hooks/hooks.json` — plugin-level hook registration. Both hooks now
  auto-install when the user runs `/plugin install feature-dev-flow@...`.
  No more manual settings.local.json editing.
- `feature-dev-flow-trigger.mjs` — Node.js port of the multilingual
  intent detector. Zero dependencies, runs on Node 18+.
- `sensitive-file-blocker.mjs` — Node.js port of the defensive
  PreToolUse blocker. Zero dependencies.

### Changed
- Registered hooks now point at `.mjs` files instead of `.py`/`.sh` because
  Node is guaranteed to be present (Claude Code is a Node app), whereas
  Python 3 and Bash are not universally available on Windows.
- Hook commands use `${CLAUDE_PLUGIN_ROOT}` for absolute-path resolution,
  matching the convention used by the `vercel` and `superpowers` plugins.
- README: installation now says "one command, no manual hook registration"
  for the plugin path.

### Deprecated
- The original `feature-dev-flow-trigger.py` and `sensitive-file-blocker.sh`
  remain in the repo as alternative implementations for users who prefer
  Python/Bash, but are no longer the registered defaults. They will be
  maintained on a best-effort basis.

## [0.1.0] — 2026-04-10

### Added
- Initial release.
- `feature-dev-flow` skill: stack-agnostic quality-gate orchestrator chaining
  brainstorm → plan → TDD → execute → verify → security-review → code-review
  → commit.
- Reality Check protocol (Step 0a): 5-step audit that diffs memory/docs against
  git and the actual code tree, to catch features that were built but never
  documented.
- Resume-or-start protocol (Step 0b): memory snapshot discovery so the next
  session skips already-completed phases.
- Context & Token Hygiene section: 8 mandatory rules, a 4-action Context
  Checkpoint, and an anti-patterns table.
- `feature-dev-flow-trigger.py` hook: multilingual (EN/ES/PT) intent detector
  for `UserPromptSubmit`, tested with 24 positive/negative cases.
- `sensitive-file-blocker.sh` hook: defensive `PreToolUse` guard for `.env`,
  SSH keys, lock files, and credential manifests, tested with 17 cases.
- `examples/settings.local.json`: ready-to-copy hook registration block.
- `.claude-plugin/marketplace.json` and per-plugin `plugin.json`: ready for
  plugin-based distribution via `/plugin install`.
- MIT license.
- README with installation instructions (plugin and manual-copy paths),
  design decisions, and contribution guidelines.

"""
feature-dev-flow UserPromptSubmit hook

Detects feature-development intent in the user prompt and injects an
additionalContext reminder that forces invocation of the `feature-dev-flow`
skill BEFORE Claude does anything else.

Multilingual (English + Spanish + Portuguese). Permissive by design:
better a false positive (the skill is read, then Claude decides it does not
apply) than a false negative (skipping the flow on sensitive code).

- Input (stdin): JSON payload from the Claude Code hook runtime.
- Output (stdout): JSON with hookSpecificOutput.additionalContext, or nothing.
- Exit code: always 0 (fail-open — never block the user).

No third-party dependencies. Python 3.8+.
"""

import json
import re
import sys
import unicodedata


def strip_accents(text: str) -> str:
    """Lowercase and strip diacritics so regex works for words like
    'implementación', 'página', 'módulo', 'funcionalidade' without needing
    locale-aware matching."""
    normalized = unicodedata.normalize("NFKD", text.lower())
    return "".join(c for c in normalized if not unicodedata.combining(c))


# Feature-dev intent patterns — English, Spanish, Portuguese.
# Each alternation is a separate intent cluster; comments explain each.
PATTERN = re.compile(
    # "new feature / new component / nuevo feature / nova pagina ..."
    r"(?:nuev[oa]|nov[oa]|new)\s+(?:feature|pantalla|componente|"
    r"component|app|aplicacion|aplicacao|modulo|module|servicio|servico|"
    r"service|endpoint|vista|view|pagina|page|funcionalidad|"
    r"funcionalidade|functionality|flujo|flow|fluxo|sistema|system|"
    r"screen|tela)"
    # imperative single-verb triggers (ES/PT/EN)
    r"|\bimplementar\b|\bdesarrollar\b|\bdesenvolver\b"
    r"|\bimplement\b|\bdevelop\b"
    # "crear/crie/create ... (un|a) ... feature|component|..."
    r"|(?:crear|criar|create|add|agregar|adicionar|"
    r"anadir|anyadir|acrescentar|build|construir)"
    r"\s+(?:un|uno|una|el|la|los|las|um|uma|o|os|as|a|an|the|me|my)?\s*"
    r"(?:feature|componente|component|pantalla|screen|endpoint|"
    r"servicio|servico|service|modulo|module|app|aplicacion|"
    r"aplicacao|application|flujo|flow|fluxo|sistema|system|"
    r"funcionalidad|funcionalidade|functionality|vista|view|"
    r"pagina|page|formulario|form|tela)"
    # "vamos a / let's / vamos ... (action)"
    r"|(?:vamos\s+a|vamos)\s+(?:hacer|fazer|crear|criar|construir|"
    r"implementar|desarrollar|desenvolver|armar|montar|empezar|"
    r"comenzar|comecar|iniciar)"
    r"|\blet'?s\s+(?:build|implement|create|add|make|start|develop|"
    r"ship|write|scaffold)"
    # "armar / armemos / monte (a feature)"
    r"|\barm(?:ar|emos|ate|ame|a|en)\b"
    r"|\bmont(?:ar|emos|a)\b\s*(?:un|una|el|la|um|uma)?\s*"
    r"(?:feature|flujo|sistema|componente|component|pantalla|app|"
    r"aplicacion|aplicacao)"
    # iteration / milestone / sprint references
    r"|\biteracion\s+\d"
    r"|\biteracao\s+\d"
    r"|\biteration\s+\d"
    r"|\bsprint\s+\d"
    r"|\bmilestone\s+\d"
    # "scaffold a / bootstrap a ..."
    r"|\bscaffold\s+(?:a|an|the)?\s*(?:feature|page|component|service)"
    r"|\bbootstrap\s+(?:a|an|the)?\s*(?:project|service|app|feature)",
    re.IGNORECASE,
)


REMINDER_TEXT = (
    "FEATURE DEV FLOW DETECTED\n\n"
    "The user's prompt appears to initiate development of a new feature, "
    "component, screen, module, endpoint, service, or application.\n\n"
    "You MUST invoke the `feature-dev-flow` skill via the Skill tool "
    "BEFORE any other action: before clarifying questions, before reading "
    "files, before proposing an approach. This is a project-level rule "
    "configured via a UserPromptSubmit hook.\n\n"
    "Invocation: use the Skill tool with skill = feature-dev-flow\n\n"
    "Do not rationalize skipping this (\"this is simple\", \"I already "
    "know the codebase\", \"the user is in a hurry\"). The skill "
    "orchestrates reality-check, brainstorming, planning, TDD, execution, "
    "verification, security review, code review, and commit — in that "
    "order — with mandatory token-hygiene rules. Skipping steps on real "
    "code has real consequences.\n\n"
    "After reading the skill, if you determine the prompt is NOT actually "
    "a feature-dev task (e.g. the user mentioned 'feature' in passing "
    "while asking a question, or is debugging an existing bug, or is "
    "editing documentation only), you may proceed normally and skip the "
    "workflow. The skill body documents the escape conditions."
)


def main() -> int:
    try:
        data = json.load(sys.stdin)
    except Exception:
        return 0  # malformed input → fail open

    prompt = (data.get("prompt") or "").strip()
    if len(prompt) < 8:
        return 0  # too short to be a feature request

    normalized = strip_accents(prompt)

    if PATTERN.search(normalized):
        output = {
            "hookSpecificOutput": {
                "hookEventName": "UserPromptSubmit",
                "additionalContext": REMINDER_TEXT,
            }
        }
        sys.stdout.write(json.dumps(output))

    return 0


if __name__ == "__main__":
    sys.exit(main())

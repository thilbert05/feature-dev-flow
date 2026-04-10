#!/usr/bin/env node
/**
 * feature-dev-flow UserPromptSubmit hook (Node.js version).
 *
 * Detects feature-development intent in the user prompt and injects an
 * additionalContext reminder that forces invocation of the
 * `feature-dev-flow` skill BEFORE Claude does anything else.
 *
 * Multilingual (English + Spanish + Portuguese). Permissive by design:
 * better a false positive (the skill is read, then Claude decides it does
 * not apply) than a false negative (skipping the flow on sensitive code).
 *
 * Input  (stdin): JSON payload from the Claude Code hook runtime.
 * Output (stdout): JSON with hookSpecificOutput.additionalContext, or none.
 * Exit code: always 0 (fail-open — never block the user).
 *
 * No dependencies. Works on any Node 18+ runtime.
 */

// Lowercase + strip diacritics so the regex works for words like
// "implementación", "página", "módulo", "funcionalidade" without needing
// locale-aware matching.
function stripAccents(text) {
  return text.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
}

// Feature-dev intent patterns — English, Spanish, Portuguese.
// Each alternation is a separate intent cluster.
const PATTERN = new RegExp(
  [
    // "new feature / new component / nuevo feature / nova pagina ..."
    "(?:nuev[oa]|nov[oa]|new)\\s+(?:feature|pantalla|componente|component|app|aplicacion|aplicacao|modulo|module|servicio|servico|service|endpoint|vista|view|pagina|page|funcionalidad|funcionalidade|functionality|flujo|flow|fluxo|sistema|system|screen|tela)",
    // imperative single-verb triggers (ES/PT/EN)
    "\\bimplementar\\b|\\bdesarrollar\\b|\\bdesenvolver\\b",
    "\\bimplement\\b|\\bdevelop\\b",
    // "crear/criar/create ... (un|a) ... feature|component|..."
    "(?:crear|criar|create|add|agregar|adicionar|anadir|anyadir|acrescentar|build|construir)\\s+(?:un|uno|una|el|la|los|las|um|uma|o|os|as|a|an|the|me|my)?\\s*(?:feature|componente|component|pantalla|screen|endpoint|servicio|servico|service|modulo|module|app|aplicacion|aplicacao|application|flujo|flow|fluxo|sistema|system|funcionalidad|funcionalidade|functionality|vista|view|pagina|page|formulario|form|tela)",
    // "vamos a / let's / vamos ... (action)"
    "(?:vamos\\s+a|vamos)\\s+(?:hacer|fazer|crear|criar|construir|implementar|desarrollar|desenvolver|armar|montar|empezar|comenzar|comecar|iniciar)",
    "\\blet'?s\\s+(?:build|implement|create|add|make|start|develop|ship|write|scaffold)",
    // "armar / armemos / monte (a feature)"
    "\\barm(?:ar|emos|ate|ame|a|en)\\b",
    "\\bmont(?:ar|emos|a)\\b\\s*(?:un|una|el|la|um|uma)?\\s*(?:feature|flujo|sistema|componente|component|pantalla|app|aplicacion|aplicacao)",
    // iteration / milestone / sprint references
    "\\biteracion\\s+\\d",
    "\\biteracao\\s+\\d",
    "\\biteration\\s+\\d",
    "\\bsprint\\s+\\d",
    "\\bmilestone\\s+\\d",
    // "scaffold a / bootstrap a ..."
    "\\bscaffold\\s+(?:a|an|the)?\\s*(?:feature|page|component|service)",
    "\\bbootstrap\\s+(?:a|an|the)?\\s*(?:project|service|app|feature)",
  ].join("|"),
  "i"
);

const REMINDER_TEXT =
  "FEATURE DEV FLOW DETECTED\n\n" +
  "The user's prompt appears to initiate development of a new feature, " +
  "component, screen, module, endpoint, service, or application.\n\n" +
  "You MUST invoke the `feature-dev-flow` skill via the Skill tool " +
  "BEFORE any other action: before clarifying questions, before reading " +
  "files, before proposing an approach. This is a project-level rule " +
  "configured via a UserPromptSubmit hook.\n\n" +
  "Invocation: use the Skill tool with skill = feature-dev-flow\n\n" +
  "Do not rationalize skipping this (\"this is simple\", \"I already " +
  "know the codebase\", \"the user is in a hurry\"). The skill " +
  "orchestrates reality-check, brainstorming, planning, TDD, execution, " +
  "verification, security review, code review, and commit — in that " +
  "order — with mandatory token-hygiene rules. Skipping steps on real " +
  "code has real consequences.\n\n" +
  "After reading the skill, if you determine the prompt is NOT actually " +
  "a feature-dev task (e.g. the user mentioned 'feature' in passing " +
  "while asking a question, or is debugging an existing bug, or is " +
  "editing documentation only), you may proceed normally and skip the " +
  "workflow. The skill body documents the escape conditions.";

async function readStdin() {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  return Buffer.concat(chunks).toString("utf8");
}

async function main() {
  let data;
  try {
    const raw = await readStdin();
    data = JSON.parse(raw);
  } catch {
    return 0; // malformed input → fail open
  }

  const prompt = (data.prompt || "").trim();
  if (prompt.length < 8) return 0;

  const normalized = stripAccents(prompt);

  if (PATTERN.test(normalized)) {
    const output = {
      hookSpecificOutput: {
        hookEventName: "UserPromptSubmit",
        additionalContext: REMINDER_TEXT,
      },
    };
    process.stdout.write(JSON.stringify(output));
  }

  return 0;
}

main().then((code) => process.exit(code ?? 0));

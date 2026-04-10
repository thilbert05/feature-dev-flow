#!/usr/bin/env node
/**
 * sensitive-file-blocker — bonus PreToolUse hook bundled with
 * feature-dev-flow (Node.js version).
 *
 * Blocks Edit/Write operations on files whose path suggests they contain
 * secrets, credentials, or locked/generated content that should never be
 * touched by hand. Defensive default; customize the PATTERN for your
 * stack by editing this file.
 *
 * Hook event: PreToolUse, matcher "Edit|Write".
 * Input:  JSON payload on stdin from the Claude Code hook runtime.
 * Exit codes:
 *   0 — allow the edit
 *   2 — block the edit and show the reason on stdout
 *
 * No dependencies. Works on any Node 18+ runtime.
 */

// Regex of protected paths. Customize for your stack. Edit this list;
// do not remove the hook.
const PATTERN = new RegExp(
  [
    "\\.env($|\\.)",              // .env, .env.local, .env.production, etc.
    "\\.env\\.",
    "\\.pem$",                    // TLS / private keys
    "\\.key$",
    "\\.p12$",
    "\\.pfx$",
    "id_rsa",                     // SSH private keys
    "id_ed25519",
    "credentials",                // credentials.json, aws credentials, etc.
    "secrets?\\.(ya?ml|json|toml)",
    "package-lock\\.json$",       // lock files — always generated
    "yarn\\.lock$",
    "pnpm-lock\\.yaml$",
    "poetry\\.lock$",
    "Cargo\\.lock$",
    "Gemfile\\.lock$",
    "composer\\.lock$",
    "go\\.sum$",
  ].join("|"),
  "i"
);

async function readStdin() {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  return Buffer.concat(chunks).toString("utf8");
}

function extractFilePath(data) {
  // Newer shape: tool_input.file_path
  const ti = data?.tool_input;
  if (ti && typeof ti.file_path === "string" && ti.file_path.length > 0) {
    return ti.file_path;
  }
  // Env var fallback (some runtimes set this)
  if (process.env.CLAUDE_FILE_PATH) {
    return process.env.CLAUDE_FILE_PATH;
  }
  return "";
}

async function main() {
  let data = {};
  try {
    const raw = await readStdin();
    if (raw.trim().length > 0) data = JSON.parse(raw);
  } catch {
    // malformed input → fail open (exit 0)
    return 0;
  }

  const filePath = extractFilePath(data);
  if (!filePath) return 0;

  if (PATTERN.test(filePath)) {
    const reason =
      `BLOCKED by sensitive-file-blocker hook: refusing to edit '${filePath}'.\n` +
      "This path matches a protected pattern (secret, credential, or lock file).\n" +
      "If you really intend to modify it, disable this hook temporarily or edit the file manually outside Claude.";
    process.stdout.write(reason + "\n");
    return 2;
  }

  return 0;
}

main().then((code) => process.exit(code ?? 0));

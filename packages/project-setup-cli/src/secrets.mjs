import { spawnSync } from "node:child_process";

/** The GitHub Actions secrets referenced by .github/workflows/*.yml. */
export const WORKFLOW_SECRETS = [
  "CF_API_TOKEN",
  "ACCOUNT_ID",
  "DATABASE_URL",
  "BETTER_AUTH_SECRET",
  "STORAGE_BUCKET",
  "STORAGE_ENDPOINT",
  "STORAGE_ACCESS_KEY_ID",
  "STORAGE_SECRET_ACCESS_KEY",
];

function run(cmd, args, options = {}) {
  return spawnSync(cmd, args, { encoding: "utf8", ...options });
}

export function hasCommand(cmd) {
  return run(cmd, ["--version"]).status === 0;
}

export function githubRepoReady(repoRoot) {
  if (!hasCommand("gh")) return false;
  if (run("gh", ["auth", "status"]).status !== 0) return false;
  const remote = run("git", ["remote", "get-url", "origin"], { cwd: repoRoot });
  return remote.status === 0 && remote.stdout.includes("github.com");
}

/**
 * Read fields from a 1Password item via the `op` CLI. Field labels must match
 * the secret names (CF_API_TOKEN, ACCOUNT_ID, STORAGE_*, ...). Returns {} if
 * `op` is unavailable or the item doesn't exist.
 */
export function readOnePasswordItem(itemName) {
  if (!hasCommand("op")) return {};
  const result = run("op", ["item", "get", itemName, "--reveal", "--format", "json"]);
  if (result.status !== 0) return {};

  try {
    const item = JSON.parse(result.stdout);
    const values = {};
    for (const field of item.fields ?? []) {
      const label = (field.label ?? "").trim();
      if (WORKFLOW_SECRETS.includes(label) && field.value) {
        values[label] = field.value;
      }
    }
    return values;
  } catch {
    return {};
  }
}

/**
 * Set GitHub Actions secrets via `gh`. Values are piped through stdin so they
 * never appear in the process list. Returns { set: string[], failed: string[] }.
 */
export function setGithubSecrets(repoRoot, values) {
  const set = [];
  const failed = [];
  for (const [name, value] of Object.entries(values)) {
    if (!value) continue;
    const result = run("gh", ["secret", "set", name], {
      cwd: repoRoot,
      input: value,
    });
    (result.status === 0 ? set : failed).push(name);
  }
  return { set, failed };
}

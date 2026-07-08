import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

// Built dynamically so this file still works after the repo (including this
// source) has been renamed by a previous run.
export const TEMPLATE_MARKER = ["template", "cloudflare"].join("-");

const BINARY_EXTENSIONS = new Set([
  "png", "jpg", "jpeg", "gif", "webp", "avif", "ico", "pdf",
  "woff", "woff2", "ttf", "otf", "eot",
  "zip", "gz", "tar", "mp4", "webm", "mp3", "wasm",
  "jar", "keystore", "p8", "p12", "mobileprovision",
]);

export function listTrackedTextFiles(repoRoot) {
  const out = execFileSync("git", ["ls-files", "-z"], { cwd: repoRoot });
  return out
    .toString("utf8")
    .split("\0")
    .filter(Boolean)
    .filter((file) => {
      const ext = file.split(".").pop()?.toLowerCase() ?? "";
      return !BINARY_EXTENSIONS.has(ext);
    });
}

/**
 * Replace every occurrence of `marker` with `name` in all tracked text files
 * (lockfile included — CI runs with --frozen-lockfile and the workspace
 * package names live in there too).
 *
 * Returns { changedFiles, occurrences }.
 */
export function renameProject(repoRoot, name, marker = TEMPLATE_MARKER) {
  let changedFiles = 0;
  let occurrences = 0;

  for (const file of listTrackedTextFiles(repoRoot)) {
    const path = `${repoRoot}/${file}`;
    let content;
    try {
      content = readFileSync(path, "utf8");
    } catch {
      continue; // deleted locally, symlink, etc.
    }
    if (!content.includes(marker)) continue;

    const count = content.split(marker).length - 1;
    writeFileSync(path, content.replaceAll(marker, name));
    changedFiles += 1;
    occurrences += count;
  }

  return { changedFiles, occurrences };
}

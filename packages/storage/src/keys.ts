/**
 * Make a filename safe for use as an object-key segment: drop any path, lowercase,
 * replace runs of unsafe characters/whitespace with a single hyphen, and preserve
 * a single extension. Falls back to "file" if nothing usable remains.
 */
export function sanitizeFileName(name: string): string {
  const base = name.split(/[/\\]/).pop() ?? "";
  const dot = base.lastIndexOf(".");
  const rawName = dot > 0 ? base.slice(0, dot) : base;
  const rawExt = dot > 0 ? base.slice(dot + 1) : "";

  const clean = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");

  const cleanName = clean(rawName) || "file";
  const cleanExt = clean(rawExt);

  return cleanExt ? `${cleanName}.${cleanExt}` : cleanName;
}

/**
 * Build a collision-safe, owner-namespaced object key:
 * `<ownerId>/<uuid>-<sanitized-name>`.
 */
export function buildObjectKey(ownerId: string, name: string): string {
  return `${ownerId}/${crypto.randomUUID()}-${sanitizeFileName(name)}`;
}

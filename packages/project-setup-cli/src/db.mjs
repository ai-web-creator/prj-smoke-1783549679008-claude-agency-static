/**
 * Provision an instant, claimable Neon Postgres database via the Neon
 * Launchpad SDK (`neon-new`, https://neon.new) — no login required. The
 * database expires after 72 h unless claimed via the returned claim URL.
 *
 * Note: the older `neondb` npm package talks to a retired API and fails with
 * a 500 — always use `neon-new` (same monorepo, current endpoint).
 *
 * Returns { databaseUrl, databaseUrlDirect, claimUrl, claimExpiresAt }.
 */
export async function createNeonDatabase(referrer = "template-cloudflare-setup-cli") {
  const { instantPostgres } = await import("neon-new");
  const result = await instantPostgres({ referrer });

  if (!result?.databaseUrl) {
    throw new Error("Neon Launchpad returned no connection string");
  }

  return {
    databaseUrl: result.databaseUrl,
    databaseUrlDirect: result.databaseUrlDirect,
    claimUrl: result.claimUrl,
    claimExpiresAt: result.claimExpiresAt,
  };
}

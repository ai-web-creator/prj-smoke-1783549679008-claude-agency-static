# ai-web-creator self-hosted template notice

This repository is the `ai-web-creator` copy of a legacy template. The original source template must not be modified. This repo is being adapted for the self-hosted builder-worker architecture: Coolify + standard PostgreSQL where needed + MinIO where needed, with no Hermes Agent/Neon/Cloudflare default dependency.

See [`SELF_HOSTED.md`](SELF_HOSTED.md), [`CLAUDE.md`](CLAUDE.md), and [`AGENTS.md`](AGENTS.md) before implementing changes.

---

# template-cloudflare

A production-ready **TypeScript monorepo template** for shipping a full-stack web app
and a mobile app from a single codebase, deployed to **Cloudflare Workers**.

The web app is built with [TanStack Start](https://tanstack.com/start) and runs as a
**single full-stack Worker** (SSR + API + static assets in one deployable unit — no
separate backend service, no Pages project). The mobile app is built with
[Expo](https://expo.dev) and talks to the same type-safe [oRPC](https://orpc.unnoq.com)
API and [Better-Auth](https://better-auth.com) auth server.

> Scaffolded with [Better-T-Stack](https://github.com/AmanVarshney01/create-better-t-stack)
> and adapted to deploy with **Wrangler** (the Cloudflare CLI) via GitHub Actions.

---

## Stack

| Layer | Tech |
| --- | --- |
| Language | TypeScript (strict) |
| Web | React 19 + TanStack Start (SSR) + TanStack Router + TanStack Query |
| Mobile | React Native + Expo (Expo Router) |
| Styling | TailwindCSS v4, shadcn/ui (web), HeroUI Native + Uniwind (mobile) |
| API | oRPC (end-to-end type-safe, OpenAPI-ready) |
| Auth | Better-Auth (email/password, Expo plugin) |
| File storage | [files-sdk](https://files-sdk.dev) v2 → Cloudflare R2 (`r2()` adapter), HTTP gateway + React UI |
| Database | PostgreSQL (Neon serverless) + Drizzle ORM |
| Platform | Cloudflare Workers (`@cloudflare/vite-plugin` + Wrangler) |
| Monorepo | Turborepo + pnpm workspaces (with catalogs) |
| Tooling | Oxlint + Oxfmt |

---

## Architecture

This is a pnpm + Turborepo monorepo with two apps that share a set of typed packages.

```
template-cloudflare/
├── apps/
│   ├── web/          # TanStack Start full-stack app  -> deployed as a Cloudflare Worker
│   └── native/       # Expo / React Native mobile app
├── packages/
│   ├── api/          # oRPC routers + context (business logic)
│   ├── auth/         # Better-Auth configuration
│   ├── db/           # Drizzle schema, migrations & Neon client
│   ├── ui/           # Shared shadcn/ui components, hooks & styles (web)
│   ├── storage/      # files-sdk v2 factory (R2) + validation & soft-delete plugins
│   ├── env/          # Typed environment access (web / server / native)
│   └── config/       # Shared TS / tooling config
└── .github/workflows # CI/CD (preview, prod, emergency shutdown)
```

How the pieces connect:

- **`packages/api`** defines the oRPC router. The **web app** mounts it at `/api/rpc`
  (and Better-Auth at `/api/auth`). The **mobile app** consumes the same router *as a
  type* over HTTP, pointing at the deployed web URL.
- **`packages/db`** (Drizzle + Neon) and **`packages/auth`** (Better-Auth) run
  **inside the Worker**. They read configuration from `cloudflare:workers` bindings
  via **`packages/env/server`** — never from `process.env`.
- Because the API and the frontend live in the **same Worker**, they share an origin.
  Better-Auth **derives its base URL and trusted origins from each request**
  (`packages/auth`), so the app works on whatever URL it is deployed to —
  `workers.dev`, a PR preview, or a custom domain — with **no URL configuration**.
  `BETTER_AUTH_URL` / `CORS_ORIGIN` exist only as optional overrides.

> **Deployment model:** one TanStack Start app → one Cloudflare Worker. Per-environment
> isolation (production vs. each PR preview) is achieved by deploying the **same Worker
> under a different name**, not by separate projects.
>
> **Zero URL config:** you never need to know the deployed URL ahead of time. The Worker
> learns its own URL at runtime, and CI reads the deployed URL back from Wrangler — so the
> first deploy of a brand-new project just works.

---

## File storage (files-sdk v2)

File storage is built on **[files-sdk](https://files-sdk.dev) v2** — a portable file
layer with one `Files` API over 40+ backends, an HTTP gateway, a browser client and a
React UI kit. This template wires it to **Cloudflare R2** (through the `r2()` adapter in
HTTP mode, so it behaves identically in Node during dev and on Workers in prod).

### How it fits together

```
Browser (useFiles / UI components)
   │  HTTP
   ▼
/api/files   ← gateway: createFilesRouter (apps/web/src/routes/api/files/$.ts)
   │            deny-by-default authorize → { keyPrefix: `users/<userId>/` }
   ▼
createStorage()  ← packages/storage: Files(s3 → R2) + plugins
   │
   ▼
Cloudflare R2
```

- **`packages/storage`** is the only place that knows about files-sdk and the adapter.
  `createStorage()` composes the `Files` instance with the **`softDelete()`** plugin —
  deletes move to `.trash/` instead of being erased, powering the trash-bin UI
  (`trashed` / `restore` / `purge`). It also installs `@aws-sdk/lib-storage` so the
  gateway can stream/multipart proxy uploads with progress.

  > **Why no `validation()` plugin?** `validation()` throws on `signedUploadUrl()` by
  > design (the client uploads directly, bypassing the plugin). The UI showcases **both**
  > the proxy upload and the signed-URL direct upload, so a validation plugin would
  > hard-break the direct path. Size is enforced at the edge instead: the gateway's
  > `maxUploadSize` caps proxy uploads, and the composer filters by `maxSize` client-side
  > before requesting a signed URL (R2's presigned PUT has no server-enforced size limit —
  > it doesn't implement the S3 POST-policy API). Re-add `validation()` if you only ever use
  > proxy uploads and want SDK-layer MIME enforcement.
  >
  > **Why no `versioning()`?** In files-sdk@2.0.0 `versioning()` and `softDelete()` both
  > register a `restore` extension and the gateway routes both restores through the same
  > `.restore()` call, so composing them throws `extension "restore" collides`. Swap one
  > for the other as your project needs.

- **Two upload paths** — both selectable in the composer, with an inline description:
  - **Proxy (gateway)** — the browser sends bytes to `/api/files`; the Worker streams them
    to R2. The file passes through the Worker.
  - **Signed URL (direct)** — the gateway only mints a presigned `PUT` (via the `r2()`
    adapter — R2 has no presigned POST); the browser uploads **straight to R2**. The file
    never touches the Worker.

  | | Proxy (gateway) | Signed URL (direct) |
  | --- | --- | --- |
  | Path | browser → Worker → R2 | browser → R2 |
  | Worker bandwidth/CPU | used (streams the body) | not used (only signs) |
  | Bucket CORS | not needed | **required** (browser → R2) |
  | Large files | bound by Worker limits | best (offloaded, multipart) |
  | Size/type limits | gateway `maxUploadSize` | client-side filter (R2 PUT is unbounded server-side) |
  | SDK plugin validation | possible (re-add `validation()`) | bypassed by design |
  | Works out of the box | ✅ yes | needs CORS first |
  | Best for | small/medium files, simplest setup | large files, offloading the Worker |

  The signed path needs **R2 bucket CORS** allowing your origin. A versioned example lives
  at [`apps/web/r2-cors.json`](apps/web/r2-cors.json) (edit `allowed.origins`); apply it with:

  ```bash
  # set CORS on your bucket (matches STORAGE_BUCKET)
  pnpm --filter web r2:cors <your-bucket-name>
  # or directly:
  wrangler r2 bucket cors set <your-bucket-name> --file apps/web/r2-cors.json
  ```

  Without CORS the browser blocks the direct upload (the composer surfaces the error); the
  proxy path always works.

  > **Origins must match exactly, port included.** The dev server is pinned to
  > `http://localhost:3001` (`server.strictPort` in `vite.config.ts`), and the example
  > allows `localhost:3000–3005` for convenience. After deploying, add your real origin
  > (e.g. `https://your-app.example.com`) and re-run the command. CORS changes are near-
  > instant; if it still fails, confirm the rules with `wrangler r2 bucket cors list <bucket>`.

- **The gateway** (`apps/web/src/routes/api/files/$.ts`) mounts `createFilesRouter` as a
  web-native (`Request` → `Response`) handler. It is **deny-by-default**: with no valid
  Better-Auth session it returns `401`; otherwise every key is silently scoped to
  `users/<userId>/`. A client asking for `download("a.png")` actually reads
  `users/<id>/a.png` — escaping the namespace is impossible because the prefix is applied
  server-side. `allowedOrigins` adds a CSRF check on state-changing verbs.
- **The client** uses the files-sdk React hooks (`useFiles`, `useList`, `useFile`,
  `useSearch`) against `/api/files`. R2 is the source of truth — there is no separate
  database table for file metadata; listing is per-user by prefix.

### Server features (the v2 launch set)

| Feature | Where |
| --- | --- |
| **HTTP gateway** — one endpoint for upload / download / list / url / copy / move / delete / capabilities / signed upload URLs | `createFilesRouter` from `files-sdk/api` |
| **Deny-by-default auth** — per-request `authorize` returning a `keyPrefix` (+ `maxExpiresIn`, `disposition`, `filterKeys`, `maxResults`) | gateway `authorize` |
| **Per-user isolation** — server-enforced key prefix, no cross-tenant access | `{ keyPrefix: users/<id>/ }` |
| **CSRF / origin checks** — `allowedOrigins` on mutations | gateway config |
| **Soft delete / trash** — restore or purge deleted files | `softDelete()` plugin |
| **Proxy & direct uploads** — stream through the Worker, or presigned direct-to-R2 | `upload()` / `signedUploadUrl()` |
| **Signed URLs** — short-lived download links & presigned PUT uploads (direct to R2) | `url()` / `signedUploadUrl()` |
| **Validation** — size + MIME allowlist at the SDK layer (opt-in; see note above) | `validation()` plugin |
| **Versioning** — snapshot + restore previous versions (opt-in; see note above) | `versioning()` plugin |
| **Bulk & streaming** — array forms, `listAll()`, Range/206 proxy downloads | core `Files` API |
| **Edge-ready** — Web-native handler runs on Workers and Node unchanged | `router.handle(req)` |

### React UI components

The files-sdk **shadcn registry** components are vendored into
`apps/web/src/components/files-sdk/` (imports rewritten to this repo's
`@template-cloudflare/ui` primitives — they work against the app's Base UI components, not
just Radix). They are wired to a single shared `useFiles()` instance on the Files page
(`apps/web/src/routes/_auth/files.tsx`):

| Component | Purpose |
| --- | --- |
| `Dropzone` (+ `DropzoneEmptyState` / `DropzoneContent`) | drag-and-drop / click upload |
| `UploadProgress` | live progress from the hook's ambient state |
| `MultipartUploader` | parallel multipart uploads |
| `FileList` | flat list with download / delete |
| `FileBrowser` | folder navigation + breadcrumbs |
| `FileSearch` | streamed `search()` with match modes |
| `FilePreview` | inline image / PDF / text preview |
| `FileActions` | `⋯` menu: download, copy, rename, move, delete |
| `ShareDialog` | mint a signed download / upload link with an expiry |
| `TrashBin` | restore or permanently purge trashed files |
| `CapabilitiesBadges` | what the active adapter supports |

> `VersionHistory` ships in the files-sdk registry too, but is not wired here because
> `versioning()` is disabled (see the note above). Re-add it if you enable the plugin.

> The component copy ships in English only; the page chrome (titles, tabs) is localized via
> `packages/intl`.

To update or add components later, pull from the registry:

```bash
# the registry lives at https://files-sdk.dev/r/<name>.json
pnpm --filter @template-cloudflare/ui add-ui-components <shadcn-primitive>   # e.g. dialog, dropdown-menu
```

### Other files-sdk features worth knowing (not enabled by default)

files-sdk v2 ships many opt-in capability modules — handy directions for this template:

- **40+ providers** — swap R2 for S3, GCS, Azure, Supabase, Vercel Blob, UploadThing,
  Backblaze, Dropbox, etc. by changing only `createStorage()` (`files-sdk/providers`).
- **`encryption()`** — client-side envelope encryption at rest.
- **`compression()`** — transparent gzip/brotli on store/fetch.
- **`dedup()`** — content-addressed de-duplication.
- **`usage()`** — per-user/group byte & operation accounting for quotas & billing.
- **`audit()` / `tracing()`** — action logs and OpenTelemetry spans.
- **`signed-url-policy()`** — fine-grained signed-URL constraints.
- **AI helpers** (`files-sdk/ai-sdk`, `/openai`, `/claude`) — expose storage as tools to
  agents.
- **CLI + MCP server** — the `files` command (JSON output, stdin/stdout streaming) and a
  built-in MCP server with matching SDK semantics.

See the [files-sdk overview](https://files-sdk.dev/overview) and
[React UI docs](https://files-sdk.dev/ui/client/react) for the full catalog.

---

## Prerequisites

- **Node.js ≥ 22** and **pnpm ≥ 10** (`corepack enable` recommended)
- A **PostgreSQL** database — [Neon](https://neon.tech) is the default (serverless,
  works great on Workers). Any Postgres reachable over the internet works.
- A **Cloudflare account** (for deploying)
- For mobile: the **Expo Go** app, or a dev build (see `apps/native`)

---

## Getting started

### Fast path — `pnpm setup` (recommended after "Use this template")

One interactive wizard does steps 1–3 for you:

```bash
pnpm install
pnpm setup
```

It will:

1. **Rename the project** — replaces every `template-cloudflare` occurrence
   (Cloudflare Worker name, `@scope/*` packages, turbo filters, lockfile, docs),
   so your first push can never overwrite another project's Worker.
2. **Create env files** — `apps/web/.env`, `apps/web/.dev.vars` (with a generated
   `BETTER_AUTH_SECRET`) and `apps/native/.env`.
3. **Provision a dev database** — instant claimable Neon Postgres via
   [Neon Launchpad](https://neon.com/docs/reference/neon-launchpad) (no login,
   claim within 72 h), or paste your own `DATABASE_URL`.
4. **Set GitHub Actions secrets** — reads Cloudflare credentials from a
   1Password item (default `Cloudflare`, field labels = secret names:
   `CF_API_TOKEN`, `ACCOUNT_ID`, `STORAGE_*`) via the `op` CLI and pushes all
   workflow secrets with `gh secret set`. No copy-paste.

Non-interactive: `pnpm setup --name my-app --yes [--neon] [--op-item Cloudflare] [--skip-db] [--skip-secrets]`.

### Manual path

### 1. Install

```bash
pnpm install
```

### 2. Configure environment variables

Copy the example files and fill in your values:

```bash
cp apps/web/.env.example       apps/web/.env         # used by Drizzle CLI (db:*)
cp apps/web/.dev.vars.example  apps/web/.dev.vars    # used by the Worker in local dev
cp apps/native/.env.example    apps/native/.env      # mobile app
```

Why two files for the web app? See [Environment variables](#environment-variables) — in
short, **Drizzle tooling** reads `.env`, while the **Worker runtime** (`vite dev`) reads
`wrangler.jsonc` `vars` + `.dev.vars`.

### 3. Set up the database

With `DATABASE_URL` set in `apps/web/.env`, push the Drizzle schema:

```bash
pnpm run db:push
```

### 4. Run

```bash
pnpm run dev          # web + native together
# or individually:
pnpm run dev:web      # web only  -> http://localhost:3001
pnpm run dev:native   # Expo dev server
```

Open <http://localhost:3001> for the web app. Scan the Expo QR code with Expo Go for mobile.

---

## Environment variables

### Web (`apps/web`)

The web app runs inside the **Workers runtime** (`workerd`) in dev, build and production.
The auth URL is derived from the request, not configured; the only required secrets are the
database URL, the auth secret and your R2 credentials.

| Variable | Required? | Where in **local dev** | Where in **CI / prod** | Used by |
| --- | --- | --- | --- | --- |
| `DATABASE_URL` | **yes** (secret) | `.dev.vars` (Worker) + `.env` (Drizzle CLI) | GitHub secret → `wrangler-action` | Drizzle / Neon |
| `BETTER_AUTH_SECRET` | **yes** (secret) | `.dev.vars` | GitHub secret → `wrangler-action` | Better-Auth |
| `STORAGE_BUCKET` | **yes** | `.dev.vars` | GitHub secret → `wrangler-action` | files-sdk (R2 bucket name) |
| `STORAGE_ENDPOINT` | **yes** | `.dev.vars` | GitHub secret → `wrangler-action` | files-sdk (R2 S3 endpoint, e.g. `https://<account>.r2.cloudflarestorage.com`) |
| `STORAGE_ACCESS_KEY_ID` | **yes** (secret) | `.dev.vars` | GitHub secret → `wrangler-action` | files-sdk (R2 access key) |
| `STORAGE_SECRET_ACCESS_KEY` | **yes** (secret) | `.dev.vars` | GitHub secret → `wrangler-action` | files-sdk (R2 secret key) |
| `STORAGE_REGION` | optional (default `auto`) | `.dev.vars` | — | files-sdk (S3 region) |
| `STORAGE_PUBLIC_BASE_URL` | optional | `.dev.vars` | — | files-sdk (public base URL for public objects) |
| `BETTER_AUTH_URL` | optional override | — | — | Better-Auth (pin a fixed base URL) |
| `CORS_ORIGIN` | optional override | — | — | Better-Auth (extra trusted origin) |

- **`.dev.vars`**: local-only secrets for the Worker runtime (git-ignored).
- **`.env`**: read by `drizzle-kit` (the `db:*` scripts) for `DATABASE_URL`. Not used by
  the Worker.
- **`BETTER_AUTH_URL` / `CORS_ORIGIN`**: leave them unset. Better-Auth derives the base
  URL and trusted origins from each incoming request (`packages/auth`). Add them (as a
  `vars` block in `wrangler.jsonc`, or `--var` at deploy) only if you must pin a fixed URL
  or trust an additional cross-origin frontend.

To regenerate the binding TypeScript types from `wrangler.jsonc`:

```bash
pnpm --filter web cf-typegen   # runs `wrangler types`
```

### Mobile (`apps/native`)

| Variable | Description |
| --- | --- |
| `EXPO_PUBLIC_SERVER_URL` | Base URL of the web/API server (e.g. `http://localhost:3001` in dev, your deployed Worker URL in prod). The mobile app calls `${EXPO_PUBLIC_SERVER_URL}/api/rpc` and `/api/auth`. |

---

## Deployment

The web app deploys to **Cloudflare Workers** as a single full-stack Worker. The build is
produced by `@cloudflare/vite-plugin` and shipped with `wrangler deploy`.

There are two ways to deploy — pick one:

- **Recommended — automated via GitHub Actions.** Push to `main` ships production; every
  PR gets its own throwaway preview. **One-time setup: add 4 GitHub secrets** (below). No
  variables, no URL config.
- **Manual — from your machine.** `wrangler login` + `pnpm run deploy`.

**What you need either way:** a Cloudflare account, a Postgres database (`DATABASE_URL`),
and a Better-Auth secret (`BETTER_AUTH_SECRET`). That's it — the app figures out its own
URL at runtime, so there is nothing per-environment to configure.

### Worker config

`apps/web/wrangler.jsonc` is the source of truth:

```jsonc
{
  "name": "template-cloudflare-web",            // <- the production Worker name
  "compatibility_date": "2026-06-06",
  "compatibility_flags": ["nodejs_compat"],
  "main": "@tanstack/react-start/server-entry"
  // No "vars" needed — the app derives its own URL from each request.
}
```

### Deploy from your machine

```bash
# Authenticate once (interactive):
pnpm --filter web exec wrangler login

# Build + deploy production:
pnpm run deploy        # == turbo -F web deploy == vite build && wrangler deploy
```

Wrangler prints the deployed URL (e.g. `https://template-cloudflare-web.<your-subdomain>.workers.dev`,
or your custom domain — see [Custom domains](#custom-domains)). You don't need to know it in
advance: the app derives its own base URL at runtime.

> Upload the two secrets to the Worker once:
> `pnpm --filter web exec wrangler secret put DATABASE_URL` and
> `pnpm --filter web exec wrangler secret put BETTER_AUTH_SECRET`.
> (CI does this automatically via `wrangler-action`.)

---

## CI/CD (GitHub Actions)

Three workflows live in `.github/workflows/`:

| Workflow | Trigger | What it does |
| --- | --- | --- |
| **`pr-preview.yml`** | Pull request opened / updated / closed | Builds and deploys an **isolated preview Worker** per PR (`template-cloudflare-web-pr-<N>`), comments the preview URL on the PR, and **deletes** the Worker when the PR closes. |
| **`deploy-prod.yml`** | Push to `main` | Builds and deploys **production** (`template-cloudflare-web`). Uses a `production` GitHub Environment so you can add approval gates. |
| **`emergency-shutdown.yml`** | Manual (`workflow_dispatch`) | Reversible kill-switch: disables/enables the production Worker's `workers.dev` routing via the Cloudflare API (zero requests billed while down). |

> ✅ This pipeline is exercised end-to-end on every PR. To enable it on a fresh clone of
> the template, do steps 1–2 once.

### 1. Create a Cloudflare API token

Cloudflare dashboard → **My Profile → API Tokens → Create Token → Custom token**. Use the
**"Edit Cloudflare Workers"** template — it grants everything the workflows do (deploy,
upload assets + secrets, delete the preview Worker, toggle the workers.dev subdomain).

Minimum scopes if you build it by hand:

| Type | Permission | Access |
| --- | --- | --- |
| Account | Workers Scripts | Edit |
| Account | Account Settings | Read |
| User | User Details, Memberships | Read |

Scope **Account Resources** to the single account you deploy to. Copy the token, then grab
your **Account ID** (Workers & Pages → right sidebar).

### 2. Add GitHub repository secrets

Repo → **Settings → Secrets and variables → Actions**:

**Secrets** (`Secrets` tab):

| Secret | Value |
| --- | --- |
| `CF_API_TOKEN` | the token from step 1 |
| `ACCOUNT_ID` | your Cloudflare account ID |
| `DATABASE_URL` | Postgres connection string |
| `BETTER_AUTH_SECRET` | a long random string (`openssl rand -base64 32`) |

**Variables:** none required. The deployed URL is read back from Wrangler, and the app
derives its own base URL at runtime — so there's nothing else to configure.

> The workflows reference these exact secret names (`CF_API_TOKEN`, `ACCOUNT_ID`,
> `DATABASE_URL`, `BETTER_AUTH_SECRET`). If you rename a secret, update the
> `.github/workflows/*.yml` references to match.
>
> Tip: scope `DATABASE_URL` / `BETTER_AUTH_SECRET` per **GitHub Environment**
> (`preview` vs `production`) if you want previews to use a separate database.

### 3. The deploy lifecycle

```
open PR ─────────────► preview Worker  template-cloudflare-web-pr-<N>  (own URL, commented on PR)
push to PR ──────────► preview redeploys (older in-progress runs cancelled)
merge / close PR ────► preview Worker DELETED automatically
merge to main ───────► production deploy  template-cloudflare-web
```

- **Open a PR** → `pr-preview` builds + deploys `template-cloudflare-web-pr-<N>` and
  comments the preview URL (read from Wrangler's deploy output — no subdomain config).
- **Push more commits** → the preview redeploys; older in-progress runs are cancelled.
- **Merge or close the PR** → the `cleanup` job deletes `template-cloudflare-web-pr-<N>`.
  A safety guard refuses to delete anything that doesn't match the `-pr-<N>` pattern, so
  production can never be removed by accident.
- **Merge to `main`** → `deploy-prod` ships production to `template-cloudflare-web`.

> Previews and production are **separate Workers** (same code, different name), so a PR can
> never affect production traffic.

### Emergency shutdown

Actions → **Emergency shutdown** → Run workflow → choose `shutdown` (or `restore`) and
type `yes` to confirm. This toggles the production Worker's public `workers.dev` routing;
the script stays deployed and comes back instantly on `restore`.

> If you serve production from a **custom domain/route**, the `workers.dev` toggle won't
> fully block traffic — disable the route or add a WAF rule instead.

### Custom domains

To serve production from your own domain, add a route to `apps/web/wrangler.jsonc`:

```jsonc
"routes": [{ "pattern": "app.example.com", "custom_domain": true }]
```

No other change needed — the app still derives its base URL from the request, so it picks
up the custom domain automatically.

---

## UI customization (web)

Web apps share shadcn/ui primitives through `packages/ui`:

- Design tokens & global styles: `packages/ui/src/styles/globals.css`
- Shared primitives: `packages/ui/src/components/*`
- shadcn aliases: `packages/ui/components.json` and `apps/web/components.json`

Add more shared primitives:

```bash
npx shadcn@latest add accordion dialog popover sheet table -c packages/ui
```

Import them:

```tsx
import { Button } from "@template-cloudflare/ui/components/button";
```

For app-only blocks, run the shadcn CLI from `apps/web` instead.

---

## Available scripts

Run from the repo root:

| Script | Description |
| --- | --- |
| `pnpm run dev` | Start web + native in dev |
| `pnpm run dev:web` | Start the web app only (<http://localhost:3001>) |
| `pnpm run dev:native` | Start the Expo dev server |
| `pnpm run build` | Build all apps |
| `pnpm run deploy` | Build + deploy the web app to Cloudflare (`turbo -F web deploy`) |
| `pnpm run db:push` | Push the Drizzle schema to the database |
| `pnpm run db:generate` | Generate SQL migrations from the schema |
| `pnpm run db:migrate` | Run migrations |
| `pnpm run db:studio` | Open Drizzle Studio |
| `pnpm run check` | Run Oxlint + Oxfmt (fix) |
| `pnpm --filter web cf-typegen` | Generate Worker binding types from `wrangler.jsonc` |

---

## Using this template

After cloning, rename the project to your own:

1. **Worker name** — `apps/web/wrangler.jsonc` → `name` (this becomes your prod Worker
   name and the base of every preview/prod URL).
2. **Workflows** — replace `template-cloudflare-web` in `.github/workflows/*.yml`
   (preview/prod Worker names and the `emergency-shutdown` target).
3. **Package scope** *(optional)* — the `@template-cloudflare/*` workspace scope across
   `package.json` files and imports.
4. **Mobile scheme** *(optional)* — the `template-cloudflare://` auth scheme in
   `packages/auth/src/index.ts` and `apps/native/app.json`.
5. Set up the [GitHub secrets](#2-add-github-repository-secrets) and push to `main`.

---

## Formatting & linting

```bash
pnpm run check     # Oxlint + Oxfmt (auto-fix)
```

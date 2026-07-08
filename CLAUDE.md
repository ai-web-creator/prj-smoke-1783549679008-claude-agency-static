# template-agency-static — Agent instructions

This repository is one of the generated-site templates for `ai-web-creator`.

## Purpose

Default generated landing page template. Must become static and DB-free for Coolify.

## Source and ownership

This repo was created inside the `ai-web-creator` organization from the legacy/original template as a starting point. The original source repository must remain untouched. All self-hosted adaptation work happens here.

## Hard constraints

- Do not require Neon in the self-hosted/default path.
- Do not require Cloudflare Worker/Pages/R2 in the self-hosted/default path.
- Target Coolify for generated-site deployment.
- Use MinIO/S3-compatible storage when object storage is needed.
- Use standard PostgreSQL (`pg` / `drizzle-orm/node-postgres`) when a database is needed.
- Keep secrets out of git, prompts, task files, screenshots, logs, and examples.
- Make the template consumable by the IT `builder-worker` containerized CLI system.

## Template metadata

```text
runtime: static/prerendered
requiresDatabase: no
deployTarget: Coolify
builderConsumer: it/services/builder-worker
```

## Builder-worker expectations

The IT builder worker should be able to scaffold this template, write a project-specific `task.md`, run install/build/check commands, render locally for screenshot/QA, and deploy through Coolify.

The generated project must eventually support a completion contract like:

```json
{
  "status": "ok",
  "repositoryUrl": "https://github.com/...",
  "deploymentUrl": "https://...",
  "liveUrl": "https://..."
}
```

## Current state

This is an initial bootstrap. Some copied files may still mention the original Cloudflare/Neon deployment path. Treat those as legacy references until follow-up PRs adapt the runtime.


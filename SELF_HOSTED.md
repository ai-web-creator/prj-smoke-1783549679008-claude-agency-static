# Self-hosted adaptation plan

This template repo now belongs to `ai-web-creator` and must be adapted for generated-site deployment through Coolify.

## Template

```text
repo: ai-web-creator/template-agency-static
runtime: static/prerendered
requiresDatabase: no
defaultDeployTarget: Coolify
```

## Non-goals

- Do not modify the original source template repository.
- Do not keep Neon as the required/default production database.
- Do not keep Cloudflare Worker/Pages/R2 as the required/default production platform.
- Do not require Hermes Agent for generated-site builds.

## Required follow-up work

- [ ] Rename package/template identifiers away from legacy names where needed.
- [ ] Replace deployment docs with Coolify-first instructions.
- [ ] Define exact build command, output directory, and runtime port/strategy.
- [ ] Add/adjust Dockerfile or Coolify/Nixpacks config.
- [ ] Ensure the IT builder-worker can scaffold and customize the template.
- [ ] Add a local build smoke test.
- [ ] Add generated-site `RESULT.json` expectations to builder docs.

## Coolify target

Static templates should build to a deterministic output directory and be served by Coolify as static/Nginx or equivalent.

Node/full-stack templates should expose `PORT=3000` and run as a normal containerized Node app.

## Storage/DB rules

- DB-free templates must not provision or require a database.
- DB-backed templates must use standard PostgreSQL on Coolify.
- Storage must use MinIO/S3-compatible configuration when needed.


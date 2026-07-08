# /goal — generated-site builder task

Create the first real generated landing-page scaffold for this build run.

## Inputs

- Do not explore the repository. Use the explicit edits below.
- The target file is `apps/web/src/routes/index.tsx`.
- Available frontend/landing-page skills are present in `.agents/skills/` for future richer passes; this smoke goal only proves the containerized agent flow.

## Required output

- Keep changes minimal and safe.
- In `apps/web/src/routes/index.tsx`, replace `const BRAND = "Studio";` with `const BRAND = "PRJ-SMOKE-1783549679008";`.
- In `apps/web/src/routes/index.tsx`, replace `A landing page that feels made for you` with `A generated landing page for PRJ-SMOKE-1783549679008`.
- Create or update `.it-builder/CLAUDE_BUILD_SUMMARY.md` with a short summary of changed files and rationale.
- Do not deploy; the worker handles validation and deployment steps.
- Do not read or print secrets, env vars, auth files, tokens, or credentials.
- Complete within the 3-turn Claude Code budget: read the goal/context, make the edits, write the summary, then stop.

## Build metadata

- Project ref: PRJ-SMOKE-1783549679008
- Template key: agency-static
- Run id: claude-prj-smoke-1783549679008-1

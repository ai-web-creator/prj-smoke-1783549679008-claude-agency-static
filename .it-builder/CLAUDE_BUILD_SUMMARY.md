# Claude Build Summary

- Project ref: PRJ-SMOKE-1783549679008
- Template key: agency-static
- Run id: claude-prj-smoke-1783549679008-1

## Changed files

- `apps/web/src/routes/index.tsx`
  - Replaced `const BRAND = "Studio";` with `const BRAND = "PRJ-SMOKE-1783549679008";` so the header/footer brand reflects this project.
  - Replaced the hero heading `A landing page that feels made for you` with `A generated landing page for PRJ-SMOKE-1783549679008` to identify this generated scaffold.

## Rationale

These are the two explicit, minimal edits requested in `.it-builder/GOAL.md` to prove the containerized agent flow for this smoke build run. No other files were explored or modified, no secrets were read or printed, and no deployment was performed — deployment/validation is left to the worker.

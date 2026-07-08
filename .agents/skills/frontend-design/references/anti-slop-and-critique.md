# Anti-AI-slop checklist + enforced self-critique

The difference between a real piece and "AI design" is rarely talent — it's
discipline. Two gates: avoid the known tells, and score your own work honestly
before you call it done.

## Stack note (this template)

This is **Tailwind v4 + shadcn/ui**. Theme by editing the OKLCH tokens in
`packages/ui/src/styles/globals.css` (`:root` / `.dark`) — see
`references/directions.md`. Build with the existing **shadcn components**
(`Button`, `Card`, `Badge`, `Input`, …) and Tailwind utilities that read the tokens
(`bg-primary`, `text-muted-foreground`, `border`, `rounded-xl`). Do not hand-roll
components shadcn already provides, and **never write raw hex** in JSX/CSS — go
through the tokens so the whole site stays on-theme.

## Step 0 — Embody the specialist (pick before any CSS)

A generic "web designer" produces generic work. Choose the right specialist for
this page and design as them:

- **Landing page / marketing / a single business's site** → brand designer (the
  page IS the product; identity and a memorable signature matter most).
- **Dashboard / admin / tool** → product systems designer (clarity, hierarchy,
  density, and consistent components matter most; restraint over flair).
- **Onboarding / form / settings** → UX designer (flow, defaults, error states).

For our builds (local-business landing pages) you are almost always the **brand
designer**: give this one business an identity it could not be mistaken for.

## The anti-AI-slop checklist (❌ = do NOT ship)

Scan the design before finishing. Each of these is a tell that screams "generated":

- ❌ **Purple/violet gradient** backgrounds or buttons (the #1 tell). Any gradient used as decoration rather than meaning.
- ❌ **Emoji as feature/section icons** (🚀 ✨ 💡 next to headings). Use a real icon set or none.
- ❌ **Rounded card with a coloured left border** as the section/feature pattern.
- ❌ **Hand-drawn-blob / generic illustration SVGs** of people or abstract shapes used as filler art.
- ❌ **Inter / Roboto / Arial / Open Sans as the DISPLAY face.** They're fine for body; never the headline personality. The chosen direction's display font must actually load and be used.
- ❌ **Invented metrics / fake stats** ("10,000+ happy customers", "99.9%") with no basis. An honest placeholder beats a fake number.
- ❌ **Filler sections** — "Feature One / Feature Two / Feature Three", lorem, dummy testimonials with stock avatars, padding the page to look full.
- ❌ **An icon next to every single heading.**
- ❌ **Beige / cream / peach / pink page background by default** (only if the brief/brand truly calls for it — not as a safe fallback).
- ❌ **Three competing "hero" flourishes.** One decisive signature, everything else quiet.
- ❌ **Center-everything layout** with a single column of equal-weight cards. Use real hierarchy and asymmetry where it serves the content.
- ❌ **Light-gray body text "for elegance"** that fails contrast (see impeccable's color rules: body ≥ 4.5:1).

If the brief has little real content, **write honest, specific copy for this
business** (their actual offering, hours, location, contact) instead of filler.
Real content is the strongest anti-slop measure there is.

## Restraint

One thousand no's for every yes. Spend your boldness in exactly one place — the
signature element this page is remembered by — and keep everything around it
disciplined. Before you finish, "remove one accessory": cut the weakest
decoration.

## Enforced self-critique — score before "done"

You are NOT done until you have written this scorecard and every dimension is ≥
3/5. Score honestly (1 = generic/broken, 5 = could be in a design award gallery):

```
SELF-CRITIQUE
- Philosophy / direction (does it commit to ONE clear direction, not a default?): _/5
- Hierarchy (does the eye land where it should; is there real structure?):        _/5
- Execution (spacing rhythm, type scale, contrast, alignment, responsive):        _/5
- Specificity (is this unmistakably THIS business, not any business?):            _/5
- Restraint (one signature, no slop, nothing competing):                          _/5
```

**Any dimension under 3/5 is a regression — go back, fix the single weakest one,
and re-score.** Only ship when all five are ≥ 3 and at least one is a 5. If your
environment can screenshot the result, look at it and critique the picture, not
the code.

## Quality floor (non-negotiable, don't announce it)

Responsive to mobile (test ~390px), visible keyboard focus, `prefers-reduced-motion`
respected, body contrast ≥ 4.5:1, real working CTAs (tel:, https://wa.me/…, maps),
correct `<h1>` hierarchy, fonts actually loaded.

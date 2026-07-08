# Direction Library — pick one, theme shadcn with it

This template is **Tailwind v4 + shadcn/ui**. You do NOT write raw CSS or invent
custom variables. You **re-theme shadcn's tokens** and build with shadcn components
+ Tailwind utilities (`bg-background`, `text-foreground`, `bg-primary`, `border`,
`rounded-lg`, …). The token contract lives in **`packages/ui/src/styles/globals.css`**
inside the `:root { … }` block (and `.dark { … }` for dark mode).

A vague brief is where generic AI design comes from. Instead of nudging the default
near-black/white shadcn theme, **pick ONE named direction below that fits the
business and paste its token values into the `:root` block of
`packages/ui/src/styles/globals.css`**, then set the fonts. Build pages with shadcn
components (`Button`, `Card`, `Badge`, …) and Tailwind classes that read these
tokens — so the whole site inherits the direction automatically.

How to choose: match the business to a direction by feel. A café and a fine-dining
restaurant are different directions even though both are "gastro". When the brief
or brand pins a look, that wins. If the customer has a logo/brand colour, map it
onto `--primary` and keep the direction's structure.

### How to apply a direction
1. In `packages/ui/src/styles/globals.css`, replace the values in `:root` with the
   direction's token block below (keep the same token *names* — shadcn + the
   `@theme inline` map depend on them). Update `.dark` analogously, or for a
   dark-first direction make `:root` itself the dark values.
2. Set the fonts: change `--font-sans` and add a heading face. Either add a
   `@fontsource-variable/<font>` import at the top of globals.css (preferred, it's
   already how Inter is loaded) **or** a Google Fonts `@import`. Then set
   `--font-sans` (body) and `--font-heading` (display). The `@theme` already wires
   `--font-heading: var(--font-sans)` — point it at the display face. Apply the
   heading font to `h1–h3` (e.g. a `font-heading` utility or a base layer rule).
3. Build with shadcn components + Tailwind utilities only. **No raw hex in JSX/CSS**
   — everything references the tokens (`bg-primary`, `text-muted-foreground`, …).

Each direction lists: **when to use · references · fonts · the `:root` token block
(shadcn names, OKLCH) · posture.**

---

## 1. `warm-hospitality` — cafés, bakeries, family restaurants, delis
- **References:** Blue Bottle, Sightglass, Tartine, a neighbourhood trattoria.
- **Fonts:** display **Newsreader** (serif) for headings, body **Inter**. Add `@fontsource-variable/newsreader`; `--font-heading: 'Newsreader Variable', serif`.
- **`:root` (light):**
```css
--background: oklch(0.97 0.012 70);
--foreground: oklch(0.25 0.02 50);
--card: oklch(0.99 0.008 70);
--card-foreground: oklch(0.25 0.02 50);
--popover: oklch(0.99 0.008 70);
--popover-foreground: oklch(0.25 0.02 50);
--primary: oklch(0.58 0.16 40);          /* terracotta CTA */
--primary-foreground: oklch(0.98 0.01 70);
--secondary: oklch(0.94 0.015 70);
--secondary-foreground: oklch(0.25 0.02 50);
--muted: oklch(0.94 0.012 70);
--muted-foreground: oklch(0.50 0.03 50);
--accent: oklch(0.93 0.02 60);           /* subtle hover bg */
--accent-foreground: oklch(0.25 0.02 50);
--border: oklch(0.90 0.015 70);
--input: oklch(0.90 0.015 70);
--ring: oklch(0.58 0.16 40);
--radius: 0.75rem;
```
- **Posture:** appetising hero (photo or serif headline); rounded-but-restrained (10–14px); body line-height 1.6; one terracotta CTA repeated; warm shadows, never harsh black.

## 2. `bold-street` — döner, imbiss, burgers, pizza, street food (dark-first)
- **References:** MrBeast Burger, a great döner/taquería brand, sneaker-drop pages.
- **Fonts:** display **Anton** or **Archivo** 800 (condensed, shouty), body **Inter** 500.
- **`:root` (make it dark-first):**
```css
--background: oklch(0.16 0.02 270);
--foreground: oklch(0.97 0.01 90);
--card: oklch(0.21 0.02 270);
--card-foreground: oklch(0.97 0.01 90);
--popover: oklch(0.21 0.02 270);
--popover-foreground: oklch(0.97 0.01 90);
--primary: oklch(0.74 0.19 50);          /* hot amber */
--primary-foreground: oklch(0.16 0.02 270);
--secondary: oklch(0.26 0.02 270);
--secondary-foreground: oklch(0.97 0.01 90);
--muted: oklch(0.26 0.02 270);
--muted-foreground: oklch(0.72 0.02 90);
--accent: oklch(0.66 0.21 25);           /* chilli red highlight */
--accent-foreground: oklch(0.97 0.01 90);
--border: oklch(0.32 0.02 270);
--input: oklch(0.32 0.02 270);
--ring: oklch(0.74 0.19 50);
--radius: 0.5rem;
```
- **Posture:** display clamp ~6rem, letter-spacing −0.03em; colour-blocked sections; sticky "Bestellen / WhatsApp" bar; price chips; punchy hover scale, not ambient motion.

## 3. `premium-local` — fine dining, beauty/aesthetics, jewellers, high-end
- **References:** Aesop, Le Bernardin, a Michelin restaurant, a high-end salon.
- **Fonts:** display **Cormorant Garamond** (sparingly), body **Inter** or **Spectral**.
- **`:root` (light, high-contrast, near-monochrome):**
```css
--background: oklch(0.985 0.004 100);
--foreground: oklch(0.18 0.01 100);
--card: oklch(1 0 0);
--card-foreground: oklch(0.18 0.01 100);
--popover: oklch(1 0 0);
--popover-foreground: oklch(0.18 0.01 100);
--primary: oklch(0.42 0.05 150);         /* deep muted green/bronze */
--primary-foreground: oklch(0.98 0.004 100);
--secondary: oklch(0.96 0.004 100);
--secondary-foreground: oklch(0.18 0.01 100);
--muted: oklch(0.96 0.004 100);
--muted-foreground: oklch(0.46 0.01 100);
--accent: oklch(0.95 0.006 120);
--accent-foreground: oklch(0.18 0.01 100);
--border: oklch(0.91 0.005 100);
--input: oklch(0.91 0.005 100);
--ring: oklch(0.42 0.05 150);
--radius: 0.25rem;
```
- **Posture:** lots of air (section padding ≥ 7rem); a single thin rule divider; elegant serif display at a calm size; zero gradients; one understated accent; slow subtle fades only.

## 4. `modern-minimal` — professional services, tech, automotive, agencies (dark-first)
- **References:** Linear, Vercel, Stripe, Datadog.
- **Fonts:** **Inter** display+body with weight contrast (700/400). Geometric, no serif.
- **`:root` (dark-first graphite):**
```css
--background: oklch(0.205 0.005 270);
--foreground: oklch(0.97 0.003 270);
--card: oklch(0.255 0.006 270);
--card-foreground: oklch(0.97 0.003 270);
--popover: oklch(0.255 0.006 270);
--popover-foreground: oklch(0.97 0.003 270);
--primary: oklch(0.72 0.16 250);         /* electric indigo */
--primary-foreground: oklch(0.16 0.01 270);
--secondary: oklch(0.27 0.006 270);
--secondary-foreground: oklch(0.97 0.003 270);
--muted: oklch(0.27 0.006 270);
--muted-foreground: oklch(0.70 0.006 270);
--accent: oklch(0.30 0.01 270);
--accent-foreground: oklch(0.97 0.003 270);
--border: oklch(0.32 0.006 270);
--input: oklch(0.32 0.006 270);
--ring: oklch(0.72 0.16 250);
--radius: 0.5rem;
```
- **Posture:** strict 8px grid; subtle 1px borders not shadows; accent only for primary actions; mono for data/labels; precise micro-interactions; honest specifics over hype.

## 5. `trusted-craft` — trades, handwerk, automotive repair, cleaning, moving
- **References:** a strong German Handwerk brand, Caterpillar/Dickies, a serious workshop.
- **Fonts:** display **Archivo** 700–800 or **Saira Condensed**, body **Inter**.
- **`:root` (light, sturdy):**
```css
--background: oklch(0.98 0.004 250);
--foreground: oklch(0.22 0.02 250);
--card: oklch(1 0 0);
--card-foreground: oklch(0.22 0.02 250);
--popover: oklch(1 0 0);
--popover-foreground: oklch(0.22 0.02 250);
--primary: oklch(0.62 0.17 250);         /* dependable blue */
--primary-foreground: oklch(0.99 0.004 250);
--secondary: oklch(0.95 0.01 250);
--secondary-foreground: oklch(0.22 0.02 250);
--muted: oklch(0.95 0.008 250);
--muted-foreground: oklch(0.48 0.02 250);
--accent: oklch(0.70 0.17 70);           /* hi-vis amber for one emphasis */
--accent-foreground: oklch(0.22 0.02 250);
--border: oklch(0.90 0.01 250);
--input: oklch(0.90 0.01 250);
--ring: oklch(0.62 0.17 250);
--radius: 0.375rem;
```
- **Posture:** strong section headers; a trust strip (years, certs, service area); square-ish corners (6–8px); prominent "Anrufen / Angebot anfordern" CTA; amber for ONE badge, blue for actions.

## 6. `friendly-approachable` — schools, childcare, care/pflege, family services
- **References:** Duolingo, Headspace, a good Kita/Pflege brand, Calm.
- **Fonts:** display **Bricolage Grotesque** 700 or **Nunito** 800, body **Nunito**/**Inter**.
- **`:root` (light, soft):**
```css
--background: oklch(0.98 0.012 200);
--foreground: oklch(0.28 0.03 250);
--card: oklch(1 0 0);
--card-foreground: oklch(0.28 0.03 250);
--popover: oklch(1 0 0);
--popover-foreground: oklch(0.28 0.03 250);
--primary: oklch(0.66 0.14 200);         /* friendly teal */
--primary-foreground: oklch(0.99 0.01 200);
--secondary: oklch(0.95 0.02 210);
--secondary-foreground: oklch(0.28 0.03 250);
--muted: oklch(0.95 0.015 210);
--muted-foreground: oklch(0.52 0.03 250);
--accent: oklch(0.78 0.13 80);           /* warm sunshine highlight */
--accent-foreground: oklch(0.28 0.03 250);
--border: oklch(0.91 0.02 220);
--input: oklch(0.91 0.02 220);
--ring: oklch(0.66 0.14 200);
--radius: 1rem;
```
- **Posture:** generous rounding (14–20px); soft shadows; warm plain-language copy; reassuring hero (people, not abstractions); teal for actions, sunshine for one highlight; gentle motion.

---

## Binding rules (all directions)
1. **Edit `packages/ui/src/styles/globals.css` `:root`** with the chosen token block; keep token *names*. Update `.dark` (or make `:root` dark for a dark-first direction).
2. **Load + apply the fonts** (`@fontsource-variable/<font>` import + `--font-sans`/`--font-heading`); actually use the display face on headings — don't fall back to Inter for display.
3. **Build with shadcn components + Tailwind utilities** that read the tokens (`bg-primary`, `text-foreground`, `bg-card`, `border`, `rounded-xl`). **No raw hex** in JSX/CSS.
4. **Brand overrides win:** map a real extracted brand colour onto `--primary`, keep the direction's structure/type/posture.
5. **One direction per site.** Pick, commit, execute.

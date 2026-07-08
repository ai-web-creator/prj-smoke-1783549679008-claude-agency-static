import { createFileRoute } from "@tanstack/react-router";
import { Badge } from "@template-cloudflare/ui/components/badge";
import { Button } from "@template-cloudflare/ui/components/button";
import { Card, CardContent } from "@template-cloudflare/ui/components/card";
import {
  CommandIcon,
  FolderClosedIcon,
  type LucideIcon,
  ShieldCheckIcon,
  ZapIcon,
} from "lucide-react";

import { ThemeToggle } from "@/components/theme/theme-toggle";
import { resolveRequestLocale } from "@/lib/seo/locale";
import { seo } from "@/lib/seo/seo";

export const Route = createFileRoute("/")({
  head: () => {
    const locale = resolveRequestLocale();
    return seo({
      path: "/",
      locale,
      titleKey: "SEO_HOME_TITLE",
      descriptionKey: "SEO_HOME_DESC",
    });
  },
  component: HomeComponent,
});

// Static landing template: copy lives inline so every route prerenders to plain
// HTML with no i18n/runtime store. Replace this content with the real brand,
// hero and sections for the project.
const BRAND = "PRJ-SMOKE-1783549679008";

const FEATURES: { icon: LucideIcon; title: string; desc: string }[] = [
  {
    icon: ShieldCheckIcon,
    title: "Built to last",
    desc: "A solid, accessible foundation you can shape into any brand.",
  },
  {
    icon: FolderClosedIcon,
    title: "Content-ready",
    desc: "Drop in your sections, imagery and copy — structure is already here.",
  },
  {
    icon: ZapIcon,
    title: "Edge-fast",
    desc: "Prerendered to static HTML, served instantly from the edge.",
  },
];

function HomeComponent() {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="flex items-center justify-between px-6 py-4">
        <div className="flex items-center gap-2 font-semibold">
          <div className="bg-primary text-primary-foreground flex size-7 items-center justify-center rounded-md">
            <CommandIcon className="size-4" />
          </div>
          {BRAND}
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Button render={<a href="#contact" />}>Get in touch</Button>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center gap-12 px-6 py-16">
        <section className="flex flex-col items-center gap-6 text-center">
          <Badge variant="secondary">New</Badge>
          <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
            A generated landing page for PRJ-SMOKE-1783549679008
          </h1>
          <p className="text-muted-foreground max-w-xl text-base text-pretty">
            Start from a clean, fast foundation and make it unmistakably yours.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button size="lg" render={<a href="#contact" />}>
              Get started
            </Button>
          </div>
        </section>

        <section className="grid gap-4 sm:grid-cols-3">
          {FEATURES.map((feature) => (
            <Card key={feature.title}>
              <CardContent className="space-y-2 pt-6">
                <feature.icon className="text-muted-foreground size-5" />
                <h3 className="font-medium">{feature.title}</h3>
                <p className="text-muted-foreground text-sm">{feature.desc}</p>
              </CardContent>
            </Card>
          ))}
        </section>
      </main>

      <footer
        id="contact"
        className="text-muted-foreground flex items-center justify-center gap-2 border-t px-6 py-4 text-xs"
      >
        {BRAND}
      </footer>
    </div>
  );
}

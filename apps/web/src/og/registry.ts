import type { ReactElement } from "react";
import { z } from "zod";

import type { OgLocale } from "@/og/config";
import { DefaultTemplate } from "@/og/templates/default";
import { PostTemplate } from "@/og/templates/post";
import { ProfileTemplate } from "@/og/templates/profile";

export type OgTemplateName = "default" | "post" | "profile";

export interface OgTemplate<P> {
  paramsSchema: z.ZodType<P>;
  render: (params: P, locale: OgLocale) => ReactElement;
}

function defineOgTemplate<P>(t: OgTemplate<P>): OgTemplate<P> {
  return t;
}

export const OG_TEMPLATES = {
  default: defineOgTemplate({
    paramsSchema: z.object({
      title: z.string().min(1).max(300),
      subtitle: z.string().max(160).optional(),
    }),
    render: DefaultTemplate,
  }),
  post: defineOgTemplate({
    paramsSchema: z.object({
      title: z.string().min(1).max(300),
      author: z.string().min(1).max(120),
      date: z.string().max(40).optional(),
    }),
    render: PostTemplate,
  }),
  profile: defineOgTemplate({
    paramsSchema: z.object({
      name: z.string().min(1).max(120),
      handle: z.string().min(1).max(120),
      bio: z.string().max(160).optional(),
    }),
    render: ProfileTemplate,
  }),
} satisfies Record<OgTemplateName, OgTemplate<any>>;

export function parseOgParams(
  name: string,
  raw: Record<string, string>,
): { template: OgTemplateName; params: unknown } {
  if (!(name in OG_TEMPLATES)) throw new Error(`Unknown template: ${name}`);
  const template = name as OgTemplateName;
  const params = OG_TEMPLATES[template].paramsSchema.parse(raw);
  return { template, params };
}

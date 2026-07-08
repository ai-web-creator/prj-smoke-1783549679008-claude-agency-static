import { initIntl } from "@template-cloudflare/intl";

import de from "@/locales/de";
import en from "@/locales/en";

export const resources = {
  en: { translation: en },
  de: { translation: de },
} as const;

initIntl(resources);

declare module "i18next" {
  interface CustomTypeOptions {
    defaultNS: "translation";
    resources: {
      translation: typeof en;
    };
  }
}

declare module "react-i18next" {
  interface CustomTypeOptions {
    defaultNS: "translation";
    resources: {
      translation: typeof en;
    };
  }
}

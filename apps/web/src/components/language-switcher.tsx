import { changeLanguage, languages, useTranslation } from "@template-cloudflare/intl";
import { Button } from "@template-cloudflare/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@template-cloudflare/ui/components/dropdown-menu";
import { Languages } from "lucide-react";

const LANGUAGE_LABEL_KEYS = {
  en: "LANGUAGE_ENGLISH",
  de: "LANGUAGE_GERMAN",
} as const;

export default function LanguageSwitcher() {
  const { t, i18n } = useTranslation();
  const current = i18n.resolvedLanguage === "de" ? "de" : "en";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button size="sm" variant="outline" />}
        aria-label={t("LANGUAGE_SWITCHER_LABEL")}
      >
        <Languages className="mr-1 h-4 w-4" />
        {t(LANGUAGE_LABEL_KEYS[current])}
      </DropdownMenuTrigger>
      <DropdownMenuContent className="bg-card">
        {languages.map((lng) => (
          <DropdownMenuItem
            key={lng}
            onClick={() => {
              void changeLanguage(lng);
            }}
          >
            {t(LANGUAGE_LABEL_KEYS[lng])}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

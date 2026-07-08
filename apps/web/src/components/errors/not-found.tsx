import { useTranslation } from "@template-cloudflare/intl";
import { Link } from "@tanstack/react-router";
import { Button } from "@template-cloudflare/ui/components/button";

import { ErrorState } from "./error-state";

export function NotFound() {
  const { t } = useTranslation();

  return (
    <ErrorState
      code="404"
      title={t("ERROR_404_TITLE")}
      description={t("ERROR_404_DESC")}
      actions={<Button render={<Link to="/" />}>{t("ERROR_404_BACK")}</Button>}
    />
  );
}

import { useTranslation } from "@template-cloudflare/intl";
import { Link, useRouter } from "@tanstack/react-router";
import { Button } from "@template-cloudflare/ui/components/button";
import { resolveErrorMessage } from "@template-cloudflare/errors";

import { ErrorState } from "./error-state";

/** Root `errorComponent`: catches render/loader errors and offers a retry. */
export function RouteError({ error }: { error: Error }) {
  const { t } = useTranslation();
  const router = useRouter();

  return (
    <ErrorState
      title={t("ERROR_TITLE")}
      description={
        import.meta.env.DEV
          ? error.message
          : resolveErrorMessage(error, (key, params) => t(key as never, params))
      }
      actions={
        <>
          <Button onClick={() => router.invalidate()}>{t("ERROR_RETRY")}</Button>
          <Button variant="outline" render={<Link to="/" />}>
            {t("ERROR_HOME")}
          </Button>
        </>
      }
    />
  );
}

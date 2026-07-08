import { useCallback } from "react";
import { useTranslation } from "@template-cloudflare/intl";
import { resolveErrorMessage } from "@template-cloudflare/errors";

/**
 * Returns a function that turns any error (from a failed oRPC call) into a
 * localized message. Use in mutation/form `onError` callbacks before showing a toast.
 */
export function useErrorMessage() {
  const { t } = useTranslation();
  return useCallback(
    (error: unknown) => resolveErrorMessage(error, (key, params) => t(key as never, params)),
    [t],
  );
}

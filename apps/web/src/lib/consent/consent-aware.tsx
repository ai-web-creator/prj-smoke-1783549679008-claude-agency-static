import { useCookieConsentOptional } from "@/lib/consent/cookie-consent-context";

/**
 * Gates analytics on the user's consent. The concrete provider is intentionally
 * not wired yet — when a provider is chosen (Cloudflare Web Analytics / PostHog),
 * mount it where the TODO is and remove the trailing `return null`.
 */
export function ConsentAwareAnalytics() {
  const { canLoadAnalytics } = useCookieConsentOptional();

  if (!canLoadAnalytics) {
    return null;
  }

  // TODO: plug analytics provider here (Cloudflare Web Analytics / PostHog).
  return null;
}

export function ConsentAwareMarketing() {
  const { canLoadMarketing } = useCookieConsentOptional();

  if (!canLoadMarketing) {
    return null;
  }

  // TODO: plug marketing pixels/tags here.
  return null;
}

export function ConsentAwareReplay() {
  const { canLoadReplay } = useCookieConsentOptional();

  if (!canLoadReplay) {
    return null;
  }

  // TODO: plug session replay here.
  return null;
}

import { QueryClient } from "@tanstack/react-query";

/**
 * Plain React Query client for the static landing template.
 *
 * This template has no API/oRPC/DB: pages are statically prerendered. The
 * client exists only so the router's SSR-query integration has something to
 * hydrate; add real queries only if you wire an external data source.
 */
export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60 * 1000,
      },
    },
  });
}

import type { ReactNode } from "react";

/**
 * Centered full-height message used by the 404 and error-boundary routes.
 * Presentational only — callers pass the copy and actions.
 */
export function ErrorState({
  code,
  title,
  description,
  actions,
}: {
  code?: string;
  title: string;
  description: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-6 p-6 text-center">
      <div className="space-y-3">
        {code && (
          <p className="text-muted-foreground/60 font-mono text-7xl font-bold tracking-tighter tabular-nums">
            {code}
          </p>
        )}
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="text-muted-foreground mx-auto max-w-md text-sm text-pretty">{description}</p>
      </div>
      {actions && <div className="flex flex-wrap justify-center gap-2">{actions}</div>}
    </div>
  );
}

import { Component, type ReactNode } from "react";
import { i18n } from "@template-cloudflare/intl";
import { resolveErrorMessage } from "@template-cloudflare/errors";
import { Button } from "@template-cloudflare/ui/components/button";

import { ErrorState } from "./error-state";

type Props = { children: ReactNode; fallback?: (error: Error, reset: () => void) => ReactNode };
type State = { error: Error | null };

/**
 * Reusable React error boundary for render/lifecycle errors inside a subtree
 * (TanStack Router's errorComponent only covers route render/loaders). Uses the
 * i18next singleton directly since class components can't use hooks.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error("[error-boundary]", error);
  }

  reset = () => this.setState({ error: null });

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    if (this.props.fallback) return this.props.fallback(error, this.reset);

    return (
      <ErrorState
        title={i18n.t("ERROR_TITLE")}
        description={
          import.meta.env.DEV
            ? error.message
            : resolveErrorMessage(error, (k, p) => i18n.t(k as never, p))
        }
        actions={<Button onClick={this.reset}>{i18n.t("ERROR_RETRY")}</Button>}
      />
    );
  }
}

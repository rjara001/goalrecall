import React from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { formatFirestoreUiError, parseFirestoreErrorInfo } from "../utils/firestore/errors";

interface ErrorBoundaryState {
  hasError: boolean;
  error: unknown;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: unknown, errorInfo: React.ErrorInfo): void {
    console.error("[ErrorBoundary] Caught error:", error, errorInfo);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const fsInfo = parseFirestoreErrorInfo(this.state.error);
    const uiMessage = formatFirestoreUiError(
      this.state.error,
      "Ocurrió un error inesperado al sincronizar tus datos."
    );

    return (
      <div className="min-h-screen bg-canvas text-text-primary flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-elevated border border-border rounded-[12px] p-6 space-y-4 shadow-lg">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-[9px] bg-accent-subtle border border-border-strong flex items-center justify-center text-accent shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-heading text-[18px] font-semibold text-text-primary">
                Error de Aplicación / Persistencia
              </h2>
              <p className="text-[13px] text-text-secondary">
                La operación no se completó de forma segura.
              </p>
            </div>
          </div>

          <div className="p-3.5 rounded-[9px] bg-accent-subtle border border-border-strong text-[13px] text-text-primary leading-relaxed break-words">
            {uiMessage}
          </div>

          {fsInfo && (
            <div className="p-3 rounded-[9px] bg-panel border border-border text-[12px] font-mono text-text-secondary space-y-1">
              <div>
                Operación: <span className="text-text-primary">{fsInfo.operationType}</span>
              </div>
              {fsInfo.path && (
                <div>
                  Ruta: <span className="text-text-primary">{fsInfo.path}</span>
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={this.handleReset}
              className="px-4 py-2 rounded-[6px] bg-transparent hover:bg-accent-subtle border border-border-strong text-text-primary text-[13px] font-semibold transition-colors"
            >
              Reintentar
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-[6px] bg-accent hover:bg-accent-hover text-accent-text text-[13px] font-semibold flex items-center gap-1.5 transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Recargar Página</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}

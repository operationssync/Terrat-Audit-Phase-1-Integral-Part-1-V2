
import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertOctagon, RefreshCw, LifeBuoy } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
  }

  private handleReset = () => {
    localStorage.clear();
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white rounded-3xl shadow-2xl border border-red-100 p-8 text-center">
            <div className="w-20 h-20 bg-red-50 text-red-600 rounded-full flex items-center justify-center mx-auto mb-6">
              <AlertOctagon size={40} />
            </div>
            <h1 className="text-2xl font-black text-slate-800 mb-2">Interruption du Système</h1>
            <p className="text-slate-500 text-sm mb-8 leading-relaxed">
              Une erreur inattendue est survenue. Pour protéger vos données d'audit, la session a été isolée.
            </p>
            <div className="bg-slate-50 p-4 rounded-xl mb-8 text-left">
              <p className="text-[10px] font-black text-slate-400 uppercase mb-1">Code Erreur</p>
              <p className="text-xs font-mono text-red-600 truncate">{this.state.error?.message || "Unknown Runtime Error"}</p>
            </div>
            <div className="flex flex-col gap-3">
              <button 
                onClick={() => window.location.reload()}
                className="w-full py-3 bg-blue-600 text-white rounded-xl font-bold hover:bg-blue-700 transition-all flex items-center justify-center gap-2"
              >
                <RefreshCw size={18} /> Recharger l'application
              </button>
              <button 
                onClick={this.handleReset}
                className="w-full py-3 bg-white border border-slate-200 text-slate-600 rounded-xl font-bold hover:bg-slate-50 transition-all flex items-center justify-center gap-2 text-sm"
              >
                <LifeBuoy size={18} /> Réinitialiser le cache (Safe Mode)
              </button>
            </div>
          </div>
        </div>
      );
    }

    // Fix: Use this.props.children instead of this.children in a class component
    return this.props.children;
  }
}

export default ErrorBoundary;

import React from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';

interface Props {
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    let message =
      'Ocorreu uma instabilidade inesperada ao carregar os dados da plataforma.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      if (parsed.error?.includes('Quota exceeded')) {
        message =
          'A cota diária do banco de dados foi atingida. Tente novamente após a renovação diária.';
      } else if (parsed.error?.includes('insufficient permissions')) {
        message =
          'Acesso negado para esta operação. Confirme se você entrou com uma conta Google verificada e com o perfil adequado.';
      }
    } catch {
      // Fallback generic Portuguese message
    }
    return { hasError: true, message };
  }

  componentDidCatch(error: Error): void {
    console.error('ErrorBoundary capturou erro:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center px-6 py-16">
          <div className="max-w-md w-full bg-white border border-[#E3E0D8] rounded-xl p-8 text-center">
            <div className="w-12 h-12 mx-auto rounded-full bg-[#FAF4E6] text-[#9A6F1C] flex items-center justify-center mb-5">
              <ShieldAlert className="w-6 h-6" aria-hidden="true" />
            </div>
            <h1 className="font-editorial text-2xl font-semibold text-[#17201B] mb-3">
              Algo interrompeu a navegação
            </h1>
            <p className="text-sm leading-relaxed text-[#46534C] mb-6">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#1B5E3C] hover:bg-[#14492E] rounded-lg transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>Recarregar portal</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

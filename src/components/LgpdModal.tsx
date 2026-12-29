import { X } from 'lucide-react';

interface LgpdModalProps {
  open: boolean;
  onClose: () => void;
}

export function LgpdModal({ open, onClose }: LgpdModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#17201B]/50 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lgpd-title"
    >
      <div className="max-w-lg w-full bg-white border border-[#E3E0D8] rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E3E0D8]">
          <h2
            id="lgpd-title"
            className="font-editorial text-xl font-semibold text-[#17201B]"
          >
            Política de Privacidade e LGPD
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar política de privacidade"
            className="w-10 h-10 inline-flex items-center justify-center rounded-lg text-[#46534C] hover:bg-[#F2F0EA] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-4 text-sm leading-relaxed text-[#46534C] max-h-[65vh] overflow-y-auto">
          <p>
            A <strong className="text-[#17201B]">1ª Jornada de Estudo Bíblico 2027</strong>,
            promovida pelo Departamento de Missões, trata os dados pessoais
            informados em conformidade com a Lei Geral de Proteção de Dados
            (Lei nº 13.709/2018 — LGPD).
          </p>
          <div>
            <h3 className="font-semibold text-[#17201B] mb-1">
              1. Dados coletados
            </h3>
            <p>
              Nome completo, e-mail autenticado, telefone/WhatsApp, congregação
              ou igreja (opcional), curso escolhido, registros de dúvidas e
              histórico de participação nas avaliações bíblicas.
            </p>
          </div>
          <div>
            <h3 className="font-semibold text-[#17201B] mb-1">
              2. Finalidade exclusiva
            </h3>
            <p>
              Gerenciar inscrições, liberar acesso aos materiais em PDF,
              responder dúvidas enviadas ao instrutor e acompanhar a evolução
              acadêmica e estatísticas gerais da Jornada. Nenhum dado é vendido
              ou compartilhado com terceiros para fins comerciais.
            </p>
          </div>
          <div>
            <h3 className="font-semibold text-[#17201B] mb-1">
              3. Controle de acesso e segurança
            </h3>
            <p>
              Suas informações de inscrição e dúvidas são privadas e visíveis
              apenas para você e para a equipe autorizada (instrutor e
              administrador), por meio de autenticação segura.
            </p>
          </div>
          <div>
            <h3 className="font-semibold text-[#17201B] mb-1">
              4. Direitos do titular
            </h3>
            <p>
              Você pode atualizar seus dados de contato ou solicitar a revisão e
              a exclusão do seu cadastro junto à coordenação do Departamento de
              Missões a qualquer momento.
            </p>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-[#E3E0D8] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 text-sm font-medium text-white bg-[#1B5E3C] hover:bg-[#14492E] rounded-lg transition-colors cursor-pointer"
          >
            Entendi
          </button>
        </div>
      </div>
    </div>
  );
}

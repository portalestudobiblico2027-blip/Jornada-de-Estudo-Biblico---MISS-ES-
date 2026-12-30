import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { Lock, Send, X } from 'lucide-react';
import {
  clampStr,
  db,
  formatFriendlyFirestoreError,
  handleFirestoreError,
} from '../lib/firebase';
import { isDemoId } from '../lib/demoData';
import { OperationType, type StudyMaterial } from '../types';

interface SpecialMaterialRequestModalProps {
  material: StudyMaterial | null;
  user: User | null;
  onClose: () => void;
  onSignIn: () => Promise<void>;
  onSubmitted?: () => Promise<void> | void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

type RequestRecipient =
  | 'Pr. Alan Brito (Instrutor)'
  | 'Coordenação / Equipe Técnica';

export function SpecialMaterialRequestModal({
  material,
  user,
  onClose,
  onSignIn,
  onSubmitted,
  onNotify,
}: SpecialMaterialRequestModalProps) {
  const [recipient, setRecipient] = useState<RequestRecipient>(
    'Pr. Alan Brito (Instrutor)'
  );
  const [justification, setJustification] = useState('');
  const [sending, setSending] = useState(false);

  if (!material) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onNotify(
        'Entre com sua conta Google para enviar o pedido especial de material.',
        'error'
      );
      return;
    }
    const cleanJustification = justification.trim();
    if (cleanJustification.length < 5) {
      onNotify(
        'Descreva brevemente o motivo do pedido (mínimo de 5 caracteres).',
        'error'
      );
      return;
    }

    const subject = clampStr(
      `Pedido especial de material (PDF) — ${material.title}`,
      140
    );
    const moduleRef = clampStr(
      `Módulo ${material.moduleNumber} · Apostila PDF`,
      100
    );
    const questionBody = clampStr(
      `Destinatário: ${recipient}\nMaterial solicitado: ${material.title} (Módulo ${material.moduleNumber})\n\nJustificativa:\n${cleanJustification}`,
      2000
    );

    if (isDemoId(material.courseId) || isDemoId(material.id)) {
      setJustification('');
      onNotify(
        `Pedido especial encaminhado para ${recipient}. Você poderá acompanhar o retorno em Dúvidas.`,
        'success'
      );
      onClose();
      return;
    }

    if (!user.emailVerified) {
      onNotify(
        'Sua conta precisa ter um e-mail verificado para registrar o pedido.',
        'error'
      );
      return;
    }

    setSending(true);
    try {
      await addDoc(collection(db, 'doubts'), {
        userId: user.uid,
        studentName: clampStr(user.displayName || user.email || 'Aluno', 120),
        courseId: material.courseId,
        courseTitle: clampStr(material.courseTitle, 140),
        moduleRef,
        subject,
        question: questionBody,
        status: 'Pendente',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setJustification('');
      if (onSubmitted) {
        await onSubmitted();
      }
      onNotify(
        `Pedido especial de material enviado para ${recipient}! Acompanhe o retorno no canal de Dúvidas.`,
        'success'
      );
      onClose();
    } catch (err) {
      onNotify(formatFriendlyFirestoreError(err), 'error');
      try {
        handleFirestoreError(err, OperationType.CREATE, 'doubts');
      } catch {
        // Logged cleanly
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#17201B]/60 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="special-material-title"
    >
      <div className="max-w-lg w-full bg-white border border-[#E3E0D8] rounded-xl shadow-xl overflow-hidden">
        <div className="px-6 py-4 bg-[#0E281C] text-[#FAF9F6] flex items-start justify-between gap-4 border-b-2 border-[#D4A94E]">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-[#E5C170] flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Pedido especial de material (PDF)</span>
            </p>
            <h2
              id="special-material-title"
              className="font-editorial text-xl font-semibold text-white mt-1 leading-snug"
            >
              {material.title}
            </h2>
            <p className="text-xs text-[#C7D4CC] mt-0.5 truncate">
              {material.courseTitle} · Módulo {material.moduleNumber}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela"
            className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-[#DCE5DF] hover:bg-white/10 shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-6 space-y-4">
          <p className="text-xs sm:text-sm leading-relaxed text-[#46534C]">
            Esta apostila em PDF está disponível apenas para alunos devidamente
            matriculados neste curso. Se precisar de liberação excepcional,
            envie seu pedido diretamente ao instrutor ou à coordenação.
          </p>

          {!user ? (
            <div className="p-4 bg-[#FAF9F6] border border-[#E3E0D8] rounded-lg space-y-3 text-center">
              <p className="text-xs text-[#46534C]">
                Identifique-se com sua conta Google para enviar o pedido
                especial e receber o retorno.
              </p>
              <button
                type="button"
                onClick={() => void onSignIn()}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1B5E3C] hover:bg-[#14492E] rounded-lg transition-colors cursor-pointer"
              >
                Entrar com Google
              </button>
            </div>
          ) : (
            <>
              <div>
                <p className="text-xs font-semibold text-[#17201B] mb-2">
                  Encaminhar pedido para:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(
                    [
                      'Pr. Alan Brito (Instrutor)',
                      'Coordenação / Equipe Técnica',
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setRecipient(opt)}
                      className={`px-3 py-2.5 text-xs font-medium rounded-lg border text-left transition-colors cursor-pointer ${
                        recipient === opt
                          ? 'bg-[#ECF4EF] border-[#1B5E3C] text-[#1B5E3C]'
                          : 'bg-white border-[#CDC8BC] text-[#46534C] hover:border-[#1B5E3C]'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="special-material-justification"
                  className="block text-xs font-semibold text-[#17201B] mb-1.5"
                >
                  Justificativa do pedido *
                </label>
                <textarea
                  id="special-material-justification"
                  rows={4}
                  required
                  maxLength={1500}
                  value={justification}
                  onChange={(e) => setJustification(e.target.value)}
                  placeholder="Explique brevemente por que precisa desta apostila (ex.: pesquisa bíblica, preparação de estudo na igreja, consulta prévia)…"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CDC8BC] rounded-lg focus:border-[#1B5E3C] focus:outline-none resize-y text-[#17201B]"
                />
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-medium text-[#46534C] bg-[#F2F0EA] hover:bg-[#E3E0D8] rounded-lg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={sending}
                  className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-[#1B5E3C] hover:bg-[#14492E] disabled:opacity-60 rounded-lg cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{sending ? 'Enviando…' : 'Enviar pedido especial'}</span>
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
}

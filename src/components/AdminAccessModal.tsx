import React, { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, Lock, X } from 'lucide-react';
import {
  verifyAccessPasscode,
  type RestrictedPanelRole,
} from '../lib/siteConfig';

interface AdminAccessModalProps {
  open: boolean;
  onClose: () => void;
  onUnlocked: (panelRole: RestrictedPanelRole) => void;
}

const MAX_ATTEMPTS = 5;
const COOLDOWN_MS = 30_000;

export function AdminAccessModal({
  open,
  onClose,
  onUnlocked,
}: AdminAccessModalProps) {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [lockedUntil, setLockedUntil] = useState<number>(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setPassword('');
      setError('');
      setShowPassword(false);
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const now = Date.now();
    if (lockedUntil > now) {
      const secs = Math.ceil((lockedUntil - now) / 1000);
      setError(`Muitas tentativas. Aguarde ${secs} segundos para tentar novamente.`);
      return;
    }

    if (!password.trim()) {
      setError('Digite a senha de acesso.');
      return;
    }

    setChecking(true);
    try {
      const panelRole = await verifyAccessPasscode(password);
      if (panelRole) {
        setAttempts(0);
        setLockedUntil(0);
        setPassword('');
        onUnlocked(panelRole);
        return;
      }

      const nextAttempts = attempts + 1;
      setAttempts(nextAttempts);
      if (nextAttempts >= MAX_ATTEMPTS) {
        setLockedUntil(Date.now() + COOLDOWN_MS);
        setAttempts(0);
        setError('Acesso temporariamente bloqueado por 30 segundos após 5 tentativas incorretas.');
      } else {
        setError(
          `Senha incorreta. Restam ${MAX_ATTEMPTS - nextAttempts} tentativa(s).`
        );
      }
      setPassword('');
      inputRef.current?.focus();
    } catch {
      setError('Não foi possível validar a senha agora.');
    } finally {
      setChecking(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0E281C]/70 backdrop-blur-[3px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-gate-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-sm bg-white border border-[#E3E0D8] rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E3E0D8] bg-[#FAF9F6]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#ECF4EF] text-[#1B5E3C] flex items-center justify-center">
              <Lock className="w-4 h-4" aria-hidden="true" />
            </div>
            <h2
              id="admin-gate-title"
              className="font-editorial text-lg font-semibold text-[#17201B]"
            >
              Acesso Restrito
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de acesso"
            className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-[#66736C] hover:bg-[#E3E0D8]/60 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-6 space-y-4">
          <p className="text-xs leading-relaxed text-[#46534C]">
            Informe sua senha de acesso para entrar no Painel do Instrutor da
            plataforma.
          </p>

          <div>
            <label
              htmlFor="admin-gate-password"
              className="block text-xs font-medium text-[#17201B] mb-1.5"
            >
              Senha de acesso
            </label>
            <div className="relative">
              <input
                ref={inputRef}
                id="admin-gate-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                placeholder="Digite a senha"
                className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-white border border-[#CDC8BC] rounded-lg focus:border-[#1B5E3C] focus:outline-none text-[#17201B]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#66736C] hover:text-[#17201B] p-1 cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Eye className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2"
            >
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-[#46534C] bg-[#F2F0EA] hover:bg-[#E3E0D8] rounded-lg transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={checking}
              className="px-5 py-2 text-xs font-semibold text-white bg-[#1B5E3C] hover:bg-[#14492E] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              {checking ? 'Validando…' : 'Entrar no Painel'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

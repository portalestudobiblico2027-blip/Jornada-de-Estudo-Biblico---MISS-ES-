import React, { useRef, useState } from 'react';
import { Image as ImageIcon, RotateCcw, Upload } from 'lucide-react';

import { OFFICIAL_HD_LOGO_PATH, resolveAssetUrl } from '../lib/siteConfig';

export { OFFICIAL_HD_LOGO_PATH };

interface LogoUploaderFieldProps {
  title: string;
  logoUrl: string;
  logoAlt: string;
  onChangeUrl: (nextUrl: string) => void;
  onChangeAlt: (nextAlt: string) => void;
  onSyncOther?: () => void;
  syncOtherLabel?: string;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

const MAX_DIMENSION = 512;
const MAX_DATA_URL_LENGTH = 180000;

async function processUploadedLogo(file: File): Promise<string> {
  if (!/^image\/(png|webp|jpeg|jpg|svg\+xml)$/i.test(file.type)) {
    throw new Error('Envie um arquivo PNG, WebP, JPG ou SVG.');
  }

  // Keep small SVG/PNG/WebP under limit directly without re-encoding
  if (file.type === 'image/svg+xml') {
    throw new Error('Para manter máxima compatibilidade e segurança, envie PNG, WebP ou JPG.');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo.'));
    reader.readAsDataURL(file);
  });

  if (
    (file.type === 'image/png' || file.type === 'image/webp') &&
    rawDataUrl.length <= MAX_DATA_URL_LENGTH
  ) {
    return rawDataUrl;
  }

  // Resize gracefully via Canvas while preserving full RGBA transparency
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Arquivo de imagem inválido.'));
    el.src = rawDataUrl;
  });

  const scale = Math.min(1, MAX_DIMENSION / Math.max(img.width, img.height));
  const targetW = Math.max(1, Math.round(img.width * scale));
  const targetH = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Não foi possível processar a imagem no navegador.');
  ctx.clearRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);

  // Try WebP first for smallest transparent payload, fallback to PNG
  const webpUrl = canvas.toDataURL('image/webp', 0.9);
  if (webpUrl.startsWith('data:image/webp') && webpUrl.length <= MAX_DATA_URL_LENGTH) {
    return webpUrl;
  }
  const pngUrl = canvas.toDataURL('image/png');
  if (pngUrl.length <= MAX_DATA_URL_LENGTH) {
    return pngUrl;
  }

  // Final smaller resize if photo was very dense
  const smallScale = Math.min(1, 320 / Math.max(img.width, img.height));
  canvas.width = Math.max(1, Math.round(img.width * smallScale));
  canvas.height = Math.max(1, Math.round(img.height * smallScale));
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const compactUrl = canvas.toDataURL('image/webp', 0.85);
  if (compactUrl.length <= MAX_DATA_URL_LENGTH) {
    return compactUrl;
  }
  return canvas.toDataURL('image/png');
}

export function LogoUploaderField({
  title,
  logoUrl,
  logoAlt,
  onChangeUrl,
  onChangeAlt,
  onSyncOther,
  syncOtherLabel,
  onNotify,
}: LogoUploaderFieldProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [processing, setProcessing] = useState(false);

  const effectiveUrl = resolveAssetUrl(logoUrl);
  const isDefaultHd = effectiveUrl === OFFICIAL_HD_LOGO_PATH;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProcessing(true);
    try {
      const processed = await processUploadedLogo(file);
      onChangeUrl(processed);
      onNotify(
        'Logo atualizado! Clique em SALVAR no topo para confirmar todas as alterações.',
        'success'
      );
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Falha ao carregar imagem.',
        'error'
      );
    } finally {
      setProcessing(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const inputClass =
    'w-full px-3.5 py-2 text-sm bg-white border border-[#CDC8BC] rounded-lg focus:border-[#1B5E3C] focus:outline-none text-[#17201B]';

  return (
    <div className="p-4 bg-[#FAF9F6] border border-[#E3E0D8] rounded-xl space-y-3.5">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-semibold text-[#17201B] flex items-center gap-1.5">
          <ImageIcon className="w-3.5 h-3.5 text-[#1B5E3C]" aria-hidden="true" />
          <span>{title}</span>
        </p>
        {!isDefaultHd && (
          <button
            type="button"
            onClick={() => {
              onChangeUrl(OFFICIAL_HD_LOGO_PATH);
              onNotify('Logo Oficial MISSÕES remasterizado restaurado.', 'success');
            }}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#9A6F1C] hover:underline cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
            <span>Restaurar Oficial HD</span>
          </button>
        )}
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-4">
        <div className="w-28 h-28 rounded-xl bg-[#0E281C] border border-[#1D4432] flex items-center justify-center p-2.5 shrink-0">
          <img
            src={effectiveUrl}
            alt={logoAlt || 'Pré-visualização do logotipo'}
            referrerPolicy="no-referrer"
            className="w-full h-full object-contain"
          />
        </div>

        <div className="flex-1 w-full space-y-2.5">
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/webp,image/jpeg,image/jpg"
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
          />
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={processing}
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1B5E3C] hover:bg-[#14492E] disabled:opacity-60 rounded-lg cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{processing ? 'Processando…' : 'Trocar Logo (enviar arquivo)'}</span>
            </button>

            {onSyncOther && syncOtherLabel && (
              <button
                type="button"
                onClick={onSyncOther}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#17201B] bg-white border border-[#CDC8BC] hover:border-[#1B5E3C] rounded-lg cursor-pointer"
              >
                <span>{syncOtherLabel}</span>
              </button>
            )}
          </div>

          <p className="text-[11px] text-[#66736C] leading-snug">
            Envie uma imagem em PNG ou WebP com fundo transparente (recomendado) ou JPG. O sistema ajusta o tamanho automaticamente mantendo a nitidez.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2.5 pt-2 border-t border-[#E3E0D8]">
        <div>
          <label className="block text-[11px] font-medium text-[#66736C] mb-1">
            Ou informe a URL / caminho da imagem
          </label>
          <input
            type="text"
            value={logoUrl.startsWith('data:') ? '' : logoUrl}
            onChange={(e) =>
              onChangeUrl(e.target.value || OFFICIAL_HD_LOGO_PATH)
            }
            placeholder={
              logoUrl.startsWith('data:')
                ? 'Imagem enviada diretamente pelo painel'
                : OFFICIAL_HD_LOGO_PATH
            }
            className={inputClass}
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-[#66736C] mb-1">
            Texto alternativo (acessibilidade)
          </label>
          <input
            type="text"
            value={logoAlt}
            onChange={(e) => onChangeAlt(e.target.value)}
            className={inputClass}
          />
        </div>
      </div>
    </div>
  );
}

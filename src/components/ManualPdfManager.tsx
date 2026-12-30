import React, { useRef, useState } from 'react';
import {
  Download,
  ExternalLink,
  FileText,
  Link2,
  Trash2,
  Upload,
} from 'lucide-react';
import { downloadCustomOrDefaultGuidePdf } from '../lib/guidePdf';
import { DEFAULT_SITE_CONFIG, isSafeManualPdfUrl } from '../lib/siteConfig';
import type { SiteConfig } from '../types';

interface ManualPdfManagerProps {
  siteConfig: SiteConfig;
  onChange: (next: SiteConfig) => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
  inputClass: string;
}

const MAX_INLINE_PDF_BYTES = 310 * 1024; // ~310 KB keeps base64 safely inside Firestore siteConfig 450 KB limit
const MAX_SITE_CONFIG_JSON_LEN = 435000;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(0)} KB`;
  return `${(kb / 1024).toFixed(2).replace('.', ',')} MB`;
}

function formatIsoPtBr(iso?: string): string {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function ManualPdfManager({
  siteConfig,
  onChange,
  onNotify,
  inputClass,
}: ManualPdfManagerProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [externalUrlInput, setExternalUrlInput] = useState('');
  const [uploading, setUploading] = useState(false);
  const [previewingPdf, setPreviewingPdf] = useState(false);

  const journey = siteConfig.journey;
  const showCard = journey.showManualCard !== false;
  const safeCustomUrl = isSafeManualPdfUrl(journey.manualPdfUrl);
  const isInlineDataUrl = Boolean(
    safeCustomUrl && safeCustomUrl.startsWith('data:application/pdf;base64,')
  );
  const isExternalUrl = Boolean(safeCustomUrl && !isInlineDataUrl);

  const updateJourney = (patch: Partial<SiteConfig['journey']>) => {
    onChange({
      ...siteConfig,
      journey: {
        ...siteConfig.journey,
        ...patch,
      },
    });
  };

  const handleFileSelected = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const looksLikePdf =
      file.type === 'application/pdf' ||
      file.name.toLowerCase().endsWith('.pdf');
    if (!looksLikePdf) {
      onNotify('Selecione apenas arquivos no formato PDF (.pdf).', 'error');
      return;
    }

    if (file.size > MAX_INLINE_PDF_BYTES) {
      onNotify(
        `Este PDF tem ${formatBytes(file.size)}. Para envio direto na nuvem, use arquivos de até 310 KB — para PDFs maiores, cole um link externo (https://) abaixo.`,
        'error'
      );
      return;
    }

    setUploading(true);
    try {
      const headerBuffer = await file.slice(0, 5).arrayBuffer();
      const header = new TextDecoder().decode(headerBuffer);
      if (!header.startsWith('%PDF-')) {
        onNotify('O arquivo selecionado não é um PDF válido.', 'error');
        return;
      }

      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') {
            resolve(reader.result);
          } else {
            reject(new Error('Falha na leitura do arquivo.'));
          }
        };
        reader.onerror = () => reject(new Error('Falha na leitura do arquivo.'));
        reader.readAsDataURL(file);
      });

      const nextConfig: SiteConfig = {
        ...siteConfig,
        journey: {
          ...siteConfig.journey,
          showManualCard: true,
          manualPdfUrl: dataUrl,
          manualPdfFileName: file.name,
          manualPdfSizeLabel: formatBytes(file.size),
          manualPdfUpdatedAtIso: new Date().toISOString(),
        },
      };

      if (JSON.stringify(nextConfig).length > MAX_SITE_CONFIG_JSON_LEN) {
        onNotify(
          'O arquivo ultrapassa o espaço disponível de salvamento. Utilize um PDF menor ou informe um link externo (https://).',
          'error'
        );
        return;
      }

      onChange(nextConfig);
      onNotify(
        `PDF "${file.name}" inserido! Clique em "Salvar tudo" para publicar na página.`,
        'success'
      );
    } catch {
      onNotify('Não foi possível ler o arquivo PDF selecionado.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleApplyExternalUrl = () => {
    const trimmed = externalUrlInput.trim();
    if (!trimmed) {
      onNotify('Informe o endereço (https://) do arquivo PDF.', 'error');
      return;
    }
    const safe = isSafeManualPdfUrl(trimmed);
    if (!safe || safe.startsWith('data:')) {
      onNotify(
        'Use um link público válido iniciando com https:// ou http://.',
        'error'
      );
      return;
    }

    const guessedName =
      trimmed.split('?')[0].split('/').filter(Boolean).pop() ||
      'manual-de-uso-jornada-biblica-2027.pdf';

    updateJourney({
      showManualCard: true,
      manualPdfUrl: safe,
      manualPdfFileName: guessedName.toLowerCase().endsWith('.pdf')
        ? guessedName
        : 'manual-de-uso-jornada-biblica-2027.pdf',
      manualPdfSizeLabel: 'Link externo',
      manualPdfUpdatedAtIso: new Date().toISOString(),
    });
    setExternalUrlInput('');
    onNotify(
      'Link do PDF aplicado! Clique em "Salvar tudo" para publicar na página.',
      'success'
    );
  };

  const handleRemovePdf = () => {
    updateJourney({
      manualPdfUrl: '',
      manualPdfFileName: '',
      manualPdfSizeLabel: '',
      manualPdfUpdatedAtIso: '',
    });
    onNotify(
      'PDF personalizado removido. Clique em "Salvar tudo" para confirmar a alteração.',
      'success'
    );
  };

  const handleDownloadCurrent = async () => {
    if (previewingPdf) return;
    setPreviewingPdf(true);
    try {
      await downloadCustomOrDefaultGuidePdf({
        instructorName: siteConfig.vision.instructorName,
        instructorDept: siteConfig.vision.instructorDept,
        logoUrl: siteConfig.hero.logoUrl,
        customPdfUrl: journey.manualPdfUrl,
        customPdfFileName: journey.manualPdfFileName,
      });
    } catch {
      onNotify('Não foi possível baixar o PDF agora.', 'error');
    } finally {
      setPreviewingPdf(false);
    }
  };

  return (
    <div className="pt-5 border-t border-[#E3E0D8] space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-editorial text-lg font-semibold text-[#17201B]">
            Manual de Instrução de Uso (Guia do Participante – Edição 2027)
          </h3>
          <p className="text-xs text-[#66736C] mt-0.5">
            Insira ou remova o arquivo PDF exibido na seção “Como Funciona” e no Guia do Portal.
          </p>
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-medium text-[#17201B] bg-[#FAF9F6] border border-[#CDC8BC] rounded-lg px-3 py-2 cursor-pointer shrink-0">
          <input
            type="checkbox"
            checked={showCard}
            onChange={(e) =>
              updateJourney({ showManualCard: e.target.checked })
            }
            className="w-4 h-4 accent-[#1B5E3C] cursor-pointer"
          />
          <span>Exibir bloco do Manual na página</span>
        </label>
      </div>

      {/* Textos do card do Manual */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-[#46534C] mb-1">
            Sobretítulo do card
          </label>
          <input
            type="text"
            value={
              journey.manualEyebrow ??
              DEFAULT_SITE_CONFIG.journey.manualEyebrow ??
              ''
            }
            onChange={(e) => updateJourney({ manualEyebrow: e.target.value })}
            className={inputClass}
            placeholder="Guia do Participante · Edição 2027"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#46534C] mb-1">
            Título do card
          </label>
          <input
            type="text"
            value={
              journey.manualTitle ??
              DEFAULT_SITE_CONFIG.journey.manualTitle ??
              ''
            }
            onChange={(e) => updateJourney({ manualTitle: e.target.value })}
            className={inputClass}
            placeholder="Manual de Instrução de Uso do Portal"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-[#46534C] mb-1">
          Descrição do card
        </label>
        <textarea
          rows={2}
          value={
            journey.manualDescription ??
            DEFAULT_SITE_CONFIG.journey.manualDescription ??
            ''
          }
          onChange={(e) => updateJourney({ manualDescription: e.target.value })}
          className={`${inputClass} resize-y`}
        />
      </div>

      {/* Estado atual do arquivo PDF */}
      <div className="p-4 sm:p-5 rounded-xl border border-[#E3E0D8] bg-[#FAF9F6] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                safeCustomUrl
                  ? 'bg-[#ECF4EF] text-[#1B5E3C]'
                  : 'bg-[#F2F0EA] text-[#66736C]'
              }`}
            >
              <FileText className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#9A6F1C]">
                {safeCustomUrl
                  ? 'PDF personalizado anexado'
                  : 'Usando PDF padrão do portal'}
              </p>
              <p className="text-sm font-semibold text-[#17201B] truncate mt-0.5">
                {safeCustomUrl
                  ? journey.manualPdfFileName || 'manual-personalizado.pdf'
                  : 'manual-de-uso-jornada-biblica-2027.pdf (gerado automaticamente)'}
              </p>
              <p className="text-xs text-[#66736C] mt-0.5">
                {safeCustomUrl ? (
                  <>
                    {journey.manualPdfSizeLabel || 'PDF'}
                    {journey.manualPdfUpdatedAtIso
                      ? ` · Atualizado em ${formatIsoPtBr(journey.manualPdfUpdatedAtIso)}`
                      : ''}
                    {isExternalUrl ? ' · Hospedado via link externo' : ''}
                  </>
                ) : (
                  'Nenhum arquivo personalizado enviado. Os visitantes baixam automaticamente o manual ilustrado com a capa 3D e a página de citação.'
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleDownloadCurrent()}
              disabled={previewingPdf}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#1B5E3C] bg-white border border-[#1B5E3C]/30 hover:bg-[#ECF4EF] disabled:opacity-60 rounded-lg cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{previewingPdf ? 'Gerando…' : 'Baixar PDF'}</span>
            </button>

            {isExternalUrl && safeCustomUrl && (
              <a
                href={safeCustomUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#17201B] bg-white border border-[#CDC8BC] hover:border-[#1B5E3C] rounded-lg whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Abrir link</span>
              </a>
            )}

            {safeCustomUrl && (
              <button
                type="button"
                onClick={handleRemovePdf}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] hover:bg-[#FEE2E2] rounded-lg cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Remover PDF</span>
              </button>
            )}
          </div>
        </div>

        {/* Upload direto + link externo */}
        <div className="pt-4 border-t border-[#E3E0D8] grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          <div className="lg:col-span-5 space-y-1.5">
            <p className="text-xs font-medium text-[#46534C]">
              Enviar arquivo PDF do computador (até 310 KB)
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,.pdf"
              onChange={(e) => void handleFileSelected(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#1B5E3C] hover:bg-[#14492E] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              <Upload className="w-4 h-4" aria-hidden="true" />
              <span>
                {uploading
                  ? 'Carregando PDF…'
                  : safeCustomUrl
                  ? 'Substituir arquivo PDF'
                  : 'Inserir arquivo PDF'}
              </span>
            </button>
          </div>

          <div className="lg:col-span-7 space-y-1.5">
            <label className="block text-xs font-medium text-[#46534C]">
              Ou usar link externo de PDF (ideal para arquivos maiores — ex.: Google Drive ou site oficial)
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Link2
                  className="w-4 h-4 text-[#66736C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="url"
                  value={externalUrlInput}
                  onChange={(e) => setExternalUrlInput(e.target.value)}
                  placeholder="https://exemplo.com/manual-2027.pdf"
                  className={`${inputClass} pl-9`}
                />
              </div>
              <button
                type="button"
                onClick={handleApplyExternalUrl}
                className="px-4 py-2.5 text-sm font-medium text-[#17201B] bg-white border border-[#CDC8BC] hover:border-[#1B5E3C] hover:text-[#1B5E3C] rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Aplicar link
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

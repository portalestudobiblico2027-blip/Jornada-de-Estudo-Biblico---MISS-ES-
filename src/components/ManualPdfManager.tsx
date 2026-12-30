import React, { useId, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Link2,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  downloadCustomOrDefaultGuidePdf,
  isPdfBytes,
  normalizePdfDownloadUrl,
} from '../lib/guidePdf';
import {
  buildFirestorePdfPointer,
  clearLocalManualPdf,
  computeChunkCount,
  createManualPdfVersionId,
  FIRESTORE_PDF_PREFIX,
  MAX_MANUAL_PDF_BYTES,
  saveLocalManualPdf,
} from '../lib/manualPdfStorage';
import { DEFAULT_SITE_CONFIG, isSafeManualPdfUrl } from '../lib/siteConfig';
import type { SiteConfig } from '../types';

interface ManualPdfManagerProps {
  siteConfig: SiteConfig;
  onChange: (next: SiteConfig) => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
  inputClass: string;
}

interface FeedbackState {
  tone: 'success' | 'error';
  message: string;
}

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
  const fileInputId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [externalUrlInput, setExternalUrlInput] = useState('');
  const [uploading, setUploading] = useState(false);
  const [previewingPdf, setPreviewingPdf] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);

  const journey = siteConfig.journey;
  const showCard = journey.showManualCard !== false;
  const rawSavedUrl = (journey.manualPdfUrl || '').trim();
  const safeCustomUrl = isSafeManualPdfUrl(journey.manualPdfUrl);
  const hasAnySavedPdf = Boolean(
    rawSavedUrl || (journey.manualPdfFileName || '').trim()
  );
  const isCloudChunkedPdf = Boolean(
    safeCustomUrl && safeCustomUrl.startsWith(FIRESTORE_PDF_PREFIX)
  );
  const isInlineDataUrl = Boolean(
    safeCustomUrl && safeCustomUrl.startsWith('data:application/pdf;base64,')
  );
  const isExternalUrl = Boolean(
    safeCustomUrl && !isInlineDataUrl && !isCloudChunkedPdf
  );
  const hasInvalidSavedUrl = Boolean(rawSavedUrl && !safeCustomUrl);
  const canClearSomething = Boolean(
    hasAnySavedPdf || externalUrlInput.trim() || feedback
  );

  const showFeedback = (tone: 'success' | 'error', message: string) => {
    setFeedback({ tone, message });
    onNotify(message, tone);
  };

  const resetFileInput = () => {
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const updateJourney = (patch: Partial<SiteConfig['journey']>) => {
    onChange({
      ...siteConfig,
      journey: {
        ...siteConfig.journey,
        ...patch,
      },
    });
  };

  const processPdfFile = async (file: File) => {
    setFeedback(null);

    const looksLikePdf =
      file.type === 'application/pdf' ||
      file.type === 'application/x-pdf' ||
      file.name.toLowerCase().endsWith('.pdf');
    if (!looksLikePdf) {
      showFeedback(
        'error',
        `O arquivo "${file.name}" não está no formato PDF (.pdf). Selecione um arquivo PDF válido.`
      );
      return;
    }

    if (file.size === 0) {
      showFeedback('error', 'O arquivo selecionado está vazio.');
      return;
    }

    if (file.size > MAX_MANUAL_PDF_BYTES) {
      showFeedback(
        'error',
        `O arquivo "${file.name}" tem ${formatBytes(file.size)}, acima do limite de 1 MB. Comprima o PDF para até 1 MB ou informe um link direto (.pdf) no campo ao lado.`
      );
      return;
    }

    setUploading(true);
    try {
      const sampleBuffer = await file.slice(0, 1024).arrayBuffer();
      if (!isPdfBytes(sampleBuffer)) {
        showFeedback(
          'error',
          `O arquivo "${file.name}" não possui um cabeçalho PDF válido (%PDF-). Exporte novamente como PDF e tente outra vez.`
        );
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

      const base64Part = (dataUrl.includes(',') ? dataUrl.split(',')[1] : '')
        .replace(/\s+/g, '');
      if (!base64Part) {
        showFeedback('error', 'Não foi possível converter o arquivo PDF.');
        return;
      }

      const versionId = createManualPdfVersionId();
      const totalChunks = computeChunkCount(base64Part.length);
      const nowIso = new Date().toISOString();

      await saveLocalManualPdf({
        versionId,
        totalChunks,
        base64: base64Part,
        fileName: file.name,
        sizeBytes: file.size,
        updatedAtIso: nowIso,
        uploadedToCloud: false,
      });

      const pointer = buildFirestorePdfPointer(versionId, totalChunks);

      onChange({
        ...siteConfig,
        journey: {
          ...siteConfig.journey,
          showManualCard: true,
          manualPdfUrl: pointer,
          manualPdfFileName: file.name,
          manualPdfSizeLabel: formatBytes(file.size),
          manualPdfUpdatedAtIso: nowIso,
        },
      });

      setExternalUrlInput('');
      showFeedback(
        'success',
        `PDF "${file.name}" (${formatBytes(file.size)}) inserido com sucesso! Clique em "SALVAR" no topo do painel para publicar na nuvem para todos os visitantes.`
      );
    } catch {
      showFeedback(
        'error',
        'Não foi possível ler o arquivo PDF selecionado. Tente novamente.'
      );
    } finally {
      setUploading(false);
      resetFileInput();
    }
  };

  const handleFileSelected = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    void processPdfFile(file);
  };

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (!uploading) setDragActive(true);
  };

  const handleDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setDragActive(false);
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setDragActive(false);
    if (uploading) return;
    const file = event.dataTransfer.files?.[0];
    if (file) {
      void processPdfFile(file);
    }
  };

  const handleApplyExternalUrl = async () => {
    const trimmed = externalUrlInput.trim();
    if (!trimmed) {
      showFeedback(
        'error',
        'Informe um link direto (.pdf) iniciando com https://, http:// ou ./'
      );
      return;
    }
    const safe = isSafeManualPdfUrl(trimmed);
    if (!safe || safe.startsWith('data:') || safe.startsWith(FIRESTORE_PDF_PREFIX)) {
      showFeedback(
        'error',
        'Use um endereço válido iniciando com https://, http:// ou caminho local como ./manual-2027.pdf.'
      );
      return;
    }

    const normalizedUrl = normalizePdfDownloadUrl(safe);
    const wasConverted = normalizedUrl !== safe;

    const guessedName =
      trimmed.split('?')[0].split('/').filter(Boolean).pop() ||
      'manual-de-uso-jornada-biblica-2027.pdf';

    await clearLocalManualPdf();
    updateJourney({
      showManualCard: true,
      manualPdfUrl: normalizedUrl,
      manualPdfFileName: guessedName.toLowerCase().endsWith('.pdf')
        ? guessedName
        : 'manual-de-uso-jornada-biblica-2027.pdf',
      manualPdfSizeLabel:
        normalizedUrl.startsWith('./') || normalizedUrl.startsWith('/')
          ? 'Arquivo do site'
          : 'Link externo',
      manualPdfUpdatedAtIso: new Date().toISOString(),
    });
    setExternalUrlInput('');
    resetFileInput();
    showFeedback(
      'success',
      wasConverted
        ? 'Link convertido automaticamente para download direto! Clique em "SALVAR" no topo do painel para publicar.'
        : 'Link do PDF aplicado! Clique em "SALVAR" no topo do painel para publicar.'
    );
  };

  const handleClearPdf = async () => {
    await clearLocalManualPdf();
    if (hasAnySavedPdf) {
      updateJourney({
        manualPdfUrl: '',
        manualPdfFileName: '',
        manualPdfSizeLabel: '',
        manualPdfUpdatedAtIso: '',
      });
    }
    setExternalUrlInput('');
    resetFileInput();
    if (hasAnySavedPdf) {
      showFeedback(
        'success',
        'Arquivo PDF limpo! Você pode inserir um novo PDF (até 1 MB) ou clicar em "SALVAR" para publicar o manual padrão.'
      );
    } else {
      setFeedback(null);
      onNotify('Campo de PDF limpo.', 'success');
    }
  };

  const handleRestoreDefaultPdf = async () => {
    await clearLocalManualPdf();
    updateJourney({
      showManualCard: true,
      manualEyebrow: DEFAULT_SITE_CONFIG.journey.manualEyebrow,
      manualTitle: DEFAULT_SITE_CONFIG.journey.manualTitle,
      manualDescription: DEFAULT_SITE_CONFIG.journey.manualDescription,
      manualPdfUrl: '',
      manualPdfFileName: '',
      manualPdfSizeLabel: '',
      manualPdfUpdatedAtIso: '',
    });
    setExternalUrlInput('');
    resetFileInput();
    showFeedback(
      'success',
      'Manual padrão em PDF restaurado! Quando quiser, você ainda pode inserir um novo arquivo PDF manualmente (até 1 MB). Clique em "SALVAR" para publicar.'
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
      showFeedback('error', 'Não foi possível baixar o PDF agora.');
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
            Envie arquivos PDF de até <strong>1 MB</strong>, limpe, remova ou restaure o manual padrão exibido em “Como Funciona”.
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

      {/* Estado atual e controles do arquivo PDF */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`p-4 sm:p-5 rounded-xl border transition-colors space-y-4 ${
          dragActive
            ? 'border-[#1B5E3C] bg-[#ECF4EF]/60 border-dashed'
            : 'border-[#E3E0D8] bg-[#FAF9F6]'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                safeCustomUrl
                  ? 'bg-[#ECF4EF] text-[#1B5E3C]'
                  : hasInvalidSavedUrl
                  ? 'bg-[#FEF2F2] text-[#991B1B]'
                  : 'bg-[#F2F0EA] text-[#66736C]'
              }`}
            >
              <FileText className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#9A6F1C]">
                {safeCustomUrl
                  ? 'PDF personalizado anexado'
                  : hasInvalidSavedUrl
                  ? 'Link anterior inválido'
                  : 'Usando PDF padrão do portal'}
              </p>
              <p className="text-sm font-semibold text-[#17201B] truncate mt-0.5">
                {safeCustomUrl
                  ? journey.manualPdfFileName || 'manual-personalizado.pdf'
                  : hasInvalidSavedUrl
                  ? rawSavedUrl
                  : 'manual-de-uso-jornada-biblica-2027.pdf (gerado automaticamente)'}
              </p>
              <p className="text-xs text-[#66736C] mt-0.5">
                {safeCustomUrl ? (
                  <>
                    {journey.manualPdfSizeLabel || 'PDF'}
                    {journey.manualPdfUpdatedAtIso
                      ? ` · Atualizado em ${formatIsoPtBr(journey.manualPdfUpdatedAtIso)}`
                      : ''}
                    {isExternalUrl ? ' · Hospedado via link direto' : ''}
                    {isCloudChunkedPdf ? ' · Armazenado em nuvem (download direto sem login)' : ''}
                  </>
                ) : hasInvalidSavedUrl ? (
                  'Clique em "Limpar" para remover o endereço antigo e inserir um arquivo válido.'
                ) : (
                  'Nenhum arquivo personalizado anexado. Os visitantes baixam diretamente o manual ilustrado com a capa 3D e a página de citação (sem login Google).'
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

            <button
              type="button"
              onClick={() => void handleRestoreDefaultPdf()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#17201B] bg-white border border-[#CDC8BC] hover:border-[#9A6F1C] hover:text-[#9A6F1C] rounded-lg cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Restaurar padrão em PDF</span>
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

            <button
              type="button"
              onClick={() => void handleClearPdf()}
              disabled={!canClearSomething}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] hover:bg-[#FEE2E2] disabled:opacity-45 disabled:cursor-not-allowed rounded-lg cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Limpar</span>
            </button>
          </div>
        </div>

        {/* Feedback persistente visível dentro do próprio card */}
        {feedback && (
          <div
            role={feedback.tone === 'error' ? 'alert' : 'status'}
            className={`px-3.5 py-2.5 rounded-lg border text-xs flex items-start gap-2 ${
              feedback.tone === 'error'
                ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                : 'bg-[#ECF4EF] border-[#1B5E3C]/25 text-[#14492E]'
            }`}
          >
            {feedback.tone === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <span className="leading-snug">{feedback.message}</span>
          </div>
        )}

        {/* Upload manual nativo (label + input sr-only) + arrastar e soltar + link direto */}
        <div className="pt-4 border-t border-[#E3E0D8] grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          <div className="lg:col-span-5 space-y-1.5">
            <p className="text-xs font-medium text-[#46534C]">
              Inserir arquivo PDF do computador (até 1 MB — ou arraste o arquivo aqui)
            </p>
            <input
              id={fileInputId}
              ref={fileInputRef}
              type="file"
              accept=".pdf,application/pdf"
              disabled={uploading}
              onChange={handleFileSelected}
              className="sr-only"
            />
            <label
              htmlFor={fileInputId}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#1B5E3C] hover:bg-[#14492E] rounded-lg transition-colors select-none ${
                uploading ? 'opacity-60 pointer-events-none' : 'cursor-pointer'
              }`}
            >
              <Upload className="w-4 h-4" aria-hidden="true" />
              <span>
                {uploading
                  ? 'Carregando PDF…'
                  : safeCustomUrl
                  ? 'Substituir arquivo PDF'
                  : 'Inserir arquivo PDF'}
              </span>
            </label>
          </div>

          <div className="lg:col-span-7 space-y-1.5">
            <label className="block text-xs font-medium text-[#46534C]">
              Ou usar link direto de PDF (para arquivos acima de 1 MB — ex.: ./manual-2027.pdf ou https://...)
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Link2
                  className="w-4 h-4 text-[#66736C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={externalUrlInput}
                  onChange={(e) => setExternalUrlInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleApplyExternalUrl();
                    }
                  }}
                  placeholder="https://exemplo.com/manual-2027.pdf ou ./manual-2027.pdf"
                  className={`${inputClass} pl-9`}
                />
              </div>
              <button
                type="button"
                onClick={() => void handleApplyExternalUrl()}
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

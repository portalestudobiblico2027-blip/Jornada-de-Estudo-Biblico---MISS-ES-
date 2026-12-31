import React, { useEffect, useRef, useState } from 'react';
import {
  Cloud,
  DatabaseBackup,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  KeyRound,
  RotateCcw,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  createCustomPdfPreviewUrl,
  downloadCustomPdfReport,
  exportReportToXls,
  type CustomPdfOptions,
  type ReportDataset,
  type ReportKind,
} from '../lib/reports';
import type { User } from 'firebase/auth';
import {
  downloadBackupJsonFile,
  getLocalCustomPasscodes,
  loadAccessPasscodeConfigFromFirestore,
  mergeSiteConfig,
  publishLocalPasscodeToCloud,
  resetCustomAdminPasscode,
  resetCustomInstructorPasscode,
  setCustomAdminPasscode,
  setCustomInstructorPasscode,
} from '../lib/siteConfig';
import type { BackupPayload, BackupSnapshotRecord, SiteConfig } from '../types';

interface AdminBackupTabProps {
  backups: BackupSnapshotRecord[];
  lastAutoBackupAt: string | null;
  canSyncCloud: boolean;
  isAdmin: boolean;
  onCreateManualBackup: (label: string) => Promise<void>;
  onRestoreBackup: (snapshot: BackupSnapshotRecord) => Promise<void>;
  onDeleteBackup: (snapshot: BackupSnapshotRecord) => Promise<void>;
  onImportBackupPayload: (payload: BackupPayload) => Promise<void>;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

export function AdminBackupTab({
  backups,
  lastAutoBackupAt,
  canSyncCloud,
  isAdmin,
  onCreateManualBackup,
  onRestoreBackup,
  onDeleteBackup,
  onImportBackupPayload,
  onNotify,
}: AdminBackupTabProps) {
  const [label, setLabel] = useState('');
  const [creating, setCreating] = useState(false);
  const [confirmRestoreId, setConfirmRestoreId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleManualBackup = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const cleanLabel =
        label.trim() ||
        `Backup manual — ${new Date().toLocaleString('pt-BR', {
          dateStyle: 'short',
          timeStyle: 'short',
        })}`;
      await onCreateManualBackup(cleanLabel);
      setLabel('');
    } finally {
      setCreating(false);
    }
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<BackupPayload>;
      if (!parsed || typeof parsed !== 'object' || !parsed.siteConfig) {
        onNotify('Arquivo de backup inválido. Selecione um JSON exportado pelo portal.', 'error');
        return;
      }
      const normalized: BackupPayload = {
        schemaVersion: 1,
        exportedAtIso: parsed.exportedAtIso || new Date().toISOString(),
        siteConfig: mergeSiteConfig(parsed.siteConfig),
        courses: Array.isArray(parsed.courses) ? parsed.courses : [],
        announcements: Array.isArray(parsed.announcements) ? parsed.announcements : [],
        materials: Array.isArray(parsed.materials) ? parsed.materials : [],
        quizzes: Array.isArray(parsed.quizzes) ? parsed.quizzes : [],
        registrationsCount: Number(parsed.registrationsCount) || 0,
        doubtsCount: Number(parsed.doubtsCount) || 0,
      };
      await onImportBackupPayload(normalized);
      onNotify('Backup importado e restaurado com sucesso.', 'success');
    } catch {
      onNotify('Não foi possível ler o arquivo de backup selecionado.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Manual & Real-time status */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-[#E3E0D8] rounded-xl p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-[#ECF4EF] text-[#1B5E3C] flex items-center justify-center shrink-0">
                <DatabaseBackup className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-editorial text-xl font-semibold text-[#17201B]">
                  Backup em tempo real
                </h2>
                <p className="text-xs text-[#46534C] mt-1 leading-relaxed">
                  Toda alteração feita no Projeto, Calendário, Cursos, Mural e
                  Perguntas Frequentes gera automaticamente uma cópia de
                  segurança em tempo real.
                </p>
              </div>
            </div>

            <div className="p-3.5 bg-[#FAF9F6] border border-[#E3E0D8] rounded-lg space-y-1.5 text-xs">
              <p className="flex items-center justify-between text-[#17201B]">
                <span className="font-medium">Última cópia automática:</span>
                <span className="font-mono text-[#1B5E3C] tabular-nums">
                  {lastAutoBackupAt
                    ? new Date(lastAutoBackupAt).toLocaleString('pt-BR', {
                        dateStyle: 'short',
                        timeStyle: 'medium',
                      })
                    : 'Aguardando edição'}
                </span>
              </p>
              <p className="flex items-center justify-between text-[#46534C]">
                <span>Sincronização em nuvem:</span>
                <span className="inline-flex items-center gap-1 font-medium text-[#17201B]">
                  <Cloud className="w-3.5 h-3.5 text-[#1B5E3C]" aria-hidden="true" />
                  {canSyncCloud ? 'Conectada (Firestore)' : 'Cópia local ativa'}
                </span>
              </p>
            </div>

            <form onSubmit={(e) => void handleManualBackup(e)} className="space-y-3 pt-2 border-t border-[#E3E0D8]">
              <label className="block text-xs font-semibold text-[#17201B]">
                Criar backup manual
              </label>
              <input
                type="text"
                maxLength={140}
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Ex.: Versão antes da abertura das inscrições"
                className="w-full px-3.5 py-2 text-sm border border-[#CDC8BC] rounded-lg focus:border-[#1B5E3C] focus:outline-none"
              />
              <button
                type="submit"
                disabled={creating}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 text-sm font-medium text-white bg-[#1B5E3C] hover:bg-[#14492E] disabled:opacity-60 rounded-lg cursor-pointer"
              >
                <Save className="w-4 h-4" aria-hidden="true" />
                <span>
                  {creating ? 'Gerando cópia…' : 'Criar Backup Manual Agora'}
                </span>
              </button>
            </form>

            <div className="pt-2 border-t border-[#E3E0D8]">
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={(e) => void handleFileImport(e)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 text-xs font-medium text-[#17201B] bg-[#FAF9F6] border border-[#CDC8BC] hover:border-[#1B5E3C] rounded-lg cursor-pointer"
              >
                <Upload className="w-4 h-4" aria-hidden="true" />
                <span>Importar e restaurar arquivo de backup (.json)</span>
              </button>
            </div>
          </div>
        </div>

        {/* Snapshots History */}
        <div className="lg:col-span-7 bg-white border border-[#E3E0D8] rounded-xl overflow-hidden self-start">
          <div className="px-6 py-4 border-b border-[#E3E0D8] bg-[#FAF9F6] flex items-center justify-between gap-2">
            <h3 className="font-editorial text-xl font-semibold text-[#17201B]">
              Histórico de Backups ({backups.length})
            </h3>
            <span className="text-xs text-[#66736C]">
              Restauração segura com 1 clique
            </span>
          </div>

          <div className="divide-y divide-[#E3E0D8]">
            {backups.length === 0 ? (
              <p className="px-6 py-12 text-center text-sm text-[#66736C]">
                Nenhum backup registrado ainda. Clique em &ldquo;Criar Backup
                Manual Agora&rdquo; ou faça uma edição para iniciar o histórico.
              </p>
            ) : (
              backups.map((b) => (
                <div key={`${b.source}-${b.id}`} className="px-6 py-4 space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-xs text-[#66736C] tabular-nums flex flex-wrap items-center gap-x-2">
                        <span
                          className={`font-semibold ${
                            b.kind === 'auto'
                              ? 'text-[#1B5E3C]'
                              : 'text-[#9A6F1C]'
                          }`}
                        >
                          {b.kind === 'auto' ? 'Automático' : 'Manual'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{b.source === 'cloud' ? 'Nuvem' : 'Local'}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {new Date(b.createdAtIso).toLocaleString('pt-BR', {
                            dateStyle: 'short',
                            timeStyle: 'short',
                          })}
                        </span>
                      </p>
                      <h4 className="font-medium text-sm text-[#17201B] mt-0.5">
                        {b.label}
                      </h4>
                      <p className="text-xs text-[#66736C] mt-0.5 tabular-nums">
                        {b.summary.coursesCount} cursos ·{' '}
                        {b.summary.calendarSlotsCount} meses ·{' '}
                        {b.summary.faqCount} FAQs ·{' '}
                        {b.summary.announcementsCount} avisos ·{' '}
                        {b.summary.materialsCount} PDFs
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          downloadBackupJsonFile(b);
                          onNotify('Arquivo de backup (.json) baixado.', 'success');
                        }}
                        title="Baixar arquivo .json"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#17201B] bg-[#F2F0EA] hover:bg-[#E3E0D8] rounded-md cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Baixar</span>
                      </button>

                      {confirmRestoreId === b.id ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmRestoreId(null);
                              void onRestoreBackup(b);
                            }}
                            className="px-2.5 py-1.5 text-xs font-semibold text-white bg-[#1B5E3C] rounded-md cursor-pointer"
                          >
                            Confirmar
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmRestoreId(null)}
                            className="px-2 py-1.5 text-xs text-[#46534C] hover:bg-[#F2F0EA] rounded-md cursor-pointer"
                          >
                            Cancelar
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmRestoreId(b.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#1B5E3C] bg-[#ECF4EF] hover:bg-[#dcebe2] rounded-md cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Restaurar</span>
                        </button>
                      )}

                      {(b.source === 'local' || isAdmin) && (
                        <button
                          type="button"
                          aria-label="Excluir backup"
                          onClick={() => void onDeleteBackup(b)}
                          className="w-8 h-8 inline-flex items-center justify-center rounded-md text-[#991B1B] hover:bg-[#FEF2F2] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

interface AdminReportsTabProps {
  dataset: ReportDataset;
  siteConfig: SiteConfig;
  defaultAuthorName: string;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

export function AdminReportsTab({
  dataset,
  siteConfig,
  defaultAuthorName,
  onNotify,
}: AdminReportsTabProps) {
  const [reportKind, setReportKind] = useState<ReportKind>('geral');
  const [title, setTitle] = useState(
    `Relatório Oficial — ${siteConfig.hero.title}`
  );
  const [subtitle, setSubtitle] = useState(
    'Síntese administrativa dos cursos, calendário, inscrições e acompanhamento dos alunos.'
  );
  const [authorName, setAuthorName] = useState(
    defaultAuthorName || siteConfig.hero.instructorName || 'Pr. Alan Brito'
  );
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>(
    'portrait'
  );
  const [includeMetrics, setIncludeMetrics] = useState(true);
  const [includeCourses, setIncludeCourses] = useState(true);
  const [includeCalendar, setIncludeCalendar] = useState(true);
  const [includeRegistrations, setIncludeRegistrations] = useState(true);
  const [includeDoubts, setIncludeDoubts] = useState(true);
  const [includeQuizzes, setIncludeQuizzes] = useState(true);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const applyPreset = (kind: ReportKind) => {
    setReportKind(kind);
    if (kind === 'geral') {
      setTitle(`Relatório Geral — ${siteConfig.hero.title}`);
      setIncludeMetrics(true);
      setIncludeCourses(true);
      setIncludeCalendar(true);
      setIncludeRegistrations(true);
      setIncludeDoubts(true);
      setIncludeQuizzes(true);
    } else if (kind === 'inscricoes') {
      setTitle('Relatório de Inscrições e Alunos');
      setIncludeMetrics(true);
      setIncludeCourses(false);
      setIncludeCalendar(false);
      setIncludeRegistrations(true);
      setIncludeDoubts(false);
      setIncludeQuizzes(false);
    } else if (kind === 'cursos_calendario') {
      setTitle('Relatório de Cursos e Calendário Semestral');
      setIncludeMetrics(false);
      setIncludeCourses(true);
      setIncludeCalendar(true);
      setIncludeRegistrations(false);
      setIncludeDoubts(false);
      setIncludeQuizzes(false);
    } else {
      setTitle('Relatório de Dúvidas e Avaliações Bíblicas');
      setIncludeMetrics(true);
      setIncludeCourses(false);
      setIncludeCalendar(false);
      setIncludeRegistrations(false);
      setIncludeDoubts(true);
      setIncludeQuizzes(true);
    }
  };

  const buildPdfOptions = (): CustomPdfOptions => ({
    reportKind,
    title,
    subtitle,
    authorName,
    orientation,
    includeMetrics,
    includeCourses,
    includeCalendar,
    includeRegistrations,
    includeDoubts,
    includeQuizzes,
  });

  const handleExportXls = () => {
    exportReportToXls(reportKind, dataset, title, authorName);
    onNotify('Planilha Excel (.xls) exportada com sucesso.', 'success');
  };

  const handleDownloadPdf = async () => {
    setExportingPdf(true);
    try {
      await downloadCustomPdfReport(buildPdfOptions(), dataset);
      onNotify('Relatório PDF personalizado gerado com sucesso.', 'success');
    } catch {
      onNotify('Não foi possível gerar o PDF agora.', 'error');
    } finally {
      setExportingPdf(false);
    }
  };

  const handlePreviewPdf = async () => {
    setExportingPdf(true);
    try {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      const url = await createCustomPdfPreviewUrl(buildPdfOptions(), dataset);
      setPreviewUrl(url);
    } catch {
      onNotify('Não foi possível abrir a pré-visualização do PDF.', 'error');
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-editorial text-2xl font-semibold text-[#17201B]">
          Exportação de Relatórios
        </h2>
        <p className="text-xs text-[#66736C] mt-1">
          Gere relatórios oficiais exclusivamente em planilha Excel (.xls) ou em
          PDF personalizado com o logotipo da Secretaria de Missões.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-[#E3E0D8] rounded-xl p-6 space-y-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#9A6F1C] mb-2.5">
              1. Escolha o tipo de relatório
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {(
                [
                  { id: 'geral', title: 'Geral Completo', desc: 'Resumo, cursos, calendário, inscrições, dúvidas e avaliações.' },
                  { id: 'inscricoes', title: 'Inscrições e Alunos', desc: 'Protocolos, contatos, congregações e status.' },
                  { id: 'cursos_calendario', title: 'Cursos e Calendário', desc: 'Vagas, níveis, ministrante e cronograma.' },
                  { id: 'duvidas_avaliacoes', title: 'Dúvidas e Avaliações', desc: 'Perguntas dos alunos e desempenho nas provas.' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => applyPreset(item.id)}
                  className={`text-left p-3.5 rounded-lg border transition-colors cursor-pointer ${
                    reportKind === item.id
                      ? 'bg-[#ECF4EF] border-[#1B5E3C]'
                      : 'bg-[#FAF9F6] border-[#E3E0D8] hover:border-[#1B5E3C]/50'
                  }`}
                >
                  <p className="text-sm font-semibold text-[#17201B]">
                    {item.title}
                  </p>
                  <p className="text-xs text-[#46534C] mt-0.5">{item.desc}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-[#E3E0D8] space-y-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#9A6F1C]">
              2. Personalização do cabeçalho
            </p>
            <div>
              <label className="block text-xs font-medium text-[#17201B] mb-1">
                Título do relatório
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-[#CDC8BC] rounded-lg focus:border-[#1B5E3C] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#17201B] mb-1">
                Subtítulo / Observações
              </label>
              <textarea
                rows={2}
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-[#CDC8BC] rounded-lg focus:border-[#1B5E3C] focus:outline-none resize-y"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#17201B] mb-1">
                  Responsável pela emissão
                </label>
                <input
                  type="text"
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-[#CDC8BC] rounded-lg focus:border-[#1B5E3C] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#17201B] mb-1">
                  Orientação do PDF
                </label>
                <select
                  value={orientation}
                  onChange={(e) =>
                    setOrientation(e.target.value as 'portrait' | 'landscape')
                  }
                  className="w-full px-3.5 py-2 text-sm border border-[#CDC8BC] rounded-lg bg-white"
                >
                  <option value="portrait">Retrato (A4 vertical)</option>
                  <option value="landscape">Paisagem (A4 horizontal)</option>
                </select>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-[#E3E0D8]">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#9A6F1C] mb-2.5">
              3. Seções incluídas no PDF personalizado
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
              {[
                { label: 'Indicadores gerais', checked: includeMetrics, set: setIncludeMetrics },
                { label: 'Catálogo de cursos', checked: includeCourses, set: setIncludeCourses },
                { label: 'Calendário semestral', checked: includeCalendar, set: setIncludeCalendar },
                { label: 'Inscrições e alunos', checked: includeRegistrations, set: setIncludeRegistrations },
                { label: 'Dúvidas dos alunos', checked: includeDoubts, set: setIncludeDoubts },
                { label: 'Avaliações bíblicas', checked: includeQuizzes, set: setIncludeQuizzes },
              ].map((opt) => (
                <label
                  key={opt.label}
                  className="flex items-center gap-2 p-2.5 bg-[#FAF9F6] border border-[#E3E0D8] rounded-lg cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={opt.checked}
                    onChange={(e) => opt.set(e.target.checked)}
                    className="accent-[#1B5E3C]"
                  />
                  <span className="text-[#17201B]">{opt.label}</span>
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* Export actions panel */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white border border-[#E3E0D8] rounded-xl p-6 space-y-4">
            <h3 className="font-editorial text-xl font-semibold text-[#17201B]">
              Baixar relatório
            </h3>
            <p className="text-xs leading-relaxed text-[#46534C]">
              Formatos disponíveis nesta plataforma: apenas planilha Excel{' '}
              <strong>.XLS</strong> e documento <strong>PDF</strong>{' '}
              personalizado.
            </p>

            <button
              type="button"
              onClick={handleExportXls}
              className="w-full inline-flex items-center justify-center gap-2.5 py-3.5 px-4 text-sm font-semibold text-white bg-[#1B5E3C] hover:bg-[#14492E] rounded-lg transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="w-5 h-5" aria-hidden="true" />
              <span>Exportar Planilha Excel (.XLS)</span>
            </button>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={exportingPdf}
                onClick={() => void handlePreviewPdf()}
                className="inline-flex items-center justify-center gap-2 py-3 px-4 text-sm font-medium text-[#17201B] bg-[#FAF9F6] border border-[#CDC8BC] hover:border-[#1B5E3C] disabled:opacity-60 rounded-lg cursor-pointer"
              >
                <Eye className="w-4 h-4" aria-hidden="true" />
                <span>Pré-visualizar PDF</span>
              </button>
              <button
                type="button"
                disabled={exportingPdf}
                onClick={() => void handleDownloadPdf()}
                className="inline-flex items-center justify-center gap-2 py-3 px-4 text-sm font-semibold text-[#0E281C] bg-[#D4A94E] hover:bg-[#E0B962] disabled:opacity-60 rounded-lg cursor-pointer"
              >
                <FileText className="w-4 h-4" aria-hidden="true" />
                <span>{exportingPdf ? 'Gerando…' : 'Baixar PDF'}</span>
              </button>
            </div>
          </div>

          <div className="bg-[#FAF9F6] border border-[#E3E0D8] rounded-xl p-5 text-xs text-[#46534C] space-y-1.5 tabular-nums">
            <p className="font-semibold text-[#17201B] mb-2">
              Dados incluídos na emissão atual:
            </p>
            <p>• Cursos no catálogo: {dataset.courses.length}</p>
            <p>• Etapas no calendário: {dataset.siteConfig.calendarSection.slots.length}</p>
            <p>• Inscrições registradas: {dataset.registrations.length}</p>
            <p>• Dúvidas registradas: {dataset.doubts.length}</p>
            <p>• Tentativas de avaliações: {dataset.attempts.length}</p>
          </div>
        </div>
      </div>

      {/* Inline PDF preview modal */}
      {previewUrl && (
        <div
          className="fixed inset-0 z-50 bg-[#0E281C]/75 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Pré-visualização do relatório PDF"
        >
          <div className="w-full max-w-5xl h-[86vh] bg-white rounded-2xl overflow-hidden flex flex-col shadow-2xl">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E3E0D8] bg-[#FAF9F6]">
              <h3 className="font-editorial text-lg font-semibold text-[#17201B]">
                Pré-visualização do Relatório PDF
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleDownloadPdf()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#1B5E3C] hover:bg-[#14492E] rounded-lg cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Baixar PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewUrl(null)}
                  aria-label="Fechar pré-visualização"
                  className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-[#46534C] hover:bg-[#E3E0D8] cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
            <iframe
              src={previewUrl}
              title="Relatório PDF personalizado"
              className="flex-1 w-full bg-[#F2F0EA]"
            />
          </div>
        </div>
      )}
    </div>
  );
}

interface AdminSecurityTabProps {
  user: User | null;
  isAdmin: boolean;
  onSignIn: () => Promise<void>;
  authSigningIn?: boolean;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

type PasscodeSyncState = 'loading' | 'default' | 'cloud' | 'local';

export function AdminSecurityTab({
  user,
  isAdmin,
  onSignIn,
  authSigningIn = false,
  onNotify,
}: AdminSecurityTabProps) {
  const canSyncCloud = Boolean(user && isAdmin);
  const writerAuth = canSyncCloud && user
    ? { uid: user.uid, displayName: user.displayName || user.email || 'Administrador' }
    : null;

  // Admin passcode update state
  const [newAdminPass, setNewAdminPass] = useState('');
  const [confirmAdminPass, setConfirmAdminPass] = useState('');
  const [savingAdmin, setSavingAdmin] = useState(false);
  const [adminState, setAdminState] = useState<PasscodeSyncState>('loading');

  // Instructor passcode update state
  const [newInstructorPass, setNewInstructorPass] = useState('');
  const [confirmInstructorPass, setConfirmInstructorPass] = useState('');
  const [savingInstructor, setSavingInstructor] = useState(false);
  const [instructorState, setInstructorState] =
    useState<PasscodeSyncState>('loading');

  const refreshCloudState = async () => {
    const cloud = await loadAccessPasscodeConfigFromFirestore();
    const local = getLocalCustomPasscodes();

    if (cloud && cloud.adminHash) {
      setAdminState('cloud');
    } else if (local.adminHash) {
      setAdminState('local');
    } else {
      setAdminState('default');
    }

    if (cloud && cloud.instructorHash) {
      setInstructorState('cloud');
    } else if (local.instructorHash) {
      setInstructorState('local');
    } else {
      setInstructorState('default');
    }
  };

  useEffect(() => {
    void refreshCloudState();
  }, [user?.uid, isAdmin]);

  const handleChangeAdminPasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newAdminPass.trim().length < 6) {
      onNotify(
        'A nova senha do Administrador precisa ter no mínimo 6 caracteres.',
        'error'
      );
      return;
    }
    if (newAdminPass !== confirmAdminPass) {
      onNotify(
        'As senhas digitadas para o Administrador não coincidem.',
        'error'
      );
      return;
    }
    setSavingAdmin(true);
    try {
      const result = await setCustomAdminPasscode(newAdminPass, writerAuth);
      setNewAdminPass('');
      setConfirmAdminPass('');
      if (result.syncedToCloud) {
        setAdminState('cloud');
        onNotify(
          'Senha do Painel do Administrador atualizada e sincronizada para todos os navegadores.',
          'success'
        );
      } else {
        setAdminState('local');
        onNotify(
          result.cloudError
            ? `Senha salva apenas neste navegador (${result.cloudError}).`
            : 'Senha salva apenas neste navegador. Conecte a conta Google do Administrador para valer em todos os dispositivos.',
          'error'
        );
      }
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : 'Erro ao atualizar a senha do Administrador.',
        'error'
      );
    } finally {
      setSavingAdmin(false);
    }
  };

  const handleResetAdminPasscode = async () => {
    setSavingAdmin(true);
    try {
      const result = await resetCustomAdminPasscode(writerAuth);
      setAdminState('default');
      if (result.syncedToCloud) {
        onNotify(
          'Senha do Administrador restaurada ao padrão em todos os navegadores.',
          'success'
        );
      } else {
        onNotify(
          result.cloudError
            ? `Restaurada apenas neste navegador (${result.cloudError}).`
            : 'Restaurada apenas neste navegador. Conecte a conta Google do Administrador para aplicar em todos os dispositivos.',
          'error'
        );
      }
    } finally {
      setSavingAdmin(false);
    }
  };

  const handleChangeInstructorPasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newInstructorPass.trim().length < 6) {
      onNotify(
        'A nova senha do Instrutor precisa ter no mínimo 6 caracteres.',
        'error'
      );
      return;
    }
    if (newInstructorPass !== confirmInstructorPass) {
      onNotify(
        'As senhas digitadas para o Instrutor não coincidem.',
        'error'
      );
      return;
    }
    setSavingInstructor(true);
    try {
      const result = await setCustomInstructorPasscode(
        newInstructorPass,
        writerAuth
      );
      setNewInstructorPass('');
      setConfirmInstructorPass('');
      if (result.syncedToCloud) {
        setInstructorState('cloud');
        onNotify(
          'Senha do Painel do Instrutor atualizada e sincronizada para todos os navegadores.',
          'success'
        );
      } else {
        setInstructorState('local');
        onNotify(
          result.cloudError
            ? `Senha salva apenas neste navegador (${result.cloudError}).`
            : 'Senha salva apenas neste navegador. Conecte a conta Google do Administrador para valer em todos os dispositivos.',
          'error'
        );
      }
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : 'Erro ao atualizar a senha do Instrutor.',
        'error'
      );
    } finally {
      setSavingInstructor(false);
    }
  };

  const handleResetInstructorPasscode = async () => {
    setSavingInstructor(true);
    try {
      const result = await resetCustomInstructorPasscode(writerAuth);
      setInstructorState('default');
      if (result.syncedToCloud) {
        onNotify(
          'Senha do Instrutor restaurada ao padrão em todos os navegadores.',
          'success'
        );
      } else {
        onNotify(
          result.cloudError
            ? `Restaurada apenas neste navegador (${result.cloudError}).`
            : 'Restaurada apenas neste navegador. Conecte a conta Google do Administrador para aplicar em todos os dispositivos.',
          'error'
        );
      }
    } finally {
      setSavingInstructor(false);
    }
  };

  const handlePublishLocal = async (target: 'admin' | 'instructor') => {
    if (!writerAuth) {
      onNotify(
        'Conecte a conta Google do Administrador para publicar a senha na nuvem.',
        'error'
      );
      return;
    }
    if (target === 'admin') setSavingAdmin(true);
    else setSavingInstructor(true);
    try {
      await publishLocalPasscodeToCloud(target, writerAuth);
      if (target === 'admin') setAdminState('cloud');
      else setInstructorState('cloud');
      onNotify(
        target === 'admin'
          ? 'Senha do Administrador publicada na nuvem para todos os navegadores.'
          : 'Senha do Instrutor publicada na nuvem para todos os navegadores.',
        'success'
      );
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : 'Não foi possível publicar a senha na nuvem.',
        'error'
      );
    } finally {
      if (target === 'admin') setSavingAdmin(false);
      else setSavingInstructor(false);
    }
  };

  const renderStatusLine = (state: PasscodeSyncState) => {
    if (state === 'loading') {
      return (
        <p className="text-[11px] text-[#66736C]">
          Verificando sincronização na nuvem…
        </p>
      );
    }
    if (state === 'cloud') {
      return (
        <p className="text-[11px] font-medium text-[#1B5E3C] flex items-center gap-1.5">
          <Cloud className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Ativa em todos os navegadores (sincronizada na nuvem)</span>
        </p>
      );
    }
    if (state === 'local') {
      return (
        <p className="text-[11px] font-medium text-[#9A6F1C]">
          Personalizada apenas neste navegador — publique na nuvem para valer em
          todos os dispositivos.
        </p>
      );
    }
    return (
      <p className="text-[11px] text-[#66736C]">
        Usando a senha padrão inicial em todos os navegadores.
      </p>
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-editorial text-2xl font-semibold text-[#17201B]">
          Segurança e Senhas de Acesso
        </h2>
        <p className="text-xs text-[#66736C] mt-1">
          Gerencie separadamente as senhas do Painel do Administrador e do
          Painel do Instrutor. As alterações sincronizam na nuvem para todos os
          navegadores e dispositivos.
        </p>
      </div>

      {!canSyncCloud && (
        <div className="bg-[#FAF4E6] border border-[#E5C170]/70 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-[#46534C] leading-relaxed">
            Conecte a conta Google do Administrador para que as alterações de
            senha sejam salvas na nuvem e funcionem imediatamente em todos os
            navegadores e dispositivos.
          </p>
          {!user && (
            <button
              type="button"
              disabled={authSigningIn}
              onClick={() => void onSignIn()}
              className="px-4 py-2 text-xs font-semibold text-[#0E281C] bg-[#D4A94E] hover:bg-[#E0B962] disabled:opacity-60 rounded-lg shrink-0 cursor-pointer"
            >
              {authSigningIn ? 'Conectando…' : 'Conectar Google'}
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl">
        {/* Admin password management */}
        <form
          onSubmit={(e) => void handleChangeAdminPasscode(e)}
          className="bg-white border border-[#E3E0D8] rounded-xl p-6 space-y-3"
        >
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#9A6F1C]" aria-hidden="true" />
            <h3 className="font-editorial text-lg font-semibold text-[#17201B]">
              Alterar senha do Administrador
            </h3>
          </div>
          {renderStatusLine(adminState)}
          <p className="text-xs text-[#66736C]">
            Por segurança, recomendamos definir uma senha própria para o Painel
            do Administrador antes de compartilhar o portal.
          </p>
          <input
            type="password"
            value={newAdminPass}
            onChange={(e) => setNewAdminPass(e.target.value)}
            placeholder="Nova senha (mínimo 6 caracteres)"
            className="w-full px-3.5 py-2 text-sm border border-[#CDC8BC] rounded-lg focus:border-[#1B5E3C] focus:outline-none"
          />
          <input
            type="password"
            value={confirmAdminPass}
            onChange={(e) => setConfirmAdminPass(e.target.value)}
            placeholder="Confirme a nova senha"
            className="w-full px-3.5 py-2 text-sm border border-[#CDC8BC] rounded-lg focus:border-[#1B5E3C] focus:outline-none"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={savingAdmin}
              className="flex-1 py-2 px-4 text-xs font-semibold text-white bg-[#1B5E3C] hover:bg-[#14492E] disabled:opacity-60 rounded-lg cursor-pointer"
            >
              {savingAdmin ? 'Salvando…' : 'Atualizar senha'}
            </button>
            {adminState === 'local' && canSyncCloud && (
              <button
                type="button"
                disabled={savingAdmin}
                onClick={() => void handlePublishLocal('admin')}
                className="py-2 px-3 text-xs font-semibold text-[#0E281C] bg-[#D4A94E] hover:bg-[#E0B962] disabled:opacity-60 rounded-lg cursor-pointer"
              >
                Publicar na nuvem
              </button>
            )}
            {(adminState === 'cloud' || adminState === 'local') && (
              <button
                type="button"
                disabled={savingAdmin}
                onClick={() => void handleResetAdminPasscode()}
                className="py-2 px-3 text-xs font-medium text-[#46534C] bg-[#F2F0EA] hover:bg-[#E3E0D8] disabled:opacity-60 rounded-lg cursor-pointer"
              >
                Usar padrão
              </button>
            )}
          </div>
        </form>

        {/* Instructor password management */}
        <form
          onSubmit={(e) => void handleChangeInstructorPasscode(e)}
          className="bg-white border border-[#E3E0D8] rounded-xl p-6 space-y-3"
        >
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#9A6F1C]" aria-hidden="true" />
            <h3 className="font-editorial text-lg font-semibold text-[#17201B]">
              Alterar senha do Instrutor
            </h3>
          </div>
          {renderStatusLine(instructorState)}
          <p className="text-xs text-[#66736C]">
            Por segurança, recomendamos definir uma senha própria para o Painel
            do Instrutor antes de compartilhar o acesso.
          </p>
          <input
            type="password"
            value={newInstructorPass}
            onChange={(e) => setNewInstructorPass(e.target.value)}
            placeholder="Nova senha (mínimo 6 caracteres)"
            className="w-full px-3.5 py-2 text-sm border border-[#CDC8BC] rounded-lg focus:border-[#1B5E3C] focus:outline-none"
          />
          <input
            type="password"
            value={confirmInstructorPass}
            onChange={(e) => setConfirmInstructorPass(e.target.value)}
            placeholder="Confirme a nova senha"
            className="w-full px-3.5 py-2 text-sm border border-[#CDC8BC] rounded-lg focus:border-[#1B5E3C] focus:outline-none"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={savingInstructor}
              className="flex-1 py-2 px-4 text-xs font-semibold text-white bg-[#1B5E3C] hover:bg-[#14492E] disabled:opacity-60 rounded-lg cursor-pointer"
            >
              {savingInstructor ? 'Salvando…' : 'Atualizar senha'}
            </button>
            {instructorState === 'local' && canSyncCloud && (
              <button
                type="button"
                disabled={savingInstructor}
                onClick={() => void handlePublishLocal('instructor')}
                className="py-2 px-3 text-xs font-semibold text-[#0E281C] bg-[#D4A94E] hover:bg-[#E0B962] disabled:opacity-60 rounded-lg cursor-pointer"
              >
                Publicar na nuvem
              </button>
            )}
            {(instructorState === 'cloud' || instructorState === 'local') && (
              <button
                type="button"
                disabled={savingInstructor}
                onClick={() => void handleResetInstructorPasscode()}
                className="py-2 px-3 text-xs font-medium text-[#46534C] bg-[#F2F0EA] hover:bg-[#E3E0D8] disabled:opacity-60 rounded-lg cursor-pointer"
              >
                Usar padrão
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

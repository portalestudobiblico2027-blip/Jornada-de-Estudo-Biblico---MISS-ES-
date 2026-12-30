import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  HelpCircle,
  LayoutGrid,
  MessageSquare,
  ShieldCheck,
  Smartphone,
  UserCheck,
} from 'lucide-react';
import manualCover3d from '../assets/images/manual_cover_3d_1798608341693.jpg';
import {
  GUIDE_CHECKLIST,
  GUIDE_INSTRUCTOR_CITATION,
  GUIDE_META,
  GUIDE_PORTAL_SECTIONS,
  GUIDE_PURPOSE,
  GUIDE_STUDENT_FIELDS,
  GUIDE_TIPS,
} from '../lib/guideContent';
import { downloadCustomOrDefaultGuidePdf } from '../lib/guidePdf';
import { resolveAssetUrl } from '../lib/siteConfig';
import type { SiteConfig } from '../types';
import type { ActiveView } from './Header';

interface GuidePageProps {
  siteConfig: SiteConfig;
  onNavigateView: (view: ActiveView) => void;
  onJumpSection: (sectionId: string) => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

const SECTION_ICONS = [BookOpen, LayoutGrid, Calendar, Eye, UserCheck];
const STUDENT_ICONS = [
  LayoutGrid,
  BookOpen,
  Eye,
  CheckCircle2,
  FileText,
  Eye,
  MessageSquare,
  HelpCircle,
];

const CHAPTER_NAV = [
  { id: 'guia-objetivo', label: 'Objetivo' },
  { id: 'guia-secoes', label: 'Seções do Portal' },
  { id: 'guia-aluno', label: 'Área do Aluno' },
  { id: 'guia-dicas', label: 'Dicas e Checklist' },
  { id: 'guia-idealizador', label: 'Idealizador' },
];

export function GuidePage({
  siteConfig,
  onNavigateView,
  onJumpSection,
  onNotify,
}: GuidePageProps) {
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [readProgress, setReadProgress] = useState(0);
  const [coverFailed, setCoverFailed] = useState(false);
  const [studentFilter, setStudentFilter] = useState<
    'Todos' | 'Aba' | 'Painel da Visão Geral'
  >('Todos');

  const exportOptions = {
    instructorName: siteConfig.vision.instructorName || GUIDE_INSTRUCTOR_CITATION.name,
    instructorDept: siteConfig.vision.instructorDept || GUIDE_INSTRUCTOR_CITATION.department,
    logoUrl: siteConfig.hero.logoUrl,
    customPdfUrl: siteConfig.journey.manualPdfUrl,
    customPdfFileName: siteConfig.journey.manualPdfFileName,
  };

  useEffect(() => {
    const onScroll = () => {
      const total =
        document.documentElement.scrollHeight - window.innerHeight;
      if (total <= 0) {
        setReadProgress(0);
        return;
      }
      const pct = Math.min(100, Math.max(0, (window.scrollY / total) * 100));
      setReadProgress(pct);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleDownloadPdf = async () => {
    setDownloadingPdf(true);
    try {
      await downloadCustomOrDefaultGuidePdf(exportOptions);
      onNotify('Manual em PDF baixado com sucesso!', 'success');
    } catch {
      onNotify('Não foi possível baixar o PDF do manual agora.', 'error');
    } finally {
      setDownloadingPdf(false);
    }
  };

  const scrollToAnchor = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const filteredStudentFields =
    studentFilter === 'Todos'
      ? GUIDE_STUDENT_FIELDS
      : GUIDE_STUDENT_FIELDS.filter((f) => f.group === studentFilter);

  return (
    <main className="w-full bg-[#FAF9F6] text-[#17201B]">
      {/* Reading progress bar */}
      <div
        aria-hidden="true"
        className="fixed top-16 left-0 right-0 z-30 h-[2px] bg-[#E3E0D8]/60 pointer-events-none"
      >
        <div
          className="h-full bg-[#D4A94E] transition-[transform] duration-150 origin-left"
          style={{ transform: `scaleX(${readProgress / 100})` }}
        />
      </div>

      {/* ─── Hero Editorial com Capa 3D 4K Ultrarrealista ─── */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#0E281C] via-[#133525] to-[#1A4631] text-[#FAF9F6]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 right-0 w-[520px] h-[520px] rounded-full bg-[#D4A94E]/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-32 -left-24 w-[420px] h-[420px] rounded-full bg-[#2E7D54]/20 blur-3xl"
        />

        <div className="relative max-w-6xl mx-auto px-5 sm:px-8 pt-10 pb-16 sm:pt-14 sm:pb-20">
          <div className="mb-8">
            <button
              type="button"
              onClick={() => onNavigateView('public')}
              className="inline-flex items-center gap-2 text-xs font-medium text-[#D8E3DC] hover:text-[#E5C170] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Voltar à página principal</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-7 space-y-5">
              <p className="text-xs font-semibold tracking-[0.18em] uppercase text-[#E5C170]">
                {GUIDE_META.eyebrow}
              </p>

              <h1 className="font-editorial text-4xl sm:text-5xl lg:text-[3.35rem] font-semibold leading-[1.08] text-[#FAF9F6] [text-wrap:balance]">
                {GUIDE_META.title}
              </h1>

              <p className="text-base sm:text-lg leading-relaxed text-[#D8E3DC] max-w-2xl">
                {GUIDE_META.subtitle}
              </p>

              <p className="text-xs text-[#C7D4CC] flex flex-wrap items-center gap-x-2 gap-y-1">
                <span>1ª Jornada de Estudo Bíblico 2027</span>
                <span aria-hidden="true">·</span>
                <span>Idealização e ministração: {GUIDE_META.instructor}</span>
                <span aria-hidden="true">·</span>
                <span>{GUIDE_META.edition}</span>
              </p>

              <div className="pt-3 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => void handleDownloadPdf()}
                  disabled={downloadingPdf}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm font-semibold text-[#0E281C] bg-[#D4A94E] hover:bg-[#E0B962] disabled:opacity-70 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {downloadingPdf
                      ? 'Baixando Manual em PDF…'
                      : 'Baixar Manual em PDF'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => scrollToAnchor('guia-objetivo')}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm font-medium text-[#FAF9F6] border border-white/25 hover:border-[#E5C170] hover:bg-white/5 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Ler passo a passo</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="pt-5 border-t border-white/15 max-w-xl">
                <blockquote className="font-editorial italic text-base sm:text-lg text-[#FAF9F6] leading-relaxed">
                  {GUIDE_META.quote}
                </blockquote>
                <p className="mt-1.5 text-xs tracking-widest uppercase text-[#E5C170]">
                  {GUIDE_META.quoteRef}
                </p>
              </div>
            </div>

            {/* 3D Ultra-Realistic 4K Hardcover Manual Display */}
            <div className="lg:col-span-5 flex justify-center lg:justify-end">
              <figure className="relative w-full max-w-[360px]">
                <div className="relative overflow-hidden rounded-2xl border border-[#D4A94E]/45 shadow-[0_32px_70px_-20px_rgba(0,0,0,0.65)] bg-[#0A1E15]">
                  {coverFailed ? (
                    <div className="aspect-[3/4] w-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#0E281C] to-[#1B5E3C]">
                      <BookOpen
                        className="w-12 h-12 text-[#D4A94E] mb-4"
                        aria-hidden="true"
                      />
                      <p className="font-editorial text-2xl font-semibold text-[#FAF9F6]">
                        Manual de Instrução de Uso
                      </p>
                    </div>
                  ) : (
                    <img
                      src={manualCover3d}
                      alt="Capa em 3D ultrarrealista do Manual de Instrução de Uso da 1ª Jornada de Estudo Bíblico 2027"
                      referrerPolicy="no-referrer"
                      onError={() => setCoverFailed(true)}
                      className="w-full aspect-[3/4] object-cover block"
                    />
                  )}

                  {/* Measured editorial scrim for crisp cover typography overlay */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[#07160F]/85 via-[#07160F]/45 to-transparent"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-[#07160F]/92 via-[#07160F]/55 to-transparent"
                  />

                  <div className="absolute inset-x-0 top-0 p-5 flex items-center justify-between gap-2">
                    <span className="text-[10px] font-semibold tracking-[0.2em] uppercase text-[#E5C170]">
                      Manual Oficial
                    </span>
                    <img
                      src={resolveAssetUrl(siteConfig.hero.logoUrl)}
                      alt={siteConfig.hero.logoAlt || 'Logotipo Secretaria de Missões'}
                      referrerPolicy="no-referrer"
                      className="w-10 h-10 object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]"
                    />
                  </div>

                  <div className="absolute inset-x-0 bottom-0 p-5 text-center">
                    <p className="font-editorial text-lg font-semibold text-[#FAF9F6] leading-tight">
                      1ª Jornada de Estudo Bíblico 2027
                    </p>
                    <p className="mt-1 text-[10px] tracking-[0.18em] uppercase text-[#E5C170]">
                      Guia do Portal e da Área do Aluno
                    </p>
                  </div>
                </div>
                <figcaption className="mt-3 text-center font-editorial italic text-xs text-[#C7D4CC]">
                  Edição ilustrada oficial · Departamento de Missões
                </figcaption>
              </figure>
            </div>
          </div>
        </div>
      </section>

      {/* ─── Sumário / Navegação Rápida por Capítulos ─── */}
      <div className="bg-white border-b border-[#E3E0D8]">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-4">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#9A6F1C]">
            Sumário rápido
          </p>
          <nav
            aria-label="Capítulos do manual"
            className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs sm:text-sm font-medium text-[#46534C]"
          >
            {CHAPTER_NAV.map((ch, idx) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => scrollToAnchor(ch.id)}
                className="inline-flex items-center gap-1.5 hover:text-[#1B5E3C] transition-colors whitespace-nowrap cursor-pointer"
              >
                <span className="font-mono text-[11px] text-[#9A6F1C] tabular-nums">
                  0{idx + 1}.
                </span>
                <span>{ch.label}</span>
              </button>
            ))}
          </nav>
        </div>
      </div>

      {/* ─── 01. Objetivo Principal, Finalidade e Benefícios ─── */}
      <section
        id="guia-objetivo"
        className="max-w-6xl mx-auto px-5 sm:px-8 py-16 sm:py-20"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          <div className="lg:col-span-5 space-y-8">
            <div>
              <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#9A6F1C] mb-2">
                Apresentação
              </p>
              <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#17201B] leading-tight">
                {GUIDE_PURPOSE.objectiveTitle} e {GUIDE_PURPOSE.purposeTitle}
              </h2>
            </div>

            <div className="space-y-6">
              <div>
                <h3 className="font-editorial text-xl font-semibold text-[#1B5E3C] mb-2">
                  {GUIDE_PURPOSE.objectiveTitle}
                </h3>
                <p className="text-sm sm:text-base leading-relaxed text-[#46534C]">
                  {GUIDE_PURPOSE.objectiveText}
                </p>
              </div>
              <div className="pt-6 border-t border-[#E3E0D8]">
                <h3 className="font-editorial text-xl font-semibold text-[#1B5E3C] mb-2">
                  {GUIDE_PURPOSE.purposeTitle}
                </h3>
                <p className="text-sm sm:text-base leading-relaxed text-[#46534C]">
                  {GUIDE_PURPOSE.purposeText}
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#66736C] mb-4">
              Principais benefícios para você
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {GUIDE_PURPOSE.benefits.map((b) => (
                <article
                  key={b.num}
                  className="bg-white border border-[#E3E0D8] rounded-xl p-5"
                >
                  <p className="font-mono text-xs font-semibold text-[#9A6F1C] tabular-nums mb-2">
                    {b.num}
                  </p>
                  <h3 className="font-editorial text-lg font-semibold text-[#17201B]">
                    {b.title}
                  </h3>
                  <p className="mt-1.5 text-xs sm:text-sm leading-relaxed text-[#46534C]">
                    {b.desc}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ─── 02. Como usar cada seção do Portal (ONE PAGE) ─── */}
      <section
        id="guia-secoes"
        className="bg-white border-y border-[#E3E0D8] py-16 sm:py-20"
      >
        <div className="max-w-6xl mx-auto px-5 sm:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
            <div>
              <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#9A6F1C] mb-2">
                Parte 1 · Página Principal (ONE PAGE)
              </p>
              <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#17201B]">
                Como usar cada seção do portal
              </h2>
            </div>
            <p className="text-sm text-[#46534C] max-w-md">
              Instruções práticas para navegar com facilidade por Projeto,
              Cursos, Calendário, Mural e Inscrição.
            </p>
          </div>

          <div className="space-y-6">
            {GUIDE_PORTAL_SECTIONS.map((sec, idx) => {
              const Icon = SECTION_ICONS[idx % SECTION_ICONS.length];
              return (
                <article
                  key={sec.id}
                  id={sec.anchor}
                  className="bg-[#FAF9F6] border border-[#E3E0D8] rounded-xl p-6 sm:p-8"
                >
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-start">
                    <div className="lg:col-span-4 space-y-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-[#ECF4EF] text-[#1B5E3C] flex items-center justify-center shrink-0">
                          <Icon className="w-5 h-5" aria-hidden="true" />
                        </div>
                        <p className="text-xs text-[#66736C] flex items-center gap-1.5">
                          <span className="font-mono font-semibold text-[#9A6F1C] tabular-nums">
                            {sec.chapter}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{sec.subtitle}</span>
                        </p>
                      </div>
                      <h3 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#17201B]">
                        {sec.title}
                      </h3>
                      <p className="text-sm leading-relaxed text-[#46534C]">
                        {sec.summary}
                      </p>
                      {sec.portalSectionId && (
                        <button
                          type="button"
                          onClick={() => onJumpSection(sec.portalSectionId!)}
                          className="inline-flex items-center gap-1.5 pt-1 text-xs font-semibold text-[#1B5E3C] hover:text-[#14492E] cursor-pointer"
                        >
                          <span>Ir para a seção {sec.title}</span>
                          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>

                    <div className="lg:col-span-8 space-y-4">
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#66736C]">
                        Passo a passo
                      </p>
                      <ol className="space-y-3">
                        {sec.steps.map((step, sIdx) => (
                          <li
                            key={sIdx}
                            className="flex items-start gap-3 text-sm leading-relaxed text-[#17201B]"
                          >
                            <span className="font-mono text-xs font-semibold text-[#1B5E3C] bg-[#ECF4EF] rounded-md w-6 h-6 inline-flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                              {sIdx + 1}
                            </span>
                            <span>{step}</span>
                          </li>
                        ))}
                      </ol>
                      <div className="pt-3 border-t border-[#E3E0D8] text-xs sm:text-sm italic text-[#1B5E3C]">
                        <strong className="not-italic font-semibold">
                          Dica prática:
                        </strong>{' '}
                        {sec.tip}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* ─── 03. Guia Completo da Área do Aluno (8 Campos) ─── */}
      <section
        id="guia-aluno"
        className="max-w-6xl mx-auto px-5 sm:px-8 py-16 sm:py-20"
      >
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div>
            <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#9A6F1C] mb-2">
              Parte 2 · Ambiente Exclusivo do Participante
            </p>
            <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#17201B]">
              Área do Aluno: guia de cada campo
            </h2>
            <p className="mt-2 text-sm sm:text-base text-[#46534C] max-w-2xl">
              Clique em “Área do Aluno” no topo do portal e entre com sua conta
              Google verificada. Abaixo está o resumo explicativo de cada aba e
              painel interno.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Filtrar campos da Área do Aluno"
            className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F2F0EA] border border-[#E3E0D8] rounded-lg self-start lg:self-auto"
          >
            {(['Todos', 'Aba', 'Painel da Visão Geral'] as const).map((g) => (
              <button
                key={g}
                type="button"
                role="tab"
                aria-selected={studentFilter === g}
                onClick={() => setStudentFilter(g)}
                className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  studentFilter === g
                    ? 'bg-white text-[#17201B] shadow-sm'
                    : 'text-[#46534C] hover:text-[#17201B]'
                }`}
              >
                {g === 'Todos'
                  ? 'Todos (8)'
                  : g === 'Aba'
                  ? 'Abas (5)'
                  : 'Painéis da Visão Geral (3)'}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
          {filteredStudentFields.map((field) => {
            const origIdx = GUIDE_STUDENT_FIELDS.findIndex(
              (f) => f.id === field.id
            );
            const Icon = STUDENT_ICONS[origIdx % STUDENT_ICONS.length];
            return (
              <article
                key={field.id}
                className="bg-white border border-[#E3E0D8] rounded-xl p-6 sm:p-7 flex flex-col justify-between gap-5"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-[#ECF4EF] text-[#1B5E3C] flex items-center justify-center shrink-0">
                        <Icon className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <div>
                        <p className="text-[11px] font-medium text-[#9A6F1C]">
                          {field.group}
                        </p>
                        <h3 className="font-editorial text-2xl font-semibold text-[#17201B] leading-snug">
                          {field.title}
                        </h3>
                      </div>
                    </div>
                    <span className="font-mono text-xs font-semibold text-[#9A6F1C]/80">
                      {field.chapter}
                    </span>
                  </div>

                  <p className="text-sm leading-relaxed text-[#46534C]">
                    {field.purpose}
                  </p>

                  <ul className="space-y-2 pt-3 border-t border-[#E3E0D8]">
                    {field.howToUse.map((line, i) => (
                      <li
                        key={i}
                        className="flex items-start gap-2.5 text-xs sm:text-sm leading-relaxed text-[#17201B]"
                      >
                        <CheckCircle2
                          className="w-4 h-4 text-[#1B5E3C] shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <p className="pt-3 border-t border-[#E3E0D8] text-xs font-medium text-[#9A6F1C]">
                  {field.highlight}
                </p>
              </article>
            );
          })}
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => onNavigateView('student')}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#1B5E3C] hover:bg-[#14492E] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <span>Abrir minha Área do Aluno</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onJumpSection('inscricao')}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium text-[#17201B] bg-white border border-[#CDC8BC] hover:border-[#1B5E3C] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <span>Ainda não me inscrevi</span>
          </button>
        </div>
      </section>

      {/* ─── 04. Dicas Práticas, LGPD e Checklist ─── */}
      <section
        id="guia-dicas"
        className="bg-[#0F2A1E] text-[#FAF9F6] py-16 sm:py-20"
      >
        <div className="max-w-6xl mx-auto px-5 sm:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            <div className="lg:col-span-6 space-y-6">
              <div>
                <p className="text-xs font-semibold tracking-[0.16em] uppercase text-[#E5C170] mb-2">
                  Boas práticas e segurança
                </p>
                <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#FAF9F6]">
                  Dicas para aproveitar ao máximo
                </h2>
              </div>

              <div className="space-y-5">
                {GUIDE_TIPS.map((tip, idx) => {
                  const Icon =
                    idx === 0 ? Smartphone : idx === 1 ? UserCheck : ShieldCheck;
                  return (
                    <div
                      key={tip.title}
                      className="flex items-start gap-4 pb-5 border-b border-white/10 last:border-b-0 last:pb-0"
                    >
                      <div className="w-9 h-9 rounded-lg bg-white/10 text-[#E5C170] flex items-center justify-center shrink-0 mt-0.5">
                        <Icon className="w-4 h-4" aria-hidden="true" />
                      </div>
                      <div>
                        <h3 className="font-editorial text-lg font-semibold text-white">
                          {tip.title}
                        </h3>
                        <p className="mt-1 text-sm leading-relaxed text-[#D2DFD7]">
                          {tip.text}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-6 bg-white text-[#17201B] rounded-2xl p-6 sm:p-8 shadow-xl">
              <p className="text-xs font-semibold tracking-widest uppercase text-[#9A6F1C] mb-2">
                Lista de verificação
              </p>
              <h3 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#17201B] mb-5">
                Checklist rápido do aluno
              </h3>

              <ol className="space-y-3.5">
                {GUIDE_CHECKLIST.map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-3 text-sm leading-relaxed text-[#17201B]"
                  >
                    <span className="font-mono text-xs font-semibold text-[#1B5E3C] bg-[#ECF4EF] rounded-md w-6 h-6 inline-flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                      0{idx + 1}
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ol>

              <div className="mt-7 pt-5 border-t border-[#E3E0D8] flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => void handleDownloadPdf()}
                  disabled={downloadingPdf}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#1B5E3C] hover:bg-[#14492E] disabled:opacity-70 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {downloadingPdf ? 'Gerando PDF…' : 'Baixar cópia em PDF'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateView('public')}
                  className="px-4 py-2.5 text-sm font-medium text-[#17201B] bg-white border border-[#CDC8BC] hover:border-[#1B5E3C] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  Ir para o portal
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── 05. Página Final: Citação sobre o Idealizador e Instrutor ─── */}
      <section
        id="guia-idealizador"
        className="bg-[#FAF9F6] py-16 sm:py-24"
      >
        <div className="max-w-4xl mx-auto px-5 sm:px-8">
          <article className="bg-white border-2 border-[#0E281C] rounded-2xl p-2 sm:p-3 shadow-[0_24px_60px_-24px_rgba(14,40,28,0.28)]">
            <div className="border border-[#D4A94E] rounded-xl overflow-hidden bg-[#FAF9F6]">
              {/* Ceremonial Header */}
              <div className="bg-[#0E281C] text-[#FAF9F6] px-6 sm:px-10 py-10 text-center border-b-4 border-[#D4A94E]">
                <img
                  src={resolveAssetUrl(siteConfig.hero.logoUrl)}
                  alt={siteConfig.hero.logoAlt || 'Logotipo oficial Secretaria de Missões'}
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 sm:w-20 sm:h-20 object-contain mx-auto mb-4 drop-shadow-[0_6px_14px_rgba(0,0,0,0.4)]"
                />
                <p className="text-[11px] font-semibold tracking-[0.2em] uppercase text-[#E5C170]">
                  {GUIDE_INSTRUCTOR_CITATION.eyebrow}
                </p>
                <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#FAF9F6] mt-2 leading-tight">
                  {GUIDE_INSTRUCTOR_CITATION.title}
                </h2>
                <p className="mt-2 text-sm sm:text-base text-[#D8E3DC]">
                  {exportOptions.instructorName} · {exportOptions.instructorDept}
                </p>
              </div>

              {/* Epigraph & Tribute Content */}
              <div className="px-6 sm:px-12 py-10 sm:py-12 space-y-8">
                <blockquote className="bg-white border border-[#E3E0D8] border-l-4 border-l-[#D4A94E] rounded-r-xl px-6 py-5 text-center">
                  <p className="font-editorial italic text-base sm:text-lg text-[#0E281C] leading-relaxed">
                    {GUIDE_INSTRUCTOR_CITATION.epigraph}
                  </p>
                  <footer className="mt-2 text-xs font-semibold tracking-[0.16em] uppercase text-[#9A6F1C]">
                    {GUIDE_INSTRUCTOR_CITATION.epigraphRef}
                  </footer>
                </blockquote>

                <div className="space-y-4 text-sm sm:text-base leading-relaxed text-[#17201B] text-justify">
                  {GUIDE_INSTRUCTOR_CITATION.paragraphs.map((para, idx) => (
                    <p key={idx}>
                      {para.replaceAll(
                        GUIDE_INSTRUCTOR_CITATION.name,
                        exportOptions.instructorName
                      )}
                    </p>
                  ))}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                  {GUIDE_INSTRUCTOR_CITATION.pillars.map((pil) => (
                    <div
                      key={pil.num}
                      className="bg-white border border-[#D4A94E]/60 rounded-xl p-5"
                    >
                      <p className="font-mono text-xs font-semibold text-[#9A6F1C] tabular-nums mb-1.5">
                        {pil.num}
                      </p>
                      <h3 className="font-editorial text-lg font-semibold text-[#0E281C] leading-snug">
                        {pil.title}
                      </h3>
                      <p className="mt-1.5 text-xs sm:text-sm leading-relaxed text-[#46534C]">
                        {pil.desc}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Signature & Gratitude Block */}
                <div className="pt-8 border-t border-[#D4A94E]/60 text-center space-y-4">
                  <p className="font-editorial italic text-sm sm:text-base text-[#46534C] max-w-xl mx-auto">
                    {GUIDE_INSTRUCTOR_CITATION.closingNote}
                  </p>
                  <div className="pt-4">
                    <div
                      aria-hidden="true"
                      className="w-48 h-px bg-[#0E281C] mx-auto mb-3"
                    />
                    <p className="font-editorial text-2xl font-semibold text-[#0E281C]">
                      {exportOptions.instructorName}
                    </p>
                    <p className="text-xs sm:text-sm font-semibold text-[#1B5E3C] mt-0.5">
                      {GUIDE_INSTRUCTOR_CITATION.signatureSubtitle}
                    </p>
                    <p className="text-xs text-[#66736C] mt-0.5">
                      {exportOptions.instructorDept} · Edição Oficial 2027
                    </p>
                  </div>

                  <div className="pt-6 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => void handleDownloadPdf()}
                      disabled={downloadingPdf}
                      className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#1B5E3C] hover:bg-[#14492E] disabled:opacity-70 rounded-lg transition-colors cursor-pointer"
                    >
                      <Download className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {downloadingPdf
                          ? 'Baixando PDF…'
                          : 'Baixar Manual completo (PDF)'}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </article>
        </div>
      </section>
    </main>
  );
}

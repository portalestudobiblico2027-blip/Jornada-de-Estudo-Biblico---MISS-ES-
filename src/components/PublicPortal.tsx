import React, { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  addDoc,
  collection,
  doc,
  increment,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Download,
  Eye,
  FileText,
  Globe,
  HelpCircle,
  Lock,
  MessageSquare,
  Pin,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import {
  clampStr,
  db,
  formatFriendlyFirestoreError,
  generateProtocol,
  handleFirestoreError,
} from '../lib/firebase';
import { getTextStyleClass, resolveAssetUrl } from '../lib/siteConfig';
import { isDemoId, normalizeCourseId } from '../lib/demoData';
import { downloadMaterialPdf } from '../lib/pdf';
import { downloadCustomOrDefaultGuidePdf } from '../lib/guidePdf';
import manualCover3d from '../assets/images/manual_cover_3d_1798608341693.jpg';
import {
  OperationType,
  type Announcement,
  type Course,
  type CourseLevel,
  type Doubt,
  type Quiz,
  type Registration,
  type SiteConfig,
  type StudyMaterial,
} from '../types';
import type { ActiveView } from './Header';
import { SpecialMaterialRequestModal } from './SpecialMaterialRequestModal';

interface PublicPortalProps {
  siteConfig: SiteConfig;
  courses: Course[];
  announcements: Announcement[];
  materials: StudyMaterial[];
  doubts: Doubt[];
  quizzes: Quiz[];
  user: User | null;
  myRegistrations: Registration[];
  selectedCourseId: string;
  loadingData: boolean;
  onSelectCourse: (courseId: string) => void;
  onSignIn: () => Promise<void>;
  authSigningIn?: boolean;
  authError?: string | null;
  onNavigateView: (view: ActiveView) => void;
  onOpenLgpd: () => void;
  onRegistrationCreated: (created?: Registration) => Promise<void>;
  onAnnouncementViewed: (id: string) => Promise<void>;
  isStaff: boolean;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

const SPEC_ICONS = [Calendar, Clock, Globe, FileText, Users];
const PILLAR_ICONS = [BookOpen, FileText, MessageSquare, HelpCircle];

/**
 * Renders the hero title in uppercase while keeping ordinals like "1ª" / "2ª"
 * strictly as raised feminine/masculine ordinal indicators (never "1A").
 */
function renderHeroTitleWithOrdinals(raw: string): React.ReactNode {
  const normalized = raw.replace(/\b(\d+)[aA](?=\s|$)/g, '$1ª');
  const parts = normalized.split(/(\d+[ªº])/g);
  return parts.map((part, idx) => {
    const match = part.match(/^(\d+)([ªº])$/);
    if (!match) {
      return <React.Fragment key={idx}>{part.toUpperCase()}</React.Fragment>;
    }
    const [, digits, ord] = match;
    return (
      <span key={idx} className="inline-block whitespace-nowrap">
        <span>{digits}</span>
        <sup className="normal-case align-super font-black text-[0.58em] leading-none ml-[0.02em] top-[-0.04em]">
          {ord}
        </sup>
      </span>
    );
  });
}



function levelTopBarClass(level: CourseLevel): string {
  if (level === 'Básico') return 'bg-[#1B5E3C]';
  if (level === 'Intermediário') return 'bg-[#9A6F1C]';
  return 'bg-[#2C3E4A]';
}

function levelTextClass(level: CourseLevel): string {
  if (level === 'Básico') return 'text-[#1B5E3C]';
  if (level === 'Intermediário') return 'text-[#9A6F1C]';
  return 'text-[#2C3E4A]';
}

interface EnrollmentStatusMeta {
  code: 'ativa' | 'abertas' | 'ultimas' | 'lotada' | 'encerrada';
  label: string;
  shortLabel: string;
  dotClass: string;
  boxClass: string;
  barClass: string;
  countClass: string;
  pulse: boolean;
}

function getEnrollmentStatusMeta(
  course: Course,
  seatsLeft: number,
  isAlreadyEnrolled: boolean
): EnrollmentStatusMeta {
  if (isAlreadyEnrolled) {
    return {
      code: 'ativa',
      label: 'Inscrição ativa',
      shortLabel: 'ATIVA',
      dotClass: 'bg-[#2563EB]',
      boxClass: 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8]',
      barClass: 'bg-[#2563EB]',
      countClass: 'text-[#1D4ED8]',
      pulse: false,
    };
  }
  if (course.status === 'Encerrado') {
    return {
      code: 'encerrada',
      label: 'Inscrições encerradas',
      shortLabel: 'ENCERRADA',
      dotClass: 'bg-[#64748B]',
      boxClass: 'bg-[#F1F5F9] border-[#CBD5E1] text-[#475569]',
      barClass: 'bg-[#64748B]',
      countClass: 'text-[#475569]',
      pulse: false,
    };
  }
  if (course.status === 'Lotado' || seatsLeft <= 0) {
    return {
      code: 'lotada',
      label: 'Turma lotada',
      shortLabel: 'LOTADA',
      dotClass: 'bg-[#DC2626]',
      boxClass: 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]',
      barClass: 'bg-[#DC2626]',
      countClass: 'text-[#991B1B]',
      pulse: false,
    };
  }
  const lowThreshold = Math.max(8, Math.round(course.capacity * 0.15));
  if (seatsLeft <= lowThreshold) {
    return {
      code: 'ultimas',
      label: 'Últimas vagas',
      shortLabel: 'ÚLTIMAS VAGAS',
      dotClass: 'bg-[#D97706]',
      boxClass: 'bg-[#FFFBEB] border-[#F3D58D] text-[#9A6F1C]',
      barClass: 'bg-[#D97706]',
      countClass: 'text-[#9A6F1C]',
      pulse: true,
    };
  }
  return {
    code: 'abertas',
    label: 'Inscrições abertas',
    shortLabel: 'ABERTAS',
    dotClass: 'bg-[#0D9488]',
    boxClass: 'bg-[#F0FDFA] border-[#99F6E4] text-[#0F766E]',
    barClass: 'bg-[#0D9488]',
    countClass: 'text-[#0F766E]',
    pulse: true,
  };
}

export function PublicPortal({
  siteConfig,
  courses,
  announcements,
  materials,
  doubts,
  quizzes,
  user,
  myRegistrations,
  selectedCourseId,
  loadingData,
  onSelectCourse,
  onSignIn,
  authSigningIn = false,
  authError = null,
  onNavigateView,
  onOpenLgpd,
  onRegistrationCreated,
  onAnnouncementViewed,
  isStaff,
  onNotify,
}: PublicPortalProps) {
  const tx = (key: string) => getTextStyleClass(siteConfig.textStyles, key);
  const [levelFilter, setLevelFilter] = useState<'Todos' | CourseLevel>('Todos');
  const [doubtFilter, setDoubtFilter] = useState<'Todas' | 'Respondida' | 'Em andamento'>('Todas');
  const [expandedCourseId, setExpandedCourseId] = useState<string | null>(null);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [openAnnouncement, setOpenAnnouncement] = useState<Announcement | null>(
    null
  );
  const [requestMaterial, setRequestMaterial] = useState<StudyMaterial | null>(
    null
  );
  const [viewedIds, setViewedIds] = useState<Set<string>>(() => new Set());
  const [copiedProtocol, setCopiedProtocol] = useState(false);

  // Registration form state
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [church, setChurch] = useState('');
  const [lgpdAccepted, setLgpdAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmedProtocol, setConfirmedProtocol] = useState<{
    protocol: string;
    courseTitle: string;
    isLocalOnly?: boolean;
  } | null>(null);
  const [formError, setFormError] = useState('');
  const [downloadingGuide, setDownloadingGuide] = useState(false);

  const guideExportOptions = {
    instructorName: siteConfig.vision.instructorName,
    instructorDept: siteConfig.vision.instructorDept,
    logoUrl: siteConfig.hero.logoUrl,
    customPdfUrl: siteConfig.journey.manualPdfUrl,
    customPdfFileName: siteConfig.journey.manualPdfFileName,
  };

  const handleDownloadGuide = async () => {
    if (downloadingGuide) return;
    setDownloadingGuide(true);
    try {
      const mode = await downloadCustomOrDefaultGuidePdf(guideExportOptions);
      onNotify(
        mode === 'custom'
          ? 'Manual de Instrução de Uso (PDF) baixado com sucesso.'
          : 'Manual de Instrução de Uso (PDF) gerado com sucesso.',
        'success'
      );
    } catch {
      onNotify('Não foi possível baixar o PDF do manual agora.', 'error');
    } finally {
      setDownloadingGuide(false);
    }
  };

  const resolvedFullName = fullName || user?.displayName || '';

  const levelCounts = useMemo(() => {
    return {
      Todos: courses.length,
      Básico: courses.filter((c) => c.level === 'Básico').length,
      Intermediário: courses.filter((c) => c.level === 'Intermediário').length,
      Avançado: courses.filter((c) => c.level === 'Avançado').length,
    };
  }, [courses]);

  const filteredCourses = useMemo(() => {
    if (levelFilter === 'Todos') return courses;
    return courses.filter((c) => c.level === levelFilter);
  }, [courses, levelFilter]);

  const sortedAnnouncements = useMemo(() => {
    return [...announcements].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      const aTime = a.createdAt?.toMillis?.() ?? 0;
      const bTime = b.createdAt?.toMillis?.() ?? 0;
      return bTime - aTime;
    });
  }, [announcements]);

  const selectedCourse = useMemo(
    () => courses.find((c) => c.id === selectedCourseId) || null,
    [courses, selectedCourseId]
  );

  const handleChooseCourseToRegister = (courseId: string) => {
    onSelectCourse(courseId);
    setConfirmedProtocol(null);
    setFormError('');
    const el = document.getElementById('inscricao');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleOpenAnnouncement = async (item: Announcement) => {
    setOpenAnnouncement(item);
    if (
      user &&
      user.emailVerified &&
      !isDemoId(item.id) &&
      !viewedIds.has(item.id)
    ) {
      setViewedIds((prev) => new Set(prev).add(item.id));
      await onAnnouncementViewed(item.id);
    }
  };

  const filteredDoubts = useMemo(() => {
    if (doubtFilter === 'Todas') return doubts;
    if (doubtFilter === 'Respondida') {
      return doubts.filter((d) => d.status === 'Respondida');
    }
    return doubts.filter((d) => d.status !== 'Respondida');
  }, [doubts, doubtFilter]);

  const enrolledCourseIds = useMemo(() => {
    const ids = new Set<string>();
    for (const reg of myRegistrations) {
      if (String(reg.status || '').trim().toLowerCase() === 'confirmada') {
        ids.add(normalizeCourseId(reg.courseId));
      }
    }
    return ids;
  }, [myRegistrations]);

  const canAccessMaterial = (mat: StudyMaterial): boolean =>
    isStaff || enrolledCourseIds.has(normalizeCourseId(mat.courseId));

  const handlePreviewDownloadPdf = (mat: StudyMaterial) => {
    if (!canAccessMaterial(mat)) {
      onNotify(
        'Este arquivo PDF está INDISPONÍVEL. É necessário estar matriculado neste curso ou solicitar liberação especial.',
        'error'
      );
      return;
    }
    try {
      downloadMaterialPdf(mat);
      onNotify(`Download iniciado: ${mat.title}`, 'success');
    } catch {
      onNotify('Não foi possível gerar o PDF agora.', 'error');
    }
  };

  const handleCopyProtocol = async (protocol: string) => {
    try {
      await navigator.clipboard.writeText(protocol);
      setCopiedProtocol(true);
      onNotify('Protocolo copiado para a área de transferência.', 'success');
      setTimeout(() => setCopiedProtocol(false), 2500);
    } catch {
      onNotify('Não foi possível copiar automaticamente. Anote o código acima.', 'error');
    }
  };

  const handleSubmitRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!user) {
      setFormError('Entre com sua conta Google para validar sua inscrição.');
      return;
    }

    if (!user.emailVerified) {
      setFormError(
        'Sua conta precisa ter um e-mail verificado para concluir a inscrição.'
      );
      return;
    }

    const course = courses.find((c) => c.id === selectedCourseId);
    if (!course) {
      setFormError('Selecione um curso disponível para prosseguir.');
      return;
    }

    if (course.status !== 'Aberto') {
      setFormError(
        'Este curso não está com inscrições abertas no momento. Escolha outra turma.'
      );
      return;
    }

    const alreadyEnrolled = myRegistrations.some(
      (r) =>
        normalizeCourseId(r.courseId) === normalizeCourseId(course.id) &&
        String(r.status || '').trim().toLowerCase() !== 'cancelada'
    );
    if (alreadyEnrolled) {
      setFormError(
        'Você já possui uma inscrição ativa neste curso. Acesse a Área do Aluno para acompanhar seus materiais.'
      );
      return;
    }

    const cleanName = clampStr(resolvedFullName, 120);
    const cleanPhone = clampStr(phone, 30);
    const cleanChurch = clampStr(church, 120);
    const cleanEmail = clampStr(user.email || '', 160);

    if (cleanName.length < 2) {
      setFormError('Informe seu nome completo (mínimo de 2 caracteres).');
      return;
    }
    if (cleanPhone.length < 6) {
      setFormError('Informe um telefone ou WhatsApp válido para contato.');
      return;
    }
    if (!lgpdAccepted) {
      setFormError(
        'É necessário aceitar a Política de Privacidade (LGPD) para concluir a inscrição.'
      );
      return;
    }

    if (isDemoId(course.id)) {
      const demoProtocol = generateProtocol();
      const demoReg: Registration = {
        id: `demo-reg-${course.id}-${Date.now()}`,
        protocol: demoProtocol,
        userId: user.uid,
        courseId: course.id,
        courseTitle: clampStr(course.title, 140),
        fullName: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        ...(cleanChurch ? { church: cleanChurch } : {}),
        lgpdAccepted: true,
        status: 'Confirmada',
      };
      await onRegistrationCreated(demoReg);
      setConfirmedProtocol({
        protocol: demoProtocol,
        courseTitle: course.title,
        isLocalOnly: true,
      });
      setPhone('');
      setChurch('');
      setLgpdAccepted(false);
      onNotify(
        `Inscrição registrada neste navegador (Protocolo ${demoProtocol}). Publique a grade na nuvem para sincronizar em todos os dispositivos.`,
        'success'
      );
      return;
    }

    setSubmitting(true);
    const protocol = generateProtocol();
    try {
      const docRef = await addDoc(collection(db, 'registrations'), {
        protocol,
        userId: user.uid,
        courseId: course.id,
        courseTitle: clampStr(course.title, 140),
        fullName: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        ...(cleanChurch ? { church: cleanChurch } : {}),
        lgpdAccepted: true,
        status: 'Confirmada',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (course.enrolledCount < course.capacity) {
        try {
          await updateDoc(doc(db, 'courses', course.id), {
            enrolledCount: increment(1),
          });
        } catch {
          // Non-fatal if course hit capacity concurrently
        }
      }

      const createdReg: Registration = {
        id: docRef.id,
        protocol,
        userId: user.uid,
        courseId: course.id,
        courseTitle: clampStr(course.title, 140),
        fullName: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        ...(cleanChurch ? { church: cleanChurch } : {}),
        lgpdAccepted: true,
        status: 'Confirmada',
      };

      setConfirmedProtocol({ protocol, courseTitle: course.title });
      setPhone('');
      setChurch('');
      setLgpdAccepted(false);
      await onRegistrationCreated(createdReg);
      onNotify(`Inscrição confirmada! Protocolo ${protocol}.`, 'success');
    } catch (err) {
      const msg = formatFriendlyFirestoreError(err);
      setFormError(msg);
      onNotify(msg, 'error');
      try {
        handleFirestoreError(err, OperationType.CREATE, 'registrations');
      } catch {
        // Error surfaced cleanly to user
      }
    } finally {
      setSubmitting(false);
    }
  };

  const leadAnnouncement = sortedAnnouncements[0] || null;
  const secondaryAnnouncements = sortedAnnouncements.slice(1);

  return (
    <main id="topo" className="w-full">
      {/* ─── 1. Hero Institucional Imersivo ─── */}
      <section
        id="projeto"
        className="relative overflow-hidden bg-gradient-to-br from-[#0E281C] via-[#133525] to-[#1A4631] text-[#FAF9F6]"
      >
        {/* Subtle warm-gold radial illumination */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 right-0 w-[520px] h-[520px] rounded-full bg-[#D4A94E]/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-32 -left-24 w-[420px] h-[420px] rounded-full bg-[#2E7D54]/20 blur-3xl"
        />

        <div className="relative max-w-6xl mx-auto px-5 sm:px-8 pt-12 pb-20 sm:pt-16 sm:pb-24 lg:pt-20 lg:pb-28">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-10 items-center">
            <div className="lg:col-span-8">
              <p className={`text-xs font-semibold tracking-[0.18em] uppercase text-[#E5C170] mb-4 ${tx('heroEyebrow')}`}>
                {siteConfig.hero.eyebrow}
              </p>
              <h1
                translate="no"
                className={`font-hero-arial-black notranslate [text-wrap:wrap] text-[1.18rem] sm:text-[2.1rem] md:text-[2.4rem] lg:text-[2.45rem] xl:text-[2.68rem] leading-[1.14] tracking-[0.005em] text-[#FAF9F6] ${
                  tx('heroTitle') || 'text-justify [text-align-last:left]'
                }`}
              >
                {renderHeroTitleWithOrdinals(siteConfig.hero.title)}
              </h1>
              <p className={`mt-5 text-base sm:text-lg leading-relaxed text-[#D8E3DC] max-w-2xl ${tx('heroSubtitle')}`}>
                {siteConfig.hero.subtitle}
              </p>
              <p className={`mt-5 text-sm text-[#C7D4CC] ${tx('heroInstructor')}`}>
                {siteConfig.hero.instructorLabel}{' '}
                <strong className="font-semibold text-white">
                  {siteConfig.hero.instructorName}
                </strong>
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <a
                  href="#inscricao"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm font-semibold text-[#0E281C] bg-[#D4A94E] hover:bg-[#E0B962] rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <span>{siteConfig.hero.primaryCta}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </a>
                <a
                  href="#cursos"
                  className="inline-flex items-center justify-center px-6 py-3.5 text-sm font-medium text-[#FAF9F6] border border-white/25 hover:border-[#E5C170] hover:bg-white/5 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  {siteConfig.hero.secondaryCta}
                </a>
              </div>
            </div>

            <div className="lg:col-span-4 flex justify-center lg:justify-end">
              <div className="w-full max-w-sm bg-white/[0.06] backdrop-blur-sm border border-white/15 rounded-2xl p-7 sm:p-8 text-center">
                <img
                  src={resolveAssetUrl(siteConfig.hero.logoUrl)}
                  alt={siteConfig.hero.logoAlt || 'Logotipo oficial da Secretaria de Missões — Romanos 10.15'}
                  referrerPolicy="no-referrer"
                  className="w-44 h-44 sm:w-48 sm:h-48 mx-auto object-contain drop-shadow-[0_14px_30px_rgba(0,0,0,0.32)]"
                />
                <div className="w-12 h-px bg-[#D4A94E]/60 mx-auto my-6" />
                <blockquote className={`font-editorial italic text-lg leading-relaxed text-[#FAF9F6] ${tx('heroQuote')}`}>
                  {siteConfig.hero.quote}
                </blockquote>
                <p className={`mt-3 text-xs font-medium tracking-widest uppercase text-[#E5C170] ${tx('heroQuoteRef')}`}>
                  {siteConfig.hero.quoteRef}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── Faixa Flutuante de Dados Gerais (PRD) ─── */}
      <div className="relative z-10 max-w-6xl mx-auto px-5 sm:px-8 -mt-10 sm:-mt-12">
        <div className="bg-white border border-[#E3E0D8] rounded-xl shadow-[0_18px_48px_-22px_rgba(14,40,28,0.2)] overflow-hidden">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-[#E3E0D8]">
            {siteConfig.specs.map((item, idx) => {
              const Icon = SPEC_ICONS[idx % SPEC_ICONS.length];
              return (
                <div
                  key={item.id || item.label}
                  className="px-5 py-5 flex flex-col items-start sm:items-center text-left sm:text-center gap-1.5"
                >
                  <Icon
                    className="w-4 h-4 text-[#1B5E3C] mb-0.5"
                    aria-hidden="true"
                  />
                  <p className={`w-full text-[11px] font-semibold tracking-wider uppercase text-[#66736C] ${tx('specsLabel')}`}>
                    {item.label}
                  </p>
                  <p className={`w-full text-sm sm:text-base font-semibold text-[#17201B] tabular-nums ${tx('specsValue')}`}>
                    {item.value}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* ─── 2. Visão do Projeto & Ministração ─── */}
      <section className="max-w-6xl mx-auto px-5 sm:px-8 py-16 sm:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          <div className="lg:col-span-7 space-y-6">
            <div>
              <p className={`text-xs font-semibold tracking-[0.16em] uppercase text-[#9A6F1C] mb-3 ${tx('visionEyebrow')}`}>
                {siteConfig.vision.eyebrow}
              </p>
              <h2 className={`font-editorial text-3xl sm:text-4xl font-semibold text-[#17201B] leading-tight ${tx('visionTitle')}`}>
                {siteConfig.vision.title}
              </h2>
            </div>
            <p className={`text-base leading-relaxed text-[#46534C] ${tx('visionDescription')}`}>
              {siteConfig.vision.description}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              {siteConfig.vision.pillars.map((pillar, idx) => {
                const Icon = PILLAR_ICONS[idx % PILLAR_ICONS.length];
                return (
                  <div
                    key={pillar.id || pillar.title}
                    className="bg-white border border-[#E3E0D8] rounded-xl p-5"
                  >
                    <div className="w-9 h-9 rounded-lg bg-[#ECF4EF] text-[#1B5E3C] flex items-center justify-center mb-3">
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <h3 className={`text-sm font-semibold text-[#17201B] ${tx('pillarsTitle')}`}>
                      {pillar.title}
                    </h3>
                    <p className={`mt-1 text-xs leading-relaxed text-[#46534C] ${tx('pillarsText')}`}>
                      {pillar.text}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          <aside className="lg:col-span-5 bg-white border border-[#E3E0D8] rounded-xl p-7 sm:p-8 space-y-6">
            <div>
              <p className={`text-xs font-semibold tracking-[0.16em] uppercase text-[#9A6F1C] mb-2 ${tx('instructorEyebrow')}`}>
                {siteConfig.vision.instructorEyebrow}
              </p>
              <h3 className={`font-editorial text-2xl font-semibold text-[#17201B] ${tx('instructorName')}`}>
                {siteConfig.vision.instructorName}
              </h3>
              <p className={`text-sm text-[#1B5E3C] font-medium mt-0.5 ${tx('instructorDept')}`}>
                {siteConfig.vision.instructorDept}
              </p>
            </div>
            <p className={`text-sm leading-relaxed text-[#46534C] ${tx('instructorBio')}`}>
              {siteConfig.vision.instructorBio}
            </p>
            <div className="pt-5 border-t border-[#E3E0D8] space-y-2.5 text-sm text-[#17201B]">
              {siteConfig.vision.highlights.map((hl, i) => (
                <p key={i} className="flex items-center gap-2.5">
                  <CheckCircle2
                    className="w-4 h-4 text-[#1B5E3C] shrink-0"
                    aria-hidden="true"
                  />
                  <span>{hl}</span>
                </p>
              ))}
            </div>
          </aside>
        </div>
      </section>

      {/* ─── 3. Como Funciona — Jornada do Aluno ─── */}
      <section
        id="como-funciona"
        className="bg-white border-y border-[#E3E0D8] py-16 sm:py-20"
      >
        <div className="max-w-6xl mx-auto px-5 sm:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
            <div>
              <p className={`text-xs font-semibold tracking-[0.16em] uppercase text-[#9A6F1C] mb-2 ${tx('journeyEyebrow')}`}>
                {siteConfig.journey.eyebrow}
              </p>
              <h2 className={`font-editorial text-3xl sm:text-4xl font-semibold text-[#17201B] ${tx('journeyTitle')}`}>
                {siteConfig.journey.title}
              </h2>
            </div>
            <p className={`text-sm text-[#46534C] max-w-md ${tx('journeySubtitle')}`}>
              {siteConfig.journey.subtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-10">
            {siteConfig.journey.steps.map((step) => (
              <div key={step.id || step.num} className="relative flex items-start gap-4">
                <div className="w-10 h-10 rounded-full bg-[#ECF4EF] border border-[#1B5E3C]/20 text-[#1B5E3C] font-mono text-xs font-semibold flex items-center justify-center shrink-0 tabular-nums">
                  {step.num}
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className={`font-editorial text-xl font-semibold text-[#17201B] ${tx('journeyStepTitle')}`}>
                    {step.title}
                  </h3>
                  <p className={`mt-1.5 text-sm leading-relaxed text-[#46534C] ${tx('journeyStepDesc')}`}>
                    {step.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {siteConfig.journey.showManualCard !== false && (
            <div className="mt-14 rounded-2xl border border-[#1D4432]/20 bg-[#0E281C] text-[#FAF9F6] overflow-hidden shadow-[0_18px_45px_rgba(14,40,28,0.16)]">
              <div className="grid grid-cols-1 md:grid-cols-12 items-center gap-6 p-6 sm:p-8">
                <div className="md:col-span-3 flex justify-center md:justify-start">
                  <button
                    type="button"
                    onClick={() => onNavigateView('guide')}
                    className="group relative w-32 sm:w-36 aspect-[3/4] rounded-lg overflow-hidden shadow-[0_16px_32px_rgba(0,0,0,0.45)] border border-[#D4A94E]/45 cursor-pointer transition-transform duration-300 hover:-translate-y-1"
                    aria-label="Abrir Manual de Instrução de Uso"
                  >
                    <img
                      src={manualCover3d}
                      alt="Capa 3D do Manual de Instrução de Uso"
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#081A12]/80 via-transparent to-[#081A12]/25" />
                    <div className="absolute inset-x-0 bottom-0 p-2.5 text-center">
                      <span className="block text-[9px] font-semibold tracking-[0.18em] uppercase text-[#E5C170]">
                        Manual Oficial
                      </span>
                      <span className="block font-editorial text-xs font-semibold text-white leading-tight mt-0.5">
                        Guia de Uso
                      </span>
                    </div>
                  </button>
                </div>

                <div className="md:col-span-9 text-center md:text-left">
                  <p className="text-[11px] font-semibold tracking-[0.18em] uppercase text-[#E5C170]">
                    {siteConfig.journey.manualEyebrow ||
                      'Guia do Participante · Edição 2027'}
                  </p>
                  <h3 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#FAF9F6] mt-2 leading-tight">
                    {siteConfig.journey.manualTitle ||
                      'Manual de Instrução de Uso do Portal'}
                  </h3>
                  <p className="mt-2.5 text-sm sm:text-base text-[#DCE5DF] leading-relaxed max-w-2xl">
                    {siteConfig.journey.manualDescription ||
                      'Consulte o passo a passo completo para usar cada seção do portal — Projeto, Cursos, Calendário, Mural e Inscrição — além de todos os recursos da Área do Aluno em leitura prática ou em PDF ilustrado.'}
                  </p>
                  <div className="mt-6 flex flex-wrap items-center justify-center md:justify-start gap-3">
                    <button
                      type="button"
                      onClick={() => onNavigateView('guide')}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#D4A94E] hover:bg-[#E0B962] text-[#0E281C] text-sm font-semibold transition-colors cursor-pointer"
                    >
                      <BookOpen className="w-4 h-4" aria-hidden="true" />
                      <span>Abrir Guia Completo</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDownloadGuide()}
                      disabled={downloadingGuide}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-white/25 bg-white/5 hover:bg-white/10 text-[#FAF9F6] text-sm font-medium transition-colors disabled:opacity-60 cursor-pointer"
                    >
                      <Download className="w-4 h-4 text-[#E5C170]" aria-hidden="true" />
                      <span>
                        {downloadingGuide ? 'Gerando PDF…' : 'Baixar Manual (PDF)'}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ─── 4. Catálogo de Cursos ─── */}
      <section
        id="cursos"
        className="max-w-6xl mx-auto px-5 sm:px-8 py-16 sm:py-20"
      >
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div>
            <p className={`text-xs font-semibold tracking-[0.16em] uppercase text-[#9A6F1C] mb-2 ${tx('coursesEyebrow')}`}>
              {siteConfig.coursesSection.eyebrow}
            </p>
            <h2 className={`font-editorial text-3xl sm:text-4xl font-semibold text-[#17201B] ${tx('coursesTitle')}`}>
              {siteConfig.coursesSection.title}
            </h2>
            <p className={`mt-2 text-base text-[#46534C] max-w-xl ${tx('coursesSubtitle')}`}>
              {siteConfig.coursesSection.subtitle}
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Filtrar cursos por nível"
            className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F2F0EA] border border-[#E3E0D8] rounded-lg self-start lg:self-auto"
          >
            {(['Todos', 'Básico', 'Intermediário', 'Avançado'] as const).map(
              (level) => (
                <button
                  key={level}
                  type="button"
                  role="tab"
                  aria-selected={levelFilter === level}
                  onClick={() => setLevelFilter(level)}
                  className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                    levelFilter === level
                      ? 'bg-white text-[#17201B] shadow-sm'
                      : 'text-[#46534C] hover:text-[#17201B]'
                  }`}
                >
                  {level} ({levelCounts[level]})
                </button>
              )
            )}
          </div>
        </div>

        {loadingData ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="bg-white border border-[#E3E0D8] rounded-xl p-6 h-80 animate-pulse"
              />
            ))}
          </div>
        ) : filteredCourses.length === 0 ? (
          <div className="bg-white border border-[#E3E0D8] rounded-xl p-10 text-center">
            <BookOpen
              className="w-8 h-8 text-[#9A6F1C] mx-auto mb-3"
              aria-hidden="true"
            />
            <h3 className="font-editorial text-xl font-semibold text-[#17201B] mb-2">
              {courses.length === 0
                ? 'Grade oficial em preparação'
                : 'Nenhum curso encontrado neste nível'}
            </h3>
            <p className="text-sm text-[#46534C] max-w-md mx-auto">
              {courses.length === 0
                ? 'A coordenação do Departamento de Missões está finalizando a publicação do catálogo de cursos para 2027.'
                : 'Selecione outro filtro de nível para visualizar os cursos disponíveis.'}
            </p>
            {courses.length === 0 && isStaff && (
              <button
                type="button"
                onClick={() => onNavigateView('admin')}
                className="mt-5 inline-flex items-center justify-center px-5 py-2.5 text-sm font-medium text-white bg-[#1B5E3C] hover:bg-[#14492E] rounded-lg transition-colors cursor-pointer"
              >
                Publicar grade no Painel Administrativo
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
            {filteredCourses.map((course) => {
              const seatsLeft = Math.max(
                0,
                course.capacity - course.enrolledCount
              );
              const occupancyPct = Math.min(
                100,
                Math.round(
                  (course.enrolledCount / Math.max(1, course.capacity)) * 100
                )
              );
              const isExpanded = expandedCourseId === course.id;
              const isAlreadyEnrolled = myRegistrations.some(
                (r) =>
                  normalizeCourseId(r.courseId) === normalizeCourseId(course.id) &&
                  String(r.status || '').trim().toLowerCase() !== 'cancelada'
              );
              const isAvailable = course.status === 'Aberto' && seatsLeft > 0;
              const statusMeta = getEnrollmentStatusMeta(
                course,
                seatsLeft,
                isAlreadyEnrolled
              );

              return (
                <article
                  key={course.id}
                  className={`bg-white border border-[#E3E0D8] rounded-xl overflow-hidden flex flex-col justify-between transition-shadow hover:shadow-[0_14px_34px_-20px_rgba(14,40,28,0.2)] ${
                    statusMeta.code === 'encerrada' ? 'opacity-90' : ''
                  }`}
                >
                  <div>
                    {/* Subtle level-coded top band */}
                    <div
                      className={`h-1.5 w-full ${levelTopBarClass(course.level)}`}
                      aria-hidden="true"
                    />
                    <div className="p-6">
                      {/* Distinct visual status indicator strip (never resembles CTA button) */}
                      <div className="flex items-start justify-between gap-2 mb-3">
                        <p className="text-xs text-[#66736C] flex flex-wrap items-center gap-x-1.5 gap-y-1">
                          <span
                            className={`font-semibold ${levelTextClass(
                              course.level
                            )}`}
                          >
                            Nível {course.level}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {course.durationMonths}{' '}
                            {course.durationMonths === 1 ? 'mês' : 'meses'}
                          </span>
                        </p>

                        <span
                          role="status"
                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase border rounded-sm whitespace-nowrap shrink-0 select-none ${statusMeta.boxClass}`}
                        >
                          <span className="relative flex h-1.5 w-1.5 shrink-0" aria-hidden="true">
                            {statusMeta.pulse && (
                              <span
                                className={`absolute inline-flex h-full w-full rounded-full opacity-60 animate-ping ${statusMeta.dotClass}`}
                              />
                            )}
                            <span
                              className={`relative inline-flex rounded-full h-1.5 w-1.5 ${statusMeta.dotClass}`}
                            />
                          </span>
                          <span>{statusMeta.shortLabel}</span>
                        </span>
                      </div>

                      <p className="text-[11px] text-[#66736C] tabular-nums">
                        Início previsto: {course.startDate}
                      </p>

                      <h3 className={`mt-2 font-editorial text-2xl font-semibold text-[#17201B] leading-snug ${tx('courseCardTitle')}`}>
                        {course.title}
                      </h3>

                      <p className={`mt-3 text-sm leading-relaxed text-[#46534C] ${tx('courseCardDesc')}`}>
                        {course.description}
                      </p>

                      <div className="mt-5">
                        <div className="flex items-center justify-between text-xs mb-1.5">
                          <span className="text-[#46534C]">
                            Ministração:{' '}
                            <strong className="font-medium text-[#17201B]">
                              {course.instructor}
                            </strong>
                          </span>
                          <span className={`font-mono font-semibold tabular-nums ${statusMeta.countClass}`}>
                            {statusMeta.code === 'encerrada'
                              ? 'Encerrada'
                              : statusMeta.code === 'lotada'
                              ? '0 vagas'
                              : `${seatsLeft} ${seatsLeft === 1 ? 'vaga' : 'vagas'}`}
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-[#F2F0EA] rounded-full overflow-hidden">
                          <div
                            className={`h-full transition-all duration-300 ${statusMeta.barClass}`}
                            style={{ width: `${Math.max(4, occupancyPct)}%` }}
                          />
                        </div>
                        <p className="mt-1.5 text-[11px] text-[#66736C] flex items-center justify-between tabular-nums">
                          <span>{course.enrolledCount} de {course.capacity} vagas preenchidas</span>
                          <span>{occupancyPct}%</span>
                        </p>
                      </div>

                      <div className="mt-5 pt-4 border-t border-[#E3E0D8]">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedCourseId(isExpanded ? null : course.id)
                          }
                          aria-expanded={isExpanded}
                          className="w-full flex items-center justify-between text-xs font-semibold text-[#1B5E3C] hover:text-[#14492E] cursor-pointer py-1"
                        >
                          <span>
                            {isExpanded
                              ? 'Ocultar objetivos e módulos'
                              : `Ver objetivos e ${course.modules.length} ${
                                  course.modules.length === 1
                                    ? 'módulo'
                                    : 'módulos'
                                }`}
                          </span>
                          {isExpanded ? (
                            <ChevronUp className="w-4 h-4" aria-hidden="true" />
                          ) : (
                            <ChevronDown
                              className="w-4 h-4"
                              aria-hidden="true"
                            />
                          )}
                        </button>

                        {isExpanded && (
                          <div className="mt-4 space-y-4 text-xs leading-relaxed text-[#46534C]">
                            <div>
                              <p className="font-semibold text-[#17201B] mb-1.5">
                                Objetivos de aprendizagem
                              </p>
                              <ul className="space-y-1.5 list-disc pl-4">
                                {course.objectives.map((obj, idx) => (
                                  <li key={idx}>{obj}</li>
                                ))}
                              </ul>
                            </div>
                            <div>
                              <p className="font-semibold text-[#17201B] mb-1.5">
                                Grade de módulos
                              </p>
                              <ul className="space-y-1.5">
                                {course.modules.map((mod, idx) => (
                                  <li key={idx} className="tabular-nums">
                                    {mod}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="px-6 py-4 bg-[#FAF9F6] border-t border-[#E3E0D8]">
                    {isAlreadyEnrolled ? (
                      <button
                        type="button"
                        onClick={() => onNavigateView('student')}
                        className="w-full px-4 py-2.5 text-sm font-medium text-[#1B5E3C] bg-[#ECF4EF] hover:bg-[#dcebe2] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Acessar curso
                      </button>
                    ) : isAvailable ? (
                      <button
                        type="button"
                        onClick={() => handleChooseCourseToRegister(course.id)}
                        className="w-full px-4 py-2.5 text-sm font-semibold text-white bg-[#1B5E3C] hover:bg-[#14492E] shadow-sm rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Inscrever-se
                      </button>
                    ) : (
                      <span
                        aria-disabled="true"
                        className="block w-full text-center px-3.5 py-2.5 text-xs font-semibold uppercase tracking-wide text-[#64748B] bg-[#E9E7E1] rounded-lg whitespace-nowrap select-none"
                      >
                        {statusMeta.code === 'lotada' ? 'Indisponível' : 'Encerrada'}
                      </span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* ─── 5. Calendário Semestral ─── */}
      <section
        id="calendario"
        className="bg-white border-y border-[#E3E0D8] py-16 sm:py-20"
      >
        <div className="max-w-6xl mx-auto px-5 sm:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
            <div>
              <p className={`text-xs font-semibold tracking-[0.16em] uppercase text-[#9A6F1C] mb-2 ${tx('calendarEyebrow')}`}>
                {siteConfig.calendarSection.eyebrow}
              </p>
              <h2 className={`font-editorial text-3xl sm:text-4xl font-semibold text-[#17201B] ${tx('calendarTitle')}`}>
                {siteConfig.calendarSection.title}
              </h2>
            </div>
            <p className={`text-sm sm:text-base text-[#46534C] max-w-md ${tx('calendarSubtitle')}`}>
              {siteConfig.calendarSection.subtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {siteConfig.calendarSection.slots.map((slot) => (
              <div
                key={slot.id || slot.num}
                className="bg-[#FAF9F6] border border-[#E3E0D8] rounded-xl p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <span className="font-editorial text-3xl font-semibold text-[#1B5E3C]/30 tabular-nums">
                      {slot.num}
                    </span>
                    <span className="font-mono text-xs font-medium text-[#1B5E3C] tabular-nums">
                      {slot.month}
                    </span>
                  </div>
                  <h3 className={`font-editorial text-xl font-semibold text-[#17201B] ${tx('calendarSlotTitle')}`}>
                    {slot.title}
                  </h3>
                  <p className={`mt-2 text-sm leading-relaxed text-[#46534C] ${tx('calendarSlotDesc')}`}>
                    {slot.desc}
                  </p>
                </div>
                <p className="mt-5 pt-3 border-t border-[#E3E0D8] text-xs font-medium text-[#9A6F1C]">
                  {slot.deliverable}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── 6. Mural Virtual (Layout Editorial em 2 Níveis) ─── */}
      <section
        id="mural"
        className="max-w-6xl mx-auto px-5 sm:px-8 py-16 sm:py-20"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className={`text-xs font-semibold tracking-[0.16em] uppercase text-[#9A6F1C] mb-2 ${tx('muralEyebrow')}`}>
              {siteConfig.muralSection.eyebrow}
            </p>
            <h2 className={`font-editorial text-3xl sm:text-4xl font-semibold text-[#17201B] ${tx('muralTitle')}`}>
              {siteConfig.muralSection.title}
            </h2>
          </div>
          <p className={`text-sm text-[#46534C] ${tx('muralSubtitle')}`}>
            {siteConfig.muralSection.subtitle}
          </p>
        </div>

        {!leadAnnouncement ? (
          <div className="bg-white border border-[#E3E0D8] rounded-xl p-10 text-center">
            <p className="text-sm text-[#46534C]">
              Nenhum aviso publicado no mural até o momento.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Lead Announcement */}
            <button
              type="button"
              onClick={() => void handleOpenAnnouncement(leadAnnouncement)}
              className={`${
                secondaryAnnouncements.length > 0
                  ? 'lg:col-span-6'
                  : 'lg:col-span-12'
              } text-left bg-white border border-[#E3E0D8] hover:border-[#1B5E3C]/50 rounded-xl p-7 sm:p-8 flex flex-col justify-between transition-colors cursor-pointer`}
            >
              <div>
                <p className="text-xs text-[#66736C] flex flex-wrap items-center gap-x-2 gap-y-1">
                  {leadAnnouncement.pinned && (
                    <span className="inline-flex items-center gap-1 text-[#9A6F1C] font-semibold">
                      <Pin className="w-3.5 h-3.5" aria-hidden="true" />
                      Destaque
                    </span>
                  )}
                  {leadAnnouncement.pinned && <span aria-hidden="true">·</span>}
                  <span className="font-medium text-[#1B5E3C]">
                    {leadAnnouncement.category}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {leadAnnouncement.dateLabel}
                  </span>
                </p>
                <h3 className={`mt-3 font-editorial text-2xl sm:text-3xl font-semibold text-[#17201B] leading-snug ${tx('muralCardTitle')}`}>
                  {leadAnnouncement.title}
                </h3>
                <p className={`mt-4 text-sm sm:text-base leading-relaxed text-[#46534C] line-clamp-4 ${tx('muralCardDesc')}`}>
                  {leadAnnouncement.body}
                </p>
              </div>
              <div className="mt-6 pt-4 border-t border-[#E3E0D8] flex items-center justify-between text-xs text-[#66736C]">
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  {leadAnnouncement.viewsCount}{' '}
                  {leadAnnouncement.viewsCount === 1
                    ? 'visualização'
                    : 'visualizações'}
                </span>
                <span className="font-semibold text-[#1B5E3C] inline-flex items-center gap-1">
                  Ler comunicado completo
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </div>
            </button>

            {/* Secondary Announcements */}
            {secondaryAnnouncements.length > 0 && (
              <div className="lg:col-span-6 divide-y divide-[#E3E0D8] bg-white border border-[#E3E0D8] rounded-xl overflow-hidden flex flex-col">
                {secondaryAnnouncements.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => void handleOpenAnnouncement(item)}
                    className="flex-1 w-full text-left px-6 py-5 hover:bg-[#FAF9F6] transition-colors flex flex-col justify-center cursor-pointer"
                  >
                    <p className="text-xs text-[#66736C] flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="font-medium text-[#1B5E3C]">
                        {item.category}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{item.dateLabel}</span>
                    </p>
                    <h3 className={`mt-1.5 font-editorial text-lg font-semibold text-[#17201B] ${tx('muralCardTitle')}`}>
                      {item.title}
                    </h3>
                    <p className={`mt-1 text-xs leading-relaxed text-[#46534C] line-clamp-2 ${tx('muralCardDesc')}`}>
                      {item.body}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* ─── 6b. Prévia da Biblioteca PDF & Avaliações Bíblicas ─── */}
      {(materials.length > 0 || quizzes.length > 0) && (
        <section
          id="biblioteca-preview"
          className="bg-white border-y border-[#E3E0D8] py-16 sm:py-20"
        >
          <div className="max-w-6xl mx-auto px-5 sm:px-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
              <div>
                <p className={`text-xs font-semibold tracking-[0.16em] uppercase text-[#9A6F1C] mb-2 ${tx('resourcesEyebrow')}`}>
                  {siteConfig.resourcesSection.eyebrow}
                </p>
                <h2 className={`font-editorial text-3xl sm:text-4xl font-semibold text-[#17201B] ${tx('resourcesTitle')}`}>
                  {siteConfig.resourcesSection.title}
                </h2>
                <p className={`mt-2 text-sm sm:text-base text-[#46534C] max-w-2xl ${tx('resourcesSubtitle')}`}>
                  {siteConfig.resourcesSection.subtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateView('student')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#1B5E3C] bg-[#ECF4EF] hover:bg-[#dcebe2] rounded-lg transition-colors self-start md:self-auto whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Abrir Área do Aluno</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Apostilas PDF */}
              <div className="lg:col-span-7 space-y-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#66736C] flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#1B5E3C]" aria-hidden="true" />
                  <span>Apostilas recentes em PDF ({materials.length})</span>
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {materials.slice(0, 4).map((mat) => {
                    const allowed = canAccessMaterial(mat);
                    return (
                      <article
                        key={mat.id}
                        className="bg-[#FAF9F6] border border-[#E3E0D8] rounded-xl p-5 flex flex-col justify-between gap-4"
                      >
                        <div>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-[11px] font-medium text-[#9A6F1C] tabular-nums">
                              Módulo {mat.moduleNumber} · {mat.pages} págs. · {mat.fileSizeLabel}
                            </p>
                            {!allowed && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-[#CBD5E1] bg-[#F1F5F9] text-[#475569] text-[10px] font-semibold tracking-wider uppercase shrink-0">
                                <Lock className="w-3 h-3" aria-hidden="true" />
                                <span>INDISPONÍVEL</span>
                              </span>
                            )}
                          </div>
                          <h3 className="mt-1.5 font-editorial text-lg font-semibold text-[#17201B] leading-snug">
                            {mat.title}
                          </h3>
                          <p className="mt-1 text-xs font-medium text-[#1B5E3C]">
                            {mat.courseTitle}
                          </p>
                          {mat.scriptureRef && (
                            <p className="mt-2 text-xs italic text-[#66736C]">
                              Base bíblica: {mat.scriptureRef}
                            </p>
                          )}
                        </div>
                        <div className="pt-3 border-t border-[#E3E0D8] flex flex-wrap items-center justify-between gap-2">
                          {allowed ? (
                            <>
                              <span className="text-[11px] text-[#66736C] tabular-nums">
                                {mat.downloadsCount} downloads
                              </span>
                              <button
                                type="button"
                                onClick={() => handlePreviewDownloadPdf(mat)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#1B5E3C] hover:bg-[#14492E] rounded-md transition-colors cursor-pointer"
                              >
                                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Baixar PDF</span>
                              </button>
                            </>
                          ) : (
                            <>
                              <span className="text-[11px] text-[#66736C]">
                                Exclusivo para matriculados
                              </span>
                              <button
                                type="button"
                                onClick={() => setRequestMaterial(mat)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#9A6F1C] bg-[#FAF4E6] border border-[#D4A94E]/60 hover:bg-[#F3E8CE] rounded-md transition-colors cursor-pointer"
                              >
                                <Lock className="w-3 h-3" aria-hidden="true" />
                                <span>Solicitar PDF</span>
                              </button>
                            </>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>

              {/* Avaliações Bíblicas */}
              <div className="lg:col-span-5 space-y-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#66736C] flex items-center gap-2">
                  <HelpCircle className="w-4 h-4 text-[#9A6F1C]" aria-hidden="true" />
                  <span>Questionários de avaliação ({quizzes.length})</span>
                </p>
                <div className="bg-[#FAF9F6] border border-[#E3E0D8] rounded-xl divide-y divide-[#E3E0D8] overflow-hidden">
                  {quizzes.slice(0, 4).map((q) => (
                    <div key={q.id} className="p-5 flex items-start justify-between gap-4">
                      <div>
                        <p className="text-[11px] font-medium text-[#9A6F1C] tabular-nums">
                          Módulo {q.moduleNumber} · {q.questions.length} questões · Aprovação: {q.passingScore}%
                        </p>
                        <h3 className="mt-1 font-editorial text-lg font-semibold text-[#17201B] leading-snug">
                          {q.title}
                        </h3>
                        <p className="mt-1 text-xs text-[#46534C]">
                          {q.courseTitle}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onNavigateView('student')}
                        className="px-3 py-1.5 text-xs font-medium text-[#1B5E3C] bg-white border border-[#1B5E3C]/25 hover:bg-[#ECF4EF] rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Acessar
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ─── 7. Seção de Inscrição Guiada em 2 Passos ─── */}
      <section
        id="inscricao"
        className="bg-[#0F2A1E] text-[#FAF9F6] py-16 sm:py-20"
      >
        <div className="max-w-6xl mx-auto px-5 sm:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            <div className="lg:col-span-5 space-y-6">
              <div>
                <p className={`text-xs font-semibold tracking-[0.16em] uppercase text-[#E5C170] mb-2 ${tx('regEyebrow')}`}>
                  {siteConfig.registrationSection.eyebrow}
                </p>
                <h2 className={`font-editorial text-3xl sm:text-4xl font-semibold text-[#FAF9F6] leading-tight ${tx('regTitle')}`}>
                  {siteConfig.registrationSection.title}
                </h2>
                <p className={`mt-4 text-sm sm:text-base leading-relaxed text-[#D2DFD7] ${tx('regSubtitle')}`}>
                  {siteConfig.registrationSection.subtitle}
                </p>
              </div>

              {/* Selected course live summary */}
              {selectedCourse && !confirmedProtocol && (
                <div className="bg-white/[0.06] border border-white/15 rounded-xl p-5 space-y-2">
                  <p className="text-[11px] font-semibold tracking-wider uppercase text-[#E5C170]">
                    Curso selecionado
                  </p>
                  <p className="font-editorial text-lg font-semibold text-white">
                    {selectedCourse.title}
                  </p>
                  <p className="text-xs text-[#C7D4CC] tabular-nums">
                    Nível {selectedCourse.level} ·{' '}
                    {selectedCourse.durationMonths}{' '}
                    {selectedCourse.durationMonths === 1 ? 'mês' : 'meses'} ·
                    Início: {selectedCourse.startDate}
                  </p>
                </div>
              )}

              <div className="pt-5 border-t border-white/15 space-y-3.5 text-sm text-[#DCE5DF]">
                <div className="flex items-start gap-3">
                  <ShieldCheck
                    className="w-5 h-5 text-[#E5C170] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>
                    Dados protegidos em conformidade com a LGPD (Lei nº
                    13.709/2018).
                  </span>
                </div>
                <div className="flex items-start gap-3">
                  <Download
                    className="w-5 h-5 text-[#E5C170] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>
                    Acesso gratuito às apostilas em PDF organizadas por módulo.
                  </span>
                </div>
                <div className="flex items-start gap-3">
                  <Lock
                    className="w-5 h-5 text-[#E5C170] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>
                    Identificação segura por conta Google verificada.
                  </span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 bg-white text-[#17201B] rounded-2xl p-6 sm:p-9 shadow-xl">
              {confirmedProtocol ? (
                <div className="py-6 text-center">
                  <div className="w-14 h-14 mx-auto rounded-full bg-[#ECF4EF] text-[#1B5E3C] flex items-center justify-center mb-4">
                    <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
                  </div>
                  <h3 className="font-editorial text-3xl font-semibold text-[#17201B]">
                    Inscrição confirmada!
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-[#46534C] max-w-md mx-auto">
                    Sua inscrição no curso{' '}
                    <strong className="text-[#17201B]">
                      {confirmedProtocol.courseTitle}
                    </strong>{' '}
                    foi confirmada com sucesso. Guarde o seu número de
                    protocolo:
                  </p>

                  <div className="mt-5 inline-flex items-center gap-3 px-5 py-3 bg-[#FAF9F6] border border-[#E3E0D8] rounded-xl">
                    <span className="font-mono text-lg sm:text-xl font-semibold text-[#1B5E3C] tabular-nums">
                      {confirmedProtocol.protocol}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopyProtocol(confirmedProtocol.protocol)
                      }
                      aria-label="Copiar número de protocolo"
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#46534C] hover:text-[#1B5E3C] cursor-pointer"
                    >
                      {copiedProtocol ? (
                        <>
                          <Check className="w-4 h-4 text-[#1B5E3C]" aria-hidden="true" />
                          <span className="text-[#1B5E3C]">Copiado</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4" aria-hidden="true" />
                          <span>Copiar</span>
                        </>
                      )}
                    </button>
                  </div>

                  {confirmedProtocol.isLocalOnly && (
                    <div className="mt-5 max-w-md mx-auto bg-[#FAF4E6] border border-[#E5C170]/60 rounded-xl px-4 py-3 text-xs text-[#46534C] text-left">
                      <strong className="text-[#17201B]">Aviso de sincronização:</strong>{' '}
                      A grade oficial ainda não foi publicada na nuvem. Esta inscrição está salva apenas neste navegador. Para sincronizar em todos os navegadores e dispositivos, a coordenação deve clicar em{' '}
                      <strong className="text-[#17201B]">Publicar Grade na Nuvem</strong> no Painel Administrativo.
                    </div>
                  )}

                  <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => onNavigateView('student')}
                      className="px-6 py-3 text-sm font-semibold text-white bg-[#1B5E3C] hover:bg-[#14492E] rounded-lg transition-colors cursor-pointer"
                    >
                      Ir para a Área do Aluno
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmedProtocol(null)}
                      className="px-5 py-3 text-sm font-medium text-[#17201B] bg-white border border-[#CDC8BC] hover:border-[#1B5E3C] rounded-lg transition-colors cursor-pointer"
                    >
                      Inscrever-se em outro curso
                    </button>
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={(e) => void handleSubmitRegistration(e)}
                  className="space-y-5"
                >
                  {/* Passo 1 */}
                  <div className="pb-5 border-b border-[#E3E0D8]">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#9A6F1C] mb-2">
                      Passo 1 · Identificação
                    </p>
                    {!user ? (
                      <div className="space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#FAF9F6] border border-[#E3E0D8] rounded-xl p-4">
                          <p className="text-sm text-[#46534C]">
                            Entre com sua conta Google para vincular a inscrição à
                            sua Área do Aluno.
                          </p>
                          <button
                            type="button"
                            disabled={authSigningIn}
                            onClick={() => void onSignIn()}
                            className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1B5E3C] hover:bg-[#14492E] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            {authSigningIn ? 'Conectando…' : 'Entrar com o Google'}
                          </button>
                        </div>
                        {authError && (
                          <div
                            role="alert"
                            className="bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-4 py-3 text-xs sm:text-sm text-[#991B1B] flex items-start gap-2"
                          >
                            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                            <span>{authError}</span>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-[#46534C] bg-[#ECF4EF] border border-[#1B5E3C]/15 rounded-xl px-4 py-3">
                        <span>
                          Conectado como{' '}
                          <strong className="text-[#17201B]">
                            {user.email}
                          </strong>
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B5E3C]">
                          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                          Conta verificada
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Passo 2 */}
                  <div className="space-y-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#9A6F1C]">
                      Passo 2 · Dados e escolha do curso
                    </p>

                    <div>
                      <label
                        htmlFor="reg-course"
                        className="block text-sm font-medium text-[#17201B] mb-1.5"
                      >
                        Curso escolhido *
                      </label>
                      <select
                        id="reg-course"
                        value={selectedCourseId}
                        onChange={(e) => onSelectCourse(e.target.value)}
                        required
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CDC8BC] rounded-lg focus:border-[#1B5E3C] focus:outline-none text-[#17201B]"
                      >
                        <option value="">Selecione um curso…</option>
                        {courses.map((course) => {
                          const left = Math.max(
                            0,
                            course.capacity - course.enrolledCount
                          );
                          const st = getEnrollmentStatusMeta(course, left, false);
                          return (
                            <option
                              key={course.id}
                              value={course.id}
                              disabled={course.status !== 'Aberto' || left <= 0}
                            >
                              [{st.shortLabel}] {course.title} — {course.level} (
                              {st.code === 'encerrada'
                                ? 'Encerrada'
                                : st.code === 'lotada'
                                ? '0 vagas'
                                : `${left} ${left === 1 ? 'vaga' : 'vagas'}`}
                              )
                            </option>
                          );
                        })}
                      </select>
                    </div>

                    {selectedCourseId && isDemoId(selectedCourseId) && (
                      <div className="bg-[#FAF4E6] border border-[#E5C170]/60 rounded-lg px-3.5 py-2.5 text-xs text-[#46534C] flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 text-[#9A6F1C] shrink-0 mt-0.5" aria-hidden="true" />
                        <span>
                          Estes cursos ainda estão em modo de demonstração local. As inscrições só sincronizam entre todos os navegadores e usuários após a equipe clicar em{' '}
                          <strong className="text-[#17201B]">Publicar Grade na Nuvem</strong> no Painel Administrativo.
                        </span>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="reg-name"
                          className="block text-sm font-medium text-[#17201B] mb-1.5"
                        >
                          Nome completo *
                        </label>
                        <input
                          id="reg-name"
                          type="text"
                          required
                          maxLength={120}
                          value={resolvedFullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Seu nome completo"
                          className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CDC8BC] rounded-lg focus:border-[#1B5E3C] focus:outline-none text-[#17201B]"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="reg-phone"
                          className="block text-sm font-medium text-[#17201B] mb-1.5"
                        >
                          Telefone / WhatsApp *
                        </label>
                        <input
                          id="reg-phone"
                          type="tel"
                          required
                          maxLength={30}
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="(00) 90000-0000"
                          className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CDC8BC] rounded-lg focus:border-[#1B5E3C] focus:outline-none text-[#17201B] tabular-nums"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="reg-church"
                        className="block text-sm font-medium text-[#17201B] mb-1.5"
                      >
                        Congregação ou igreja{' '}
                        <span className="text-[#66736C] font-normal">
                          (opcional)
                        </span>
                      </label>
                      <input
                        id="reg-church"
                        type="text"
                        maxLength={120}
                        value={church}
                        onChange={(e) => setChurch(e.target.value)}
                        placeholder="Nome da sua igreja ou congregação"
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CDC8BC] rounded-lg focus:border-[#1B5E3C] focus:outline-none text-[#17201B]"
                      />
                    </div>

                    <label className="flex items-start gap-3 cursor-pointer pt-1">
                      <input
                        type="checkbox"
                        checked={lgpdAccepted}
                        onChange={(e) => setLgpdAccepted(e.target.checked)}
                        className="mt-1 w-4 h-4 accent-[#1B5E3C] rounded cursor-pointer"
                      />
                      <span className="text-xs leading-relaxed text-[#46534C]">
                        Li e concordo com o tratamento dos meus dados pessoais
                        exclusivamente para fins acadêmicos desta Jornada,
                        conforme a{' '}
                        <button
                          type="button"
                          onClick={onOpenLgpd}
                          className="text-[#1B5E3C] underline font-medium hover:text-[#14492E] cursor-pointer"
                        >
                          Política de Privacidade (LGPD)
                        </button>
                        .
                      </span>
                    </label>
                  </div>

                  {formError && (
                    <p
                      role="alert"
                      className="text-sm text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-4 py-2.5"
                    >
                      {formError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting || !user || courses.length === 0}
                    className="w-full py-3.5 text-sm font-semibold text-white bg-[#1B5E3C] hover:bg-[#14492E] disabled:bg-[#CDC8BC] disabled:text-[#46534C] disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer"
                  >
                    {submitting
                      ? 'Confirmando inscrição…'
                      : 'Confirmar inscrição'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ─── 7b. Canal de Dúvidas (Perguntas Recentes dos Alunos) ─── */}
      {doubts.length > 0 && (
        <section
          id="canal-duvidas"
          className="bg-white border-b border-[#E3E0D8] py-16 sm:py-20"
        >
          <div className="max-w-6xl mx-auto px-5 sm:px-8">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
              <div>
                <p className={`text-xs font-semibold tracking-[0.16em] uppercase text-[#9A6F1C] mb-2 ${tx('doubtsEyebrow')}`}>
                  {siteConfig.doubtsSection.eyebrow}
                </p>
                <h2 className={`font-editorial text-3xl sm:text-4xl font-semibold text-[#17201B] ${tx('doubtsTitle')}`}>
                  {siteConfig.doubtsSection.title}
                </h2>
                <p className={`mt-2 text-sm sm:text-base text-[#46534C] max-w-2xl ${tx('doubtsSubtitle')}`}>
                  {siteConfig.doubtsSection.subtitle}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 self-start lg:self-auto">
                <div
                  role="tablist"
                  aria-label="Filtrar dúvidas por andamento"
                  className="inline-flex items-center gap-1 p-1 bg-[#F2F0EA] border border-[#E3E0D8] rounded-lg"
                >
                  {(['Todas', 'Respondida', 'Em andamento'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      role="tab"
                      aria-selected={doubtFilter === st}
                      onClick={() => setDoubtFilter(st)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        doubtFilter === st
                          ? 'bg-white text-[#17201B] shadow-sm'
                          : 'text-[#46534C] hover:text-[#17201B]'
                      }`}
                    >
                      {st === 'Respondida' ? 'Respondidas' : st}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateView('student')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#1B5E3C] hover:bg-[#14492E] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <MessageSquare className="w-4 h-4" aria-hidden="true" />
                  <span>Enviar minha dúvida</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {filteredDoubts.map((d) => (
                <article
                  key={d.id}
                  className="bg-[#FAF9F6] border border-[#E3E0D8] rounded-xl p-6 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-[11px] font-medium text-[#66736C]">
                        <span className="text-[#1B5E3C] font-semibold">
                          {d.courseTitle}
                        </span>
                        {d.moduleRef ? ` · ${d.moduleRef}` : ''}
                      </p>
                      <span
                        className={`text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                          d.status === 'Respondida'
                            ? 'text-[#1B5E3C]'
                            : d.status === 'Em análise'
                            ? 'text-[#9A6F1C]'
                            : 'text-[#66736C]'
                        }`}
                      >
                        {d.status}
                      </span>
                    </div>
                    <h3 className="font-editorial text-xl font-semibold text-[#17201B] leading-snug">
                      {d.subject}
                    </h3>
                    <p className="text-sm leading-relaxed text-[#46534C]">
                      {d.question}
                    </p>
                  </div>

                  {d.answer ? (
                    <div className="bg-[#ECF4EF] border border-[#1B5E3C]/15 rounded-lg p-4">
                      <p className="text-xs font-semibold text-[#1B5E3C] mb-1">
                        Resposta de {d.answeredBy || 'Coordenação'}
                      </p>
                      <p className="text-xs sm:text-sm leading-relaxed text-[#17201B]">
                        {d.answer}
                      </p>
                    </div>
                  ) : (
                    <div className="bg-[#FAF4E6] border border-[#E5C170]/50 rounded-lg px-4 py-3 text-xs text-[#6B5118]">
                      Pergunta encaminhada à equipe pedagógica — prazo médio de resposta de até 48 horas.
                    </div>
                  )}

                  <p className="text-[11px] text-[#66736C]">
                    Enviada por <strong className="font-medium text-[#17201B]">{d.studentName}</strong>
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ─── 8. Perguntas Frequentes ─── */}
      <section
        id="duvidas-frequentes"
        className="max-w-4xl mx-auto px-5 sm:px-8 py-16 sm:py-20"
      >
        <div className="text-center mb-10">
          <p className={`text-xs font-semibold tracking-[0.16em] uppercase text-[#9A6F1C] mb-2 ${tx('faqEyebrow')}`}>
            {siteConfig.faqSection.eyebrow}
          </p>
          <h2 className={`font-editorial text-3xl sm:text-4xl font-semibold text-[#17201B] ${tx('faqTitle')}`}>
            {siteConfig.faqSection.title}
          </h2>
        </div>

        <div className="divide-y divide-[#E3E0D8] bg-white border border-[#E3E0D8] rounded-xl overflow-hidden">
          {siteConfig.faqSection.items.map((item, idx) => {
            const isOpen = openFaqIdx === idx;
            return (
              <div key={item.id || idx}>
                <button
                  type="button"
                  onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="w-full text-left px-6 py-5 flex items-center justify-between gap-4 hover:bg-[#FAF9F6] transition-colors cursor-pointer"
                >
                  <span className={`flex-1 font-editorial text-lg font-semibold text-[#17201B] ${tx('faqQuestion')}`}>
                    {item.q}
                  </span>
                  {isOpen ? (
                    <ChevronUp
                      className="w-5 h-5 text-[#1B5E3C] shrink-0"
                      aria-hidden="true"
                    />
                  ) : (
                    <ChevronDown
                      className="w-5 h-5 text-[#66736C] shrink-0"
                      aria-hidden="true"
                    />
                  )}
                </button>
                {isOpen && (
                  <div className={`px-6 pb-5 text-sm leading-relaxed text-[#46534C] ${tx('faqAnswer')}`}>
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* ─── Modal de Leitura do Comunicado ─── */}
      {openAnnouncement && (
        <div
          className="fixed inset-0 z-50 bg-[#17201B]/55 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ann-modal-title"
        >
          <div className="max-w-xl w-full bg-white border border-[#E3E0D8] rounded-xl overflow-hidden shadow-2xl">
            <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-[#E3E0D8]">
              <div>
                <p className="text-xs text-[#66736C] flex flex-wrap items-center gap-x-2">
                  <span className="font-medium text-[#1B5E3C]">
                    {openAnnouncement.category}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{openAnnouncement.dateLabel}</span>
                </p>
                <h2
                  id="ann-modal-title"
                  className="mt-1 font-editorial text-2xl font-semibold text-[#17201B]"
                >
                  {openAnnouncement.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setOpenAnnouncement(null)}
                aria-label="Fechar aviso"
                className="w-10 h-10 inline-flex items-center justify-center rounded-lg text-[#46534C] hover:bg-[#F2F0EA] transition-colors shrink-0 cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <div className="px-6 py-6 text-base leading-relaxed text-[#46534C] whitespace-pre-line max-h-[60vh] overflow-y-auto">
              {openAnnouncement.body}
            </div>
            <div className="px-6 py-4 border-t border-[#E3E0D8] flex items-center justify-between text-xs text-[#66736C]">
              <span>Publicado por {openAnnouncement.authorName}</span>
              <button
                type="button"
                onClick={() => setOpenAnnouncement(null)}
                className="px-4 py-2 text-sm font-medium text-[#17201B] bg-[#F2F0EA] hover:bg-[#E3E0D8] rounded-lg transition-colors cursor-pointer"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
      <SpecialMaterialRequestModal
        material={requestMaterial}
        user={user}
        onClose={() => setRequestMaterial(null)}
        onSignIn={onSignIn}
        onSubmitted={() => onRegistrationCreated()}
        onNotify={onNotify}
      />
    </main>
  );
}

import React, { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  increment,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Eye,
  FileText,
  HelpCircle,
  Lock,
  LogOut,
  MessageSquare,
  Pin,
  RefreshCw,
  Search,
  Send,
  Shield,
  Trash2,
  X,
} from 'lucide-react';
import { SpecialMaterialRequestModal } from './SpecialMaterialRequestModal';
import {
  clampStr,
  db,
  formatFriendlyFirestoreError,
  handleFirestoreError,
} from '../lib/firebase';
import {
  createMaterialPdfBlobUrl,
  downloadMaterialPdf,
} from '../lib/pdf';
import { isDemoId, normalizeCourseId } from '../lib/demoData';
import { OFFICIAL_HD_LOGO_PATH } from '../lib/siteConfig';
import {
  OperationType,
  type Announcement,
  type AnnouncementCategory,
  type Course,
  type Doubt,
  type DoubtStatus,
  type Quiz,
  type QuizAttempt,
  type Registration,
  type StudyMaterial,
  type UserRoleType,
} from '../types';
import type { ActiveView } from './Header';

type StudentTab = 'overview' | 'pdfs' | 'mural' | 'doubts' | 'quizzes';

interface StudentAreaProps {
  user: User | null;
  role: UserRoleType;
  isStaff: boolean;
  courses: Course[];
  registrations: Registration[];
  registrationsLoading?: boolean;
  registrationsError?: string | null;
  announcements: Announcement[];
  materials: StudyMaterial[];
  doubts: Doubt[];
  quizzes: Quiz[];
  attempts: QuizAttempt[];
  onSignIn: () => Promise<void>;
  authSigningIn?: boolean;
  authError?: string | null;
  onSignOut: () => Promise<void>;
  onNavigateView: (view: ActiveView) => void;
  onJumpToRegister: () => void;
  onRefreshStudentData: () => Promise<void>;
  onAnnouncementViewed: (id: string) => Promise<void>;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

function DoubtStatusBadge({ status }: { status: DoubtStatus }) {
  if (status === 'Respondida') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1B5E3C]">
        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
        Respondida
      </span>
    );
  }
  if (status === 'Em análise') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9A6F1C]">
        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
        Em análise
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#46534C]">
      <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
      Pendente
    </span>
  );
}

export function StudentArea({
  user,
  role,
  isStaff,
  courses,
  registrations,
  registrationsLoading = false,
  registrationsError = null,
  announcements,
  materials,
  doubts,
  quizzes,
  attempts,
  onSignIn,
  authSigningIn = false,
  authError = null,
  onSignOut,
  onNavigateView,
  onJumpToRegister,
  onRefreshStudentData,
  onAnnouncementViewed,
  onNotify,
}: StudentAreaProps) {
  const [tab, setTab] = useState<StudentTab>('overview');
  const [refreshingRegs, setRefreshingRegs] = useState(false);

  // PDF library state
  const [pdfCourseFilter, setPdfCourseFilter] = useState<string>('all');
  const [pdfQuery, setPdfQuery] = useState('');
  const [previewMaterial, setPreviewMaterial] = useState<StudyMaterial | null>(
    null
  );
  const [requestMaterial, setRequestMaterial] = useState<StudyMaterial | null>(
    null
  );
  const [previewBlobUrl, setPreviewBlobUrl] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState<'reading' | 'pdf'>('reading');

  // Mural state
  const [annFilter, setAnnFilter] = useState<'Todos' | AnnouncementCategory>(
    'Todos'
  );
  const [openAnnouncement, setOpenAnnouncement] = useState<Announcement | null>(
    null
  );
  const [viewedIds, setViewedIds] = useState<Set<string>>(() => new Set());

  // Doubt form state
  const [doubtCourseId, setDoubtCourseId] = useState('');
  const [doubtModuleRef, setDoubtModuleRef] = useState('');
  const [doubtSubject, setDoubtSubject] = useState('');
  const [doubtQuestion, setDoubtQuestion] = useState('');
  const [sendingDoubt, setSendingDoubt] = useState(false);

  // Quiz runner state
  const [activeQuiz, setActiveQuiz] = useState<Quiz | null>(null);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [quizResult, setQuizResult] = useState<{
    score: number;
    correctCount: number;
    totalQuestions: number;
    passed: boolean;
    submittedAnswers: number[];
  } | null>(null);
  const [savingAttempt, setSavingAttempt] = useState(false);

  useEffect(() => {
    if (!doubtCourseId && courses.length > 0) {
      const firstReg = registrations.find(
        (r) => String(r.status || '').trim().toLowerCase() !== 'cancelada'
      );
      const matched = firstReg
        ? courses.find(
            (c) => normalizeCourseId(c.id) === normalizeCourseId(firstReg.courseId)
          )
        : undefined;
      setDoubtCourseId(matched?.id || courses[0].id);
    }
  }, [courses, registrations, doubtCourseId]);

  useEffect(() => {
    if (!previewMaterial) {
      if (previewBlobUrl) {
        URL.revokeObjectURL(previewBlobUrl);
        setPreviewBlobUrl(null);
      }
      return;
    }
    if (previewMaterial.pdfUrl && previewMaterial.pdfUrl.startsWith('http')) {
      setPreviewBlobUrl(previewMaterial.pdfUrl.trim());
      setPreviewMode('pdf');
      return;
    }
    const url = createMaterialPdfBlobUrl(previewMaterial);
    setPreviewBlobUrl(url);
    setPreviewMode('reading');
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [previewMaterial]);

  const activeRegistrations = useMemo(() => {
    const byCourse = new Map<string, Registration>();
    for (const reg of registrations) {
      const normStatus = String(reg.status || '').trim().toLowerCase();
      if (normStatus === 'cancelada') continue;
      const key = normalizeCourseId(reg.courseId) || reg.id;
      const existing = byCourse.get(key);
      const existingStatus = existing
        ? String(existing.status || '').trim().toLowerCase()
        : '';
      if (!existing || (existingStatus !== 'confirmada' && normStatus === 'confirmada')) {
        byCourse.set(key, reg);
      }
    }
    return Array.from(byCourse.values());
  }, [registrations]);

  const enrolledCourseIds = useMemo(() => {
    const ids = new Set<string>();
    for (const reg of registrations) {
      const normStatus = String(reg.status || '').trim().toLowerCase();
      if (normStatus === 'confirmada') {
        ids.add(normalizeCourseId(reg.courseId));
      }
    }
    return ids;
  }, [registrations]);

  const canAccessMaterial = (material: StudyMaterial): boolean =>
    isStaff || enrolledCourseIds.has(normalizeCourseId(material.courseId));

  const filteredMaterials = useMemo(() => {
    const q = pdfQuery.trim().toLowerCase();
    return [...materials]
      .sort((a, b) => a.moduleNumber - b.moduleNumber)
      .filter((m) => {
        if (pdfCourseFilter !== 'all' && m.courseId !== pdfCourseFilter) {
          return false;
        }
        if (!q) return true;
        return (
          m.title.toLowerCase().includes(q) ||
          m.moduleTitle.toLowerCase().includes(q) ||
          m.courseTitle.toLowerCase().includes(q)
        );
      });
  }, [materials, pdfCourseFilter, pdfQuery]);

  const filteredAnnouncements = useMemo(() => {
    return [...announcements]
      .filter((a) => annFilter === 'Todos' || a.category === annFilter)
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0);
      });
  }, [announcements, annFilter]);

  const averageScore = useMemo(() => {
    if (attempts.length === 0) return 0;
    const sum = attempts.reduce((acc, a) => acc + a.score, 0);
    return Math.round(sum / attempts.length);
  }, [attempts]);

  const passedQuizCount = useMemo(() => {
    const ids = new Set(attempts.filter((a) => a.passed).map((a) => a.quizId));
    return ids.size;
  }, [attempts]);

  if (!user) {
    return (
      <main className="max-w-3xl mx-auto px-5 sm:px-8 py-20">
        <div className="bg-white border border-[#E3E0D8] rounded-xl p-8 sm:p-12 text-center">
          <img
            src={OFFICIAL_HD_LOGO_PATH}
            alt="Logotipo oficial da Secretaria de Missões"
            referrerPolicy="no-referrer"
            className="w-28 h-28 mx-auto mb-5 object-contain"
          />
          <p className="text-xs font-semibold tracking-widest uppercase text-[#9A6F1C] mb-2">
            Área do Aluno
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#17201B]">
            Acesse seus estudos, PDFs e avaliações
          </h1>
          <p className="mt-4 text-sm sm:text-base leading-relaxed text-[#46534C] max-w-lg mx-auto">
            Entre com a mesma conta Google utilizada na sua inscrição para
            baixar as apostilas em PDF, acompanhar o mural de avisos, enviar
            dúvidas e registrar suas avaliações.
          </p>
          {authError && (
            <div
              role="alert"
              className="mt-6 text-left bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-4 py-3.5 text-sm text-[#991B1B] flex items-start gap-2.5 max-w-lg mx-auto"
            >
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-semibold">Não foi possível entrar com o Google</p>
                <p className="leading-snug text-[#7F1D1D]">{authError}</p>
              </div>
            </div>
          )}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              disabled={authSigningIn}
              onClick={() => void onSignIn()}
              className="px-6 py-3 text-sm font-medium text-white bg-[#1B5E3C] hover:bg-[#14492E] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              {authSigningIn ? 'Conectando ao Google…' : 'Entrar com Google'}
            </button>
            <button
              type="button"
              onClick={() => onNavigateView('public')}
              className="px-5 py-3 text-sm font-medium text-[#17201B] bg-white border border-[#CDC8BC] hover:border-[#1B5E3C] rounded-lg transition-colors cursor-pointer"
            >
              Voltar ao portal
            </button>
          </div>
          <p className="mt-5 text-xs text-[#66736C] max-w-md mx-auto">
            Você precisa entrar apenas uma vez por navegador ou dispositivo. Sua sessão permanece conectada até clicar em Sair.
          </p>
        </div>
      </main>
    );
  }

  const handleOpenPreview = (material: StudyMaterial) => {
    if (!canAccessMaterial(material)) {
      onNotify(
        'Este material está INDISPONÍVEL. Faça sua matrícula neste curso ou envie um pedido especial.',
        'error'
      );
      return;
    }
    setPreviewMaterial(material);
  };

  const handleDownloadPdf = async (material: StudyMaterial) => {
    if (!canAccessMaterial(material)) {
      onNotify(
        'Este arquivo PDF está INDISPONÍVEL. É necessário estar matriculado neste curso ou solicitar liberação especial.',
        'error'
      );
      return;
    }
    try {
      downloadMaterialPdf(material);
      if (user.emailVerified && !isDemoId(material.id)) {
        try {
          await updateDoc(doc(db, 'materials', material.id), {
            downloadsCount: increment(1),
          });
          await onRefreshStudentData();
        } catch {
          // Download already started for student
        }
      }
      onNotify(`Download iniciado: ${material.title}`, 'success');
    } catch {
      onNotify('Não foi possível gerar o arquivo PDF agora.', 'error');
    }
  };

  const handleOpenAnnouncement = async (item: Announcement) => {
    setOpenAnnouncement(item);
    if (user.emailVerified && !isDemoId(item.id) && !viewedIds.has(item.id)) {
      setViewedIds((prev) => new Set(prev).add(item.id));
      await onAnnouncementViewed(item.id);
    }
  };

  const handleSubmitDoubt = async (e: React.FormEvent) => {
    e.preventDefault();
    const course = courses.find((c) => c.id === doubtCourseId);
    if (!course) {
      onNotify('Selecione o curso relacionado à sua dúvida.', 'error');
      return;
    }
    const cleanSubject = clampStr(doubtSubject, 140);
    const cleanQuestion = clampStr(doubtQuestion, 2000);
    if (cleanSubject.length < 3 || cleanQuestion.length < 5) {
      onNotify(
        'Preencha o assunto (mínimo de 3 caracteres) e detalhe sua dúvida (mínimo de 5 caracteres).',
        'error'
      );
      return;
    }

    if (isDemoId(course.id)) {
      setDoubtSubject('');
      setDoubtQuestion('');
      setDoubtModuleRef('');
      onNotify(
        'Modo de avaliação: sua dúvida foi simulada com sucesso! Quando a grade oficial for publicada, ela será enviada à equipe.',
        'success'
      );
      return;
    }

    setSendingDoubt(true);
    try {
      await addDoc(collection(db, 'doubts'), {
        userId: user.uid,
        studentName: clampStr(user.displayName || user.email || 'Aluno', 120),
        courseId: course.id,
        courseTitle: clampStr(course.title, 140),
        ...(doubtModuleRef.trim()
          ? { moduleRef: clampStr(doubtModuleRef, 100) }
          : {}),
        subject: cleanSubject,
        question: cleanQuestion,
        status: 'Pendente',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setDoubtSubject('');
      setDoubtQuestion('');
      setDoubtModuleRef('');
      await onRefreshStudentData();
      onNotify(
        'Dúvida enviada com sucesso! Acompanhe o andamento da resposta nesta página.',
        'success'
      );
    } catch (err) {
      onNotify(formatFriendlyFirestoreError(err), 'error');
      try {
        handleFirestoreError(err, OperationType.CREATE, 'doubts');
      } catch {
        // Logged cleanly
      }
    } finally {
      setSendingDoubt(false);
    }
  };

  const handleDeletePendingDoubt = async (doubtId: string) => {
    try {
      await deleteDoc(doc(db, 'doubts', doubtId));
      await onRefreshStudentData();
      onNotify('Dúvida removida.', 'success');
    } catch (err) {
      onNotify(formatFriendlyFirestoreError(err), 'error');
    }
  };

  const handleStartQuiz = (quiz: Quiz) => {
    setActiveQuiz(quiz);
    setAnswers({});
    setQuizResult(null);
  };

  const handleSubmitQuiz = async () => {
    if (!activeQuiz) return;
    const total = activeQuiz.questions.length;
    const submittedAnswers: number[] = [];
    for (let i = 0; i < total; i += 1) {
      if (answers[i] === undefined) {
        onNotify(`Responda à questão ${i + 1} antes de finalizar.`, 'error');
        return;
      }
      submittedAnswers.push(answers[i]);
    }

    let correctCount = 0;
    activeQuiz.questions.forEach((q, idx) => {
      if (submittedAnswers[idx] === q.correctIndex) correctCount += 1;
    });
    const score = Math.round((correctCount / total) * 100);
    const passed = score >= activeQuiz.passingScore;

    if (isDemoId(activeQuiz.id)) {
      setQuizResult({
        score,
        correctCount,
        totalQuestions: total,
        passed,
        submittedAnswers,
      });
      onNotify(
        passed
          ? `Avaliação concluída com ${score}% de aprovação!`
          : `Avaliação registrada (${score}%). Continue revisando o módulo.`,
        'success'
      );
      return;
    }

    setSavingAttempt(true);
    try {
      await addDoc(collection(db, 'quizAttempts'), {
        quizId: activeQuiz.id,
        quizTitle: clampStr(activeQuiz.title, 140),
        courseId: activeQuiz.courseId,
        courseTitle: clampStr(activeQuiz.courseTitle, 140),
        userId: user.uid,
        studentName: clampStr(user.displayName || user.email || 'Aluno', 120),
        score,
        correctCount,
        totalQuestions: total,
        passed,
        answers: submittedAnswers,
        createdAt: serverTimestamp(),
      });
      setQuizResult({
        score,
        correctCount,
        totalQuestions: total,
        passed,
        submittedAnswers,
      });
      await onRefreshStudentData();
      onNotify(
        passed
          ? `Parabéns! Avaliação concluída com ${score}%.`
          : `Tentativa registrada com ${score}%. Continue estudando o módulo.`,
        'success'
      );
    } catch (err) {
      onNotify(formatFriendlyFirestoreError(err), 'error');
      try {
        handleFirestoreError(err, OperationType.CREATE, 'quizAttempts');
      } catch {
        // Logged cleanly
      }
    } finally {
      setSavingAttempt(false);
    }
  };

  const roleLabel =
    role === 'administrador'
      ? 'Administrador'
      : role === 'instrutor'
      ? 'Instrutor'
      : 'Aluno';

  return (
    <main className="max-w-6xl mx-auto px-5 sm:px-8 py-10 sm:py-12">
      {/* Workspace Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#E3E0D8]">
        <div>
          <p className="text-xs text-[#66736C] flex items-center gap-2 mb-2">
            <span className="font-semibold uppercase tracking-wider text-[#9A6F1C]">
              Área do Aluno
            </span>
            <span aria-hidden="true">·</span>
            <span>{roleLabel}</span>
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#17201B]">
            Paz do Senhor, {user.displayName?.split(' ')[0] || 'Aluno'}
          </h1>
          <p className="text-sm text-[#46534C] mt-1">{user.email}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isStaff && (
            <button
              type="button"
              onClick={() => onNavigateView('admin')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#1B5E3C] hover:bg-[#14492E] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Shield className="w-4 h-4" aria-hidden="true" />
              <span>Painel Administrativo</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigateView('guide')}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#1B5E3C] bg-[#ECF4EF] border border-[#1B5E3C]/20 hover:bg-[#DFECE4] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BookOpen className="w-4 h-4" aria-hidden="true" />
            <span>Manual de Uso</span>
          </button>
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#17201B] bg-white border border-[#CDC8BC] hover:border-[#17201B] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>Sair</span>
          </button>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="mt-6 mb-8 overflow-x-auto pb-1">
        <div
          role="tablist"
          aria-label="Seções da Área do Aluno"
          className="inline-flex items-center gap-1 p-1 bg-[#F2F0EA] border border-[#E3E0D8] rounded-lg min-w-max"
        >
          {(
            [
              { id: 'overview', label: 'Visão Geral', icon: BookOpen },
              { id: 'pdfs', label: 'Biblioteca PDF', icon: FileText },
              { id: 'mural', label: 'Mural', icon: Eye },
              { id: 'doubts', label: 'Dúvidas', icon: MessageSquare },
              { id: 'quizzes', label: 'Avaliações', icon: HelpCircle },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setTab(item.id);
                  setActiveQuiz(null);
                  setQuizResult(null);
                }}
                className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white text-[#17201B] shadow-sm'
                    : 'text-[#46534C] hover:text-[#17201B]'
                }`}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ─── Tab: Visão Geral ─── */}
      {tab === 'overview' && (
        <div className="space-y-10">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Cursos inscritos', value: activeRegistrations.length },
              { label: 'PDFs disponíveis', value: materials.length },
              {
                label: 'Dúvidas respondidas',
                value: `${doubts.filter((d) => d.status === 'Respondida').length}/${doubts.length}`,
              },
              {
                label: 'Média nas avaliações',
                value: attempts.length > 0 ? `${averageScore}%` : '—',
              },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="bg-white border border-[#E3E0D8] rounded-xl p-5"
              >
                <p className="text-xs text-[#66736C]">{kpi.label}</p>
                <p className="mt-2 font-editorial text-3xl font-semibold text-[#17201B] tabular-nums">
                  {kpi.value}
                </p>
              </div>
            ))}
          </div>

          <section>
            <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
              <h2 className="font-editorial text-2xl font-semibold text-[#17201B]">
                Meus cursos inscritos
              </h2>
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  disabled={refreshingRegs || registrationsLoading}
                  onClick={async () => {
                    setRefreshingRegs(true);
                    try {
                      await onRefreshStudentData();
                    } finally {
                      setRefreshingRegs(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#46534C] hover:text-[#1B5E3C] disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${refreshingRegs || registrationsLoading ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>Atualizar</span>
                </button>
                <button
                  type="button"
                  onClick={onJumpToRegister}
                  className="text-sm font-medium text-[#1B5E3C] hover:underline cursor-pointer"
                >
                  Nova inscrição
                </button>
              </div>
            </div>

            {registrationsError && activeRegistrations.length > 0 && (
              <div
                role="alert"
                className="mb-4 bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-4 py-3 text-xs sm:text-sm text-[#991B1B] flex flex-wrap items-center justify-between gap-2"
              >
                <span className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{registrationsError}</span>
                </span>
                <button
                  type="button"
                  onClick={() => void onRefreshStudentData()}
                  className="font-semibold underline cursor-pointer"
                >
                  Tentar novamente
                </button>
              </div>
            )}

            {registrationsLoading && activeRegistrations.length === 0 ? (
              <div className="bg-white border border-[#E3E0D8] rounded-xl p-8 text-center">
                <RefreshCw
                  className="w-5 h-5 text-[#1B5E3C] mx-auto mb-2 animate-spin"
                  aria-hidden="true"
                />
                <p className="text-sm text-[#46534C]">
                  Carregando seus cursos inscritos…
                </p>
              </div>
            ) : registrationsError && activeRegistrations.length === 0 ? (
              <div
                role="alert"
                className="bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-8 text-center"
              >
                <AlertCircle
                  className="w-6 h-6 text-[#991B1B] mx-auto mb-2"
                  aria-hidden="true"
                />
                <p className="text-sm font-medium text-[#991B1B] mb-1">
                  Não foi possível carregar suas inscrições agora.
                </p>
                <p className="text-xs text-[#7F1D1D] mb-4">
                  {registrationsError}
                </p>
                <button
                  type="button"
                  onClick={() => void onRefreshStudentData()}
                  className="px-5 py-2.5 text-sm font-medium text-white bg-[#1B5E3C] hover:bg-[#14492E] rounded-lg transition-colors cursor-pointer"
                >
                  Tentar novamente
                </button>
              </div>
            ) : activeRegistrations.length === 0 ? (
              <div className="bg-white border border-[#E3E0D8] rounded-xl p-8 text-center">
                <p className="text-sm text-[#46534C] mb-4">
                  Você ainda não concluiu nenhuma inscrição na Jornada 2027.
                </p>
                <button
                  type="button"
                  onClick={onJumpToRegister}
                  className="px-5 py-2.5 text-sm font-medium text-white bg-[#1B5E3C] hover:bg-[#14492E] rounded-lg transition-colors cursor-pointer"
                >
                  Escolher um curso agora
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {activeRegistrations.map((reg) => {
                  const normCourseId = normalizeCourseId(reg.courseId);
                  const matchedCourse = courses.find(
                    (c) => normalizeCourseId(c.id) === normCourseId
                  );
                  const courseMaterials = materials.filter(
                    (m) => normalizeCourseId(m.courseId) === normCourseId
                  ).length;
                  const courseQuizzes = quizzes.filter(
                    (q) => normalizeCourseId(q.courseId) === normCourseId
                  ).length;
                  return (
                    <div
                      key={reg.id}
                      className="bg-white border border-[#E3E0D8] rounded-xl p-6 flex flex-col justify-between gap-4"
                    >
                      <div>
                        <p className="text-xs text-[#66736C] flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[#1B5E3C] tabular-nums">
                            {reg.protocol}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{reg.status}</span>
                          {isDemoId(reg.id) && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#9A6F1C] font-medium">
                                Salva neste navegador
                              </span>
                            </>
                          )}
                        </p>
                        <h3 className="mt-2 font-editorial text-xl font-semibold text-[#17201B]">
                          {matchedCourse?.title ||
                            reg.courseTitle ||
                            'Curso da Jornada 2027'}
                        </h3>
                        <p className="mt-2 text-xs text-[#46534C] tabular-nums">
                          {courseMaterials}{' '}
                          {courseMaterials === 1
                            ? 'apostila em PDF'
                            : 'apostilas em PDF'}{' '}
                          · {courseQuizzes}{' '}
                          {courseQuizzes === 1
                            ? 'avaliação disponível'
                            : 'avaliações disponíveis'}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2 pt-3 border-t border-[#E3E0D8]">
                        <button
                          type="button"
                          onClick={() => {
                            setPdfCourseFilter(matchedCourse?.id || reg.courseId);
                            setTab('pdfs');
                          }}
                          className="px-4 py-2 text-xs font-medium text-white bg-[#1B5E3C] hover:bg-[#14492E] rounded-lg transition-colors cursor-pointer"
                        >
                          Abrir PDFs
                        </button>
                        <button
                          type="button"
                          onClick={() => setTab('quizzes')}
                          className="px-4 py-2 text-xs font-medium text-[#17201B] bg-[#F2F0EA] hover:bg-[#E3E0D8] rounded-lg transition-colors cursor-pointer"
                        >
                          Fazer avaliações
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-[#E3E0D8] rounded-xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-editorial text-xl font-semibold text-[#17201B]">
                  Últimos avisos
                </h2>
                <button
                  type="button"
                  onClick={() => setTab('mural')}
                  className="text-xs font-medium text-[#1B5E3C] hover:underline cursor-pointer"
                >
                  Ver mural
                </button>
              </div>
              <div className="divide-y divide-[#E3E0D8]">
                {announcements.slice(0, 3).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => void handleOpenAnnouncement(item)}
                    className="w-full text-left py-3 hover:text-[#1B5E3C] transition-colors cursor-pointer"
                  >
                    <p className="text-xs text-[#66736C]">{item.dateLabel}</p>
                    <p className="text-sm font-medium text-[#17201B] mt-0.5">
                      {item.title}
                    </p>
                  </button>
                ))}
                {announcements.length === 0 && (
                  <p className="py-4 text-sm text-[#66736C]">
                    Nenhum aviso publicado no momento.
                  </p>
                )}
              </div>
            </div>

            <div className="bg-white border border-[#E3E0D8] rounded-xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-editorial text-xl font-semibold text-[#17201B]">
                  Progresso nas avaliações
                </h2>
                <button
                  type="button"
                  onClick={() => setTab('quizzes')}
                  className="text-xs font-medium text-[#1B5E3C] hover:underline cursor-pointer"
                >
                  Ver todos
                </button>
              </div>
              <p className="text-sm text-[#46534C] mb-4 tabular-nums">
                {passedQuizCount} de {quizzes.length} questionários concluídos
                com aprovação.
              </p>
              <div className="w-full h-2.5 bg-[#F2F0EA] rounded-full overflow-hidden mb-4">
                <div
                  className="h-full bg-[#1B5E3C] transition-all duration-300"
                  style={{
                    width: `${
                      quizzes.length > 0
                        ? Math.round((passedQuizCount / quizzes.length) * 100)
                        : 0
                    }%`,
                  }}
                />
              </div>
              {attempts.slice(0, 3).map((att) => {
                const matchedQuiz = quizzes.find((q) => q.id === att.quizId);
                return (
                  <div
                    key={att.id}
                    className="flex items-center justify-between py-2 border-t border-[#E3E0D8] text-xs gap-2"
                  >
                    <span className="text-[#17201B] truncate pr-2">
                      {matchedQuiz ? `Módulo ${matchedQuiz.moduleNumber} · ` : ''}
                      {att.quizTitle}
                      <span className="text-[#66736C] ml-1.5 tabular-nums">
                        ({att.totalQuestions}{' '}
                        {att.totalQuestions === 1 ? 'questão' : 'questões'})
                      </span>
                    </span>
                    <span className="font-mono font-semibold text-[#1B5E3C] tabular-nums shrink-0">
                      {att.score}%
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* ─── Tab: Biblioteca PDF ─── */}
      {tab === 'pdfs' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#E3E0D8] rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-[#66736C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={pdfQuery}
                onChange={(e) => setPdfQuery(e.target.value)}
                placeholder="Buscar apostila ou módulo…"
                className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#FAF9F6] border border-[#E3E0D8] rounded-lg focus:border-[#1B5E3C] focus:bg-white focus:outline-none text-[#17201B]"
              />
            </div>
            <select
              value={pdfCourseFilter}
              onChange={(e) => setPdfCourseFilter(e.target.value)}
              aria-label="Filtrar materiais por curso"
              className="px-3.5 py-2.5 text-sm bg-[#FAF9F6] border border-[#E3E0D8] rounded-lg focus:border-[#1B5E3C] focus:bg-white focus:outline-none text-[#17201B]"
            >
              <option value="all">Todos os cursos</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>

          {filteredMaterials.length === 0 ? (
            <div className="bg-white border border-[#E3E0D8] rounded-xl p-10 text-center">
              <FileText
                className="w-8 h-8 text-[#9A6F1C] mx-auto mb-3"
                aria-hidden="true"
              />
              <p className="text-sm text-[#46534C]">
                Nenhum material em PDF encontrado com os filtros selecionados.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {filteredMaterials.map((mat) => {
                const allowed = canAccessMaterial(mat);
                return (
                  <article
                    key={mat.id}
                    className={`bg-white border rounded-xl p-6 flex flex-col justify-between gap-4 ${
                      allowed ? 'border-[#E3E0D8]' : 'border-[#E3E0D8] bg-[#FCFBFA]'
                    }`}
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs text-[#66736C] flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="font-medium text-[#9A6F1C] tabular-nums">
                            Módulo {mat.moduleNumber}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{mat.pages} págs.</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{mat.fileSizeLabel}</span>
                        </p>
                        {!allowed && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md border border-[#CBD5E1] bg-[#F1F5F9] text-[#475569] text-[10px] font-semibold tracking-wider uppercase shrink-0">
                            <Lock className="w-3 h-3" aria-hidden="true" />
                            <span>INDISPONÍVEL</span>
                          </span>
                        )}
                      </div>
                      <h3 className="mt-2 font-editorial text-xl font-semibold text-[#17201B]">
                        {mat.title}
                      </h3>
                      <p className="mt-1 text-xs font-medium text-[#1B5E3C]">
                        {mat.courseTitle} — {mat.moduleTitle}
                      </p>
                      {mat.description && (
                        <p className="mt-3 text-sm leading-relaxed text-[#46534C]">
                          {mat.description}
                        </p>
                      )}
                      {mat.scriptureRef && (
                        <p className="mt-2 text-xs italic text-[#66736C]">
                          Texto-base: {mat.scriptureRef}
                        </p>
                      )}
                    </div>

                    <div className="pt-4 border-t border-[#E3E0D8] flex flex-wrap items-center justify-between gap-3">
                      {allowed ? (
                        <>
                          <span className="text-xs text-[#66736C] tabular-nums">
                            {mat.downloadsCount}{' '}
                            {mat.downloadsCount === 1 ? 'download' : 'downloads'}
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleOpenPreview(mat)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#17201B] bg-[#F2F0EA] hover:bg-[#E3E0D8] rounded-lg transition-colors cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Visualizar</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDownloadPdf(mat)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#1B5E3C] hover:bg-[#14492E] rounded-lg transition-colors cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Baixar PDF</span>
                            </button>
                          </div>
                        </>
                      ) : (
                        <div className="w-full space-y-2.5">
                          <p className="text-[11px] text-[#66736C]">
                            Exclusivo para alunos matriculados neste curso.
                          </p>
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setRequestMaterial(mat)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#9A6F1C] bg-[#FAF4E6] border border-[#D4A94E]/60 hover:bg-[#F3E8CE] rounded-lg transition-colors cursor-pointer"
                            >
                              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Solicitar material (PDF)</span>
                            </button>
                            <button
                              type="button"
                              onClick={onJumpToRegister}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#1B5E3C] bg-[#ECF4EF] hover:bg-[#dcebe2] rounded-lg transition-colors cursor-pointer"
                            >
                              <span>Inscrever-se</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ─── Tab: Mural Virtual ─── */}
      {tab === 'mural' && (
        <div className="space-y-6">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F2F0EA] border border-[#E3E0D8] rounded-lg">
            {(
              [
                'Todos',
                'Aviso Geral',
                'Calendário',
                'Material Novo',
                'Avaliação',
              ] as const
            ).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setAnnFilter(cat)}
                className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  annFilter === cat
                    ? 'bg-white text-[#17201B] shadow-sm'
                    : 'text-[#46534C] hover:text-[#17201B]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="divide-y divide-[#E3E0D8] bg-white border border-[#E3E0D8] rounded-xl overflow-hidden">
            {filteredAnnouncements.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => void handleOpenAnnouncement(item)}
                className="w-full text-left px-6 py-5 hover:bg-[#FAF9F6] transition-colors flex flex-col sm:flex-row sm:items-start justify-between gap-4 cursor-pointer"
              >
                <div className="space-y-1.5">
                  <p className="text-xs text-[#66736C] flex flex-wrap items-center gap-x-2">
                    {item.pinned && (
                      <span className="inline-flex items-center gap-1 text-[#9A6F1C] font-medium">
                        <Pin className="w-3.5 h-3.5" aria-hidden="true" />
                        Fixado
                      </span>
                    )}
                    {item.pinned && <span aria-hidden="true">·</span>}
                    <span className="font-medium text-[#1B5E3C]">
                      {item.category}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{item.dateLabel}</span>
                  </p>
                  <h3 className="font-editorial text-xl font-semibold text-[#17201B]">
                    {item.title}
                  </h3>
                  <p className="text-sm text-[#46534C] line-clamp-2">
                    {item.body}
                  </p>
                </div>
                <span className="text-xs font-medium text-[#1B5E3C] shrink-0 whitespace-nowrap">
                  Ler aviso
                </span>
              </button>
            ))}
            {filteredAnnouncements.length === 0 && (
              <p className="px-6 py-10 text-center text-sm text-[#66736C]">
                Nenhum comunicado nesta categoria.
              </p>
            )}
          </div>
        </div>
      )}

      {/* ─── Tab: Dúvidas ─── */}
      {tab === 'doubts' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5">
            <form
              onSubmit={(e) => void handleSubmitDoubt(e)}
              className="bg-white border border-[#E3E0D8] rounded-xl p-6 space-y-4"
            >
              <h2 className="font-editorial text-2xl font-semibold text-[#17201B]">
                Enviar nova dúvida
              </h2>
              <p className="text-xs text-[#46534C]">
                Sua pergunta será encaminhada ao Pr. Alan Brito e à equipe do
                Departamento de Missões.
              </p>

              <div>
                <label
                  htmlFor="doubt-course"
                  className="block text-sm font-medium text-[#17201B] mb-1.5"
                >
                  Curso *
                </label>
                <select
                  id="doubt-course"
                  value={doubtCourseId}
                  onChange={(e) => setDoubtCourseId(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CDC8BC] rounded-lg focus:border-[#1B5E3C] focus:outline-none text-[#17201B]"
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="doubt-module"
                  className="block text-sm font-medium text-[#17201B] mb-1.5"
                >
                  Módulo ou lição{' '}
                  <span className="text-[#66736C] font-normal">(opcional)</span>
                </label>
                <input
                  id="doubt-module"
                  type="text"
                  maxLength={100}
                  value={doubtModuleRef}
                  onChange={(e) => setDoubtModuleRef(e.target.value)}
                  placeholder="Ex.: Módulo 1, página 4"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CDC8BC] rounded-lg focus:border-[#1B5E3C] focus:outline-none text-[#17201B]"
                />
              </div>

              <div>
                <label
                  htmlFor="doubt-subject"
                  className="block text-sm font-medium text-[#17201B] mb-1.5"
                >
                  Assunto *
                </label>
                <input
                  id="doubt-subject"
                  type="text"
                  required
                  maxLength={140}
                  value={doubtSubject}
                  onChange={(e) => setDoubtSubject(e.target.value)}
                  placeholder="Resumo da sua pergunta"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CDC8BC] rounded-lg focus:border-[#1B5E3C] focus:outline-none text-[#17201B]"
                />
              </div>

              <div>
                <label
                  htmlFor="doubt-question"
                  className="block text-sm font-medium text-[#17201B] mb-1.5"
                >
                  Sua dúvida *
                </label>
                <textarea
                  id="doubt-question"
                  required
                  rows={5}
                  maxLength={2000}
                  value={doubtQuestion}
                  onChange={(e) => setDoubtQuestion(e.target.value)}
                  placeholder="Escreva com clareza sua dúvida bíblica, teológica ou técnica…"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CDC8BC] rounded-lg focus:border-[#1B5E3C] focus:outline-none text-[#17201B] resize-y"
                />
              </div>

              <button
                type="submit"
                disabled={sendingDoubt || courses.length === 0}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#1B5E3C] hover:bg-[#14492E] disabled:bg-[#CDC8BC] disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
                <span>{sendingDoubt ? 'Enviando…' : 'Enviar dúvida'}</span>
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 space-y-4">
            <h2 className="font-editorial text-2xl font-semibold text-[#17201B]">
              Minhas dúvidas e respostas
            </h2>

            {doubts.length === 0 ? (
              <div className="bg-white border border-[#E3E0D8] rounded-xl p-10 text-center">
                <MessageSquare
                  className="w-8 h-8 text-[#9A6F1C] mx-auto mb-3"
                  aria-hidden="true"
                />
                <p className="text-sm text-[#46534C]">
                  Você ainda não enviou dúvidas. Use o formulário ao lado quando
                  precisar de orientação.
                </p>
              </div>
            ) : (
              doubts.map((d) => (
                <article
                  key={d.id}
                  className="bg-white border border-[#E3E0D8] rounded-xl p-6 space-y-3"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs text-[#66736C]">
                        {d.courseTitle}
                        {d.moduleRef ? ` · ${d.moduleRef}` : ''}
                      </p>
                      <h3 className="font-editorial text-xl font-semibold text-[#17201B] mt-1">
                        {d.subject}
                      </h3>
                    </div>
                    <DoubtStatusBadge status={d.status} />
                  </div>

                  <p className="text-sm leading-relaxed text-[#46534C] whitespace-pre-line">
                    {d.question}
                  </p>

                  {d.answer && (
                    <div className="bg-[#ECF4EF] border border-[#1B5E3C]/15 rounded-lg p-4 mt-3">
                      <p className="text-xs font-semibold text-[#1B5E3C] mb-1">
                        Resposta de {d.answeredBy || 'Coordenação'}
                      </p>
                      <p className="text-sm leading-relaxed text-[#17201B] whitespace-pre-line">
                        {d.answer}
                      </p>
                    </div>
                  )}

                  {d.status === 'Pendente' && d.userId === user.uid && (
                    <div className="pt-2 flex justify-end">
                      <button
                        type="button"
                        onClick={() => void handleDeletePendingDoubt(d.id)}
                        className="inline-flex items-center gap-1.5 text-xs text-[#991B1B] hover:underline cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Excluir pergunta</span>
                      </button>
                    </div>
                  )}
                </article>
              ))
            )}
          </div>
        </div>
      )}

      {/* ─── Tab: Avaliações / Questionários ─── */}
      {tab === 'quizzes' && (
        <div className="space-y-8">
          {activeQuiz ? (
            <div className="bg-white border border-[#E3E0D8] rounded-xl p-6 sm:p-8 max-w-3xl">
              <div className="flex items-start justify-between gap-4 pb-5 border-b border-[#E3E0D8]">
                <div>
                  <p className="text-xs text-[#9A6F1C] font-medium tabular-nums">
                    {activeQuiz.courseTitle} · Módulo {activeQuiz.moduleNumber}
                  </p>
                  <h2 className="font-editorial text-2xl font-semibold text-[#17201B] mt-1">
                    {activeQuiz.title}
                  </h2>
                  <p className="text-xs text-[#66736C] mt-1 tabular-nums">
                    Nota mínima para aprovação: {activeQuiz.passingScore}%
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveQuiz(null);
                    setQuizResult(null);
                  }}
                  className="px-3.5 py-2 text-xs font-medium text-[#46534C] hover:bg-[#F2F0EA] rounded-lg cursor-pointer"
                >
                  Voltar à lista
                </button>
              </div>

              {quizResult ? (
                <div className="mt-6 space-y-6">
                  <div
                    className={`rounded-xl p-7 text-center border ${
                      quizResult.passed
                        ? 'bg-[#ECF4EF] border-[#1B5E3C]/20'
                        : 'bg-[#FAF4E6] border-[#9A6F1C]/25'
                    }`}
                  >
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#9A6F1C]">
                      Módulo {activeQuiz.moduleNumber} · {activeQuiz.courseTitle}
                    </p>
                    <p className="font-editorial text-xl font-semibold text-[#17201B] mt-1">
                      {activeQuiz.title}
                    </p>
                    <p className="font-editorial text-5xl font-semibold text-[#17201B] mt-4 tabular-nums">
                      {quizResult.score}%
                    </p>
                    <p className="text-xs font-semibold uppercase tracking-wider mt-1.5 text-[#1B5E3C]">
                      {quizResult.passed
                        ? 'Aprovado na avaliação'
                        : 'Abaixo da nota mínima'}
                    </p>
                    <p className="text-sm text-[#46534C] mt-2 tabular-nums">
                      {quizResult.totalQuestions}{' '}
                      {quizResult.totalQuestions === 1
                        ? 'questão respondida'
                        : 'questões respondidas'}
                    </p>
                    <p className="text-xs text-[#66736C] mt-4 max-w-md mx-auto">
                      Avaliação registrada com sucesso. As respostas individuais
                      permanecem visíveis apenas para acompanhamento do instrutor
                      e da coordenação do curso.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => handleStartQuiz(activeQuiz)}
                      className="px-5 py-2.5 text-sm font-medium text-white bg-[#1B5E3C] hover:bg-[#14492E] rounded-lg transition-colors cursor-pointer"
                    >
                      Refazer avaliação
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveQuiz(null);
                        setQuizResult(null);
                      }}
                      className="px-5 py-2.5 text-sm font-medium text-[#17201B] bg-white border border-[#CDC8BC] rounded-lg cursor-pointer"
                    >
                      Voltar à lista
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-6 space-y-6">
                  {activeQuiz.questions.map((q, idx) => (
                    <fieldset
                      key={q.id}
                      className="pb-6 border-b border-[#E3E0D8] last:border-b-0"
                    >
                      <legend className="text-base font-medium text-[#17201B] mb-3">
                        <span className="font-mono text-xs text-[#9A6F1C] mr-2 tabular-nums">
                          {idx + 1}.
                        </span>
                        {q.prompt}
                      </legend>
                      <div className="space-y-2">
                        {q.options.map((opt, optIdx) => {
                          const selected = answers[idx] === optIdx;
                          return (
                            <label
                              key={optIdx}
                              className={`flex items-start gap-3 p-3.5 rounded-lg border text-sm cursor-pointer transition-colors ${
                                selected
                                  ? 'bg-[#ECF4EF] border-[#1B5E3C] text-[#17201B]'
                                  : 'bg-white border-[#E3E0D8] text-[#46534C] hover:border-[#CDC8BC]'
                              }`}
                            >
                              <input
                                type="radio"
                                name={`q-${idx}`}
                                checked={selected}
                                onChange={() =>
                                  setAnswers((prev) => ({
                                    ...prev,
                                    [idx]: optIdx,
                                  }))
                                }
                                className="mt-0.5 accent-[#1B5E3C]"
                              />
                              <span>{opt}</span>
                            </label>
                          );
                        })}
                      </div>
                    </fieldset>
                  ))}

                  <button
                    type="button"
                    disabled={savingAttempt}
                    onClick={() => void handleSubmitQuiz()}
                    className="px-6 py-3 text-sm font-medium text-white bg-[#1B5E3C] hover:bg-[#14492E] disabled:bg-[#CDC8BC] rounded-lg transition-colors cursor-pointer"
                  >
                    {savingAttempt ? 'Corrigindo…' : 'Finalizar e ver nota'}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {quizzes.map((quiz) => {
                  const quizAttempts = attempts.filter(
                    (a) => a.quizId === quiz.id
                  );
                  const bestScore =
                    quizAttempts.length > 0
                      ? Math.max(...quizAttempts.map((a) => a.score))
                      : null;

                  return (
                    <article
                      key={quiz.id}
                      className="bg-white border border-[#E3E0D8] rounded-xl p-6 flex flex-col justify-between gap-4"
                    >
                      <div>
                        <p className="text-xs text-[#66736C] tabular-nums">
                          <span className="font-medium text-[#9A6F1C]">
                            Módulo {quiz.moduleNumber}
                          </span>{' '}
                          · {quiz.questions.length}{' '}
                          {quiz.questions.length === 1 ? 'questão' : 'questões'}{' '}
                          · Aprovação:{' '}
                          {quiz.passingScore}%
                        </p>
                        <h3 className="mt-2 font-editorial text-xl font-semibold text-[#17201B]">
                          {quiz.title}
                        </h3>
                        <p className="mt-1 text-xs text-[#1B5E3C]">
                          {quiz.courseTitle}
                        </p>
                        {quiz.description && (
                          <p className="mt-3 text-sm text-[#46534C]">
                            {quiz.description}
                          </p>
                        )}
                      </div>
                      <div className="pt-4 border-t border-[#E3E0D8] flex items-center justify-between gap-3">
                        <span className="text-xs text-[#66736C] tabular-nums">
                          {bestScore !== null
                            ? `Melhor nota: ${bestScore}% (${quizAttempts.length} ${
                                quizAttempts.length === 1
                                  ? 'tentativa'
                                  : 'tentativas'
                              })`
                            : 'Nenhuma tentativa'}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleStartQuiz(quiz)}
                          className="px-4 py-2 text-xs font-medium text-white bg-[#1B5E3C] hover:bg-[#14492E] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                        >
                          {bestScore !== null
                            ? 'Refazer avaliação'
                            : 'Iniciar avaliação'}
                        </button>
                      </div>
                    </article>
                  );
                })}
                {quizzes.length === 0 && (
                  <div className="md:col-span-2 bg-white border border-[#E3E0D8] rounded-xl p-10 text-center text-sm text-[#46534C]">
                    Nenhum questionário bíblico publicado até o momento.
                  </div>
                )}
              </div>

              <section className="pt-4">
                <h2 className="font-editorial text-2xl font-semibold text-[#17201B] mb-4">
                  Histórico de tentativas
                </h2>
                {attempts.length === 0 ? (
                  <div className="bg-white border border-[#E3E0D8] rounded-xl p-8 text-sm text-[#66736C]">
                    Seus resultados aparecerão aqui assim que você concluir a
                    primeira avaliação.
                  </div>
                ) : (
                  <div className="bg-white border border-[#E3E0D8] rounded-xl overflow-x-auto">
                    <table className="w-full text-sm text-left min-w-[540px]">
                      <thead className="bg-[#FAF9F6] border-b border-[#E3E0D8] text-xs uppercase tracking-wider text-[#66736C]">
                        <tr>
                          <th className="px-5 py-3 font-medium">Módulo / Avaliação</th>
                          <th className="px-5 py-3 font-medium">Respondidas</th>
                          <th className="px-5 py-3 font-medium">Aprovação</th>
                          <th className="px-5 py-3 font-medium">Resultado</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E3E0D8]">
                        {attempts.map((a) => {
                          const matchedQuiz = quizzes.find(
                            (q) => q.id === a.quizId
                          );
                          return (
                            <tr key={a.id}>
                              <td className="px-5 py-3.5 text-[#17201B] font-medium">
                                {matchedQuiz
                                  ? `Módulo ${matchedQuiz.moduleNumber} · `
                                  : ''}
                                {a.quizTitle}
                              </td>
                              <td className="px-5 py-3.5 text-[#46534C] tabular-nums">
                                {a.totalQuestions}{' '}
                                {a.totalQuestions === 1
                                  ? 'questão'
                                  : 'questões'}
                              </td>
                              <td className="px-5 py-3.5 font-mono font-semibold text-[#17201B] tabular-nums">
                                {a.score}%
                              </td>
                              <td className="px-5 py-3.5 text-xs font-medium">
                                <span
                                  className={
                                    a.passed
                                      ? 'text-[#1B5E3C]'
                                      : 'text-[#9A6F1C]'
                                  }
                                >
                                  {a.passed ? 'Aprovado' : 'Em revisão'}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      )}

      {/* ─── Modal de Leitura e Visualização de PDF (restrito a matriculados) ─── */}
      {previewMaterial && canAccessMaterial(previewMaterial) && (
        <div
          className="fixed inset-0 z-50 bg-[#17201B]/60 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pdf-modal-title"
        >
          <div className="max-w-4xl w-full h-[88vh] bg-white border border-[#E3E0D8] rounded-xl flex flex-col overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-[#E3E0D8]">
              <div className="min-w-0">
                <p className="text-xs text-[#66736C] tabular-nums truncate">
                  {previewMaterial.courseTitle} · Módulo{' '}
                  {previewMaterial.moduleNumber}
                </p>
                <h2
                  id="pdf-modal-title"
                  className="font-editorial text-xl font-semibold text-[#17201B] truncate"
                >
                  {previewMaterial.title}
                </h2>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {!previewMaterial.pdfUrl && (
                  <div className="inline-flex p-0.5 bg-[#F2F0EA] border border-[#E3E0D8] rounded-lg">
                    <button
                      type="button"
                      onClick={() => setPreviewMode('reading')}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                        previewMode === 'reading'
                          ? 'bg-white text-[#17201B]'
                          : 'text-[#46534C]'
                      }`}
                    >
                      Leitura
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewMode('pdf')}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                        previewMode === 'pdf'
                          ? 'bg-white text-[#17201B]'
                          : 'text-[#46534C]'
                      }`}
                    >
                      PDF
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => void handleDownloadPdf(previewMaterial)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#1B5E3C] hover:bg-[#14492E] rounded-lg cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Baixar PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMaterial(null)}
                  aria-label="Fechar visualização"
                  className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-[#46534C] hover:bg-[#F2F0EA] cursor-pointer"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto bg-[#FAF9F6]">
              {previewMode === 'pdf' && previewBlobUrl ? (
                <div className="w-full h-full flex flex-col">
                  <iframe
                    src={previewBlobUrl}
                    title={previewMaterial.title}
                    className="w-full flex-1 border-0 bg-white"
                  />
                  {previewMaterial.pdfUrl && (
                    <div className="px-6 py-2.5 bg-white border-t border-[#E3E0D8] text-xs text-[#66736C] flex items-center justify-between">
                      <span>Caso o navegador bloqueie o quadro embutido:</span>
                      <a
                        href={previewMaterial.pdfUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#1B5E3C] font-medium hover:underline"
                      >
                        Abrir em nova aba
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                    </div>
                  )}
                </div>
              ) : (
                <article className="max-w-2xl mx-auto px-6 sm:px-10 py-10 bg-white my-6 border border-[#E3E0D8] rounded-xl space-y-5">
                  <div className="pb-5 border-b border-[#E3E0D8]">
                    <p className="text-xs font-semibold uppercase tracking-widest text-[#9A6F1C]">
                      1ª Jornada de Estudo Bíblico 2027 · Departamento de Missões
                    </p>
                    <h3 className="mt-2 font-editorial text-3xl font-semibold text-[#17201B]">
                      {previewMaterial.title}
                    </h3>
                    {previewMaterial.scriptureRef && (
                      <p className="mt-2 text-sm italic text-[#1B5E3C]">
                        Texto-base: {previewMaterial.scriptureRef}
                      </p>
                    )}
                  </div>

                  {previewMaterial.description && (
                    <p className="text-sm italic text-[#46534C] leading-relaxed">
                      {previewMaterial.description}
                    </p>
                  )}

                  <div className="space-y-4 text-[15px] leading-[1.8] text-[#17201B]">
                    {(previewMaterial.studyContent || '')
                      .split(/\n{2,}/)
                      .map((block, idx) => {
                        const clean = block.trim();
                        if (!clean) return null;
                        if (clean.startsWith('## ')) {
                          return (
                            <h4
                              key={idx}
                              className="font-editorial text-xl font-semibold text-[#1B5E3C] pt-3"
                            >
                              {clean.replace(/^##\s+/, '')}
                            </h4>
                          );
                        }
                        if (clean.startsWith('> ')) {
                          return (
                            <blockquote
                              key={idx}
                              className="bg-[#FAF9F6] border border-[#E3E0D8] rounded-lg px-5 py-4 font-editorial italic text-[#17201B]"
                            >
                              {clean.replace(/^>\s+/, '')}
                            </blockquote>
                          );
                        }
                        return (
                          <p key={idx} className="whitespace-pre-line">
                            {clean}
                          </p>
                        );
                      })}
                  </div>
                </article>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ─── Modal de Aviso ─── */}
      {openAnnouncement && (
        <div
          className="fixed inset-0 z-50 bg-[#17201B]/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-w-xl w-full bg-white border border-[#E3E0D8] rounded-xl overflow-hidden">
            <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-[#E3E0D8]">
              <div>
                <p className="text-xs text-[#66736C]">
                  <span className="text-[#1B5E3C] font-medium">
                    {openAnnouncement.category}
                  </span>{' '}
                  · {openAnnouncement.dateLabel}
                </p>
                <h2 className="mt-1 font-editorial text-2xl font-semibold text-[#17201B]">
                  {openAnnouncement.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setOpenAnnouncement(null)}
                aria-label="Fechar aviso"
                className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-[#46534C] hover:bg-[#F2F0EA] cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <div className="px-6 py-6 text-base leading-relaxed text-[#46534C] whitespace-pre-line">
              {openAnnouncement.body}
            </div>
            <div className="px-6 py-4 border-t border-[#E3E0D8] flex justify-end">
              <button
                type="button"
                onClick={() => setOpenAnnouncement(null)}
                className="px-4 py-2 text-sm font-medium text-[#17201B] bg-[#F2F0EA] hover:bg-[#E3E0D8] rounded-lg cursor-pointer"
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
        onSubmitted={onRefreshStudentData}
        onNotify={onNotify}
      />
    </main>
  );
}

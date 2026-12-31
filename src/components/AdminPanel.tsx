import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  BookOpen,
  CheckCircle2,
  Cloud,
  DatabaseBackup,
  Edit3,
  Eye,
  FileSpreadsheet,
  FileText,
  HelpCircle,
  LayoutDashboard,
  LayoutTemplate,
  LogOut,
  Maximize2,
  MessageSquare,
  Minimize2,
  PanelBottom,
  Pin,
  Plus,
  Save,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  clampStr,
  db,
  formatFriendlyFirestoreError,
  handleFirestoreError,
  safeId,
} from '../lib/firebase';
import {
  downloadCustomPdfReport,
  exportReportToXls,
  type ReportDataset,
} from '../lib/reports';
import {
  isDemoId,
  publishDemoCatalogToFirestore,
} from '../lib/demoData';
import {
  OperationType,
  type Announcement,
  type AnnouncementCategory,
  type BackupPayload,
  type BackupSnapshotRecord,
  type Course,
  type CourseLevel,
  type CourseStatus,
  type Doubt,
  type DoubtStatus,
  type Quiz,
  type QuizAttempt,
  type QuizQuestion,
  type Registration,
  type RegistrationStatus,
  type SiteConfig,
  type StudyMaterial,
  type UserProfile,
  type UserRoleRecord,
  type UserRoleType,
} from '../types';
import {
  AdminBackupTab,
  AdminReportsTab,
  AdminSecurityTab,
} from './AdminBackupAndReports';
import { AdminFooterEditor } from './AdminFooterEditor';
import { AdminPageStructureEditor } from './AdminPageStructureEditor';
import type { ActiveView } from './Header';

type AdminTab =
  | 'structure'
  | 'footer'
  | 'metrics'
  | 'courses'
  | 'registrations'
  | 'mural'
  | 'pdfs'
  | 'doubts'
  | 'quizzes'
  | 'reports'
  | 'backup'
  | 'security'
  | 'team';

interface AdminPanelProps {
  mode?: 'admin' | 'instructor';
  user: User | null;
  role: UserRoleType;
  isAdmin: boolean;
  isStaff: boolean;
  siteConfig: SiteConfig;
  hasUnsavedChanges: boolean;
  savingAll: boolean;
  lastSavedAtIso: string | null;
  lastAutoBackupAtIso: string | null;
  backups: BackupSnapshotRecord[];
  courses: Course[];
  registrations: Registration[];
  usingSimulatedRegistrations?: boolean;
  announcements: Announcement[];
  materials: StudyMaterial[];
  doubts: Doubt[];
  quizzes: Quiz[];
  attempts: QuizAttempt[];
  usersList: UserProfile[];
  rolesList: UserRoleRecord[];
  onSiteConfigChange: (next: SiteConfig) => void;
  onSaveAll: () => Promise<void>;
  onCreateManualBackup: (label: string) => Promise<void>;
  onRestoreBackup: (snapshot: BackupSnapshotRecord) => Promise<void>;
  onDeleteBackup: (snapshot: BackupSnapshotRecord) => Promise<void>;
  onImportBackupPayload: (payload: BackupPayload) => Promise<void>;
  onExitAdmin: () => void;
  onSignIn: () => Promise<void>;
  authSigningIn?: boolean;
  authError?: string | null;
  onNavigateView: (view: ActiveView) => void;
  onRefreshAll: () => Promise<void>;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

export function AdminPanel({
  mode = 'admin',
  user,
  role,
  isAdmin,
  isStaff,
  siteConfig,
  hasUnsavedChanges,
  savingAll,
  lastSavedAtIso,
  lastAutoBackupAtIso,
  backups,
  courses,
  registrations,
  usingSimulatedRegistrations = false,
  announcements,
  materials,
  doubts,
  quizzes,
  attempts,
  usersList,
  rolesList,
  onSiteConfigChange,
  onSaveAll,
  onCreateManualBackup,
  onRestoreBackup,
  onDeleteBackup,
  onImportBackupPayload,
  onExitAdmin,
  onSignIn,
  authSigningIn = false,
  authError = null,
  onNavigateView,
  onRefreshAll,
  onNotify,
}: AdminPanelProps) {
  const isInstructorMode = mode === 'instructor';
  const [tab, setTab] = useState<AdminTab>(
    isInstructorMode ? 'metrics' : 'structure'
  );
  const [seeding, setSeeding] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);
  const [expandedAttemptId, setExpandedAttemptId] = useState<string | null>(
    null
  );
  const [cloudBannerDismissed, setCloudBannerDismissed] = useState<boolean>(
    () => {
      try {
        return sessionStorage.getItem('jeb2027_hide_cloud_banner') === '1';
      } catch {
        return false;
      }
    }
  );
  const isEmbeddedPreview = useMemo(() => {
    try {
      return window.self !== window.top;
    } catch {
      return true;
    }
  }, []);
  const panelRef = useRef<HTMLElement | null>(null);

  const handleDismissCloudBanner = () => {
    setCloudBannerDismissed(true);
    try {
      sessionStorage.setItem('jeb2027_hide_cloud_banner', '1');
    } catch {
      // Ignore storage restrictions
    }
  };

  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement) {
        setIsFullscreen((prev) => (prev ? false : prev));
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleToggleFullscreen = async () => {
    const next = !isFullscreen;
    setIsFullscreen(next);
    try {
      if (next && !document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      } else if (!next && document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      // Seamless CSS full-viewport fallback stays active even if iframe denies Fullscreen API
    }
  };

  const handleRequestExit = () => {
    if (!isInstructorMode && hasUnsavedChanges) {
      setExitConfirmOpen(true);
      return;
    }
    if (document.fullscreenElement && document.exitFullscreen) {
      void document.exitFullscreen().catch(() => {});
    }
    setIsFullscreen(false);
    onExitAdmin();
  };

  // Registrations filter
  const [regSearch, setRegSearch] = useState('');
  const [regCourseFilter, setRegCourseFilter] = useState('all');
  const [regStatusFilter, setRegStatusFilter] = useState<
    'all' | RegistrationStatus
  >('all');

  // Course modal/form
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [courseFormOpen, setCourseFormOpen] = useState(false);
  const [cTitle, setCTitle] = useState('');
  const [cDesc, setCDesc] = useState('');
  const [cLevel, setCLevel] = useState<CourseLevel>('Básico');
  const [cDuration, setCDuration] = useState(6);
  const [cCapacity, setCCapacity] = useState(100);
  const [cInstructor, setCInstructor] = useState('Pr. Alan Brito');
  const [cStartDate, setCStartDate] = useState('janeiro/2027');
  const [cStatus, setCStatus] = useState<CourseStatus>('Aberto');
  const [cObjectives, setCObjectives] = useState('');
  const [cModules, setCModules] = useState('');
  const [savingCourse, setSavingCourse] = useState(false);

  // Announcement form
  const [aTitle, setATitle] = useState('');
  const [aBody, setABody] = useState('');
  const [aCategory, setACategory] =
    useState<AnnouncementCategory>('Aviso Geral');
  const [aDateLabel, setADateLabel] = useState('janeiro/2027');
  const [aPinned, setAPinned] = useState(false);
  const [savingAnn, setSavingAnn] = useState(false);

  // Material form
  const [mCourseId, setMCourseId] = useState('');
  const [mModuleNum, setMModuleNum] = useState(1);
  const [mModuleTitle, setMModuleTitle] = useState('');
  const [mTitle, setMTitle] = useState('');
  const [mDesc, setMDesc] = useState('');
  const [mPages, setMPages] = useState(8);
  const [mSize, setMSize] = useState('1,2 MB');
  const [mScripture, setMScripture] = useState('');
  const [mPdfUrl, setMPdfUrl] = useState('');
  const [mContent, setMContent] = useState('');
  const [savingMat, setSavingMat] = useState(false);

  // Doubts reply state
  const [doubtStatusFilter, setDoubtStatusFilter] = useState<
    'all' | DoubtStatus
  >('all');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [savingDoubtId, setSavingDoubtId] = useState<string | null>(null);

  // Quiz builder state
  const [qCourseId, setQCourseId] = useState('');
  const [qModuleNum, setQModuleNum] = useState(1);
  const [qTitle, setQTitle] = useState('');
  const [qDesc, setQDesc] = useState('');
  const [qPassing, setQPassing] = useState(70);
  const [qPrompt, setQPrompt] = useState('');
  const [qOpts, setQOpts] = useState(['', '', '', '']);
  const [qCorrect, setQCorrect] = useState(0);
  const [qExp, setQExp] = useState('');
  const [qQuestions, setQQuestions] = useState<QuizQuestion[]>([]);
  const [savingQuiz, setSavingQuiz] = useState(false);

  // Role assignment state
  const [manualRoleUid, setManualRoleUid] = useState('');
  const [manualRoleEmail, setManualRoleEmail] = useState('');
  const [manualRoleName, setManualRoleName] = useState('');
  const [manualRoleValue, setManualRoleValue] =
    useState<UserRoleType>('instrutor');
  const [savingRole, setSavingRole] = useState(false);

  const metrics = useMemo(() => {
    const confirmedRegs = registrations.filter((r) => r.status === 'Confirmada');
    const uniqueActiveStudents = new Set(confirmedRegs.map((r) => r.userId))
      .size;
    const totalDownloads = materials.reduce(
      (acc, m) => acc + (m.downloadsCount || 0),
      0
    );
    const totalViews = announcements.reduce(
      (acc, a) => acc + (a.viewsCount || 0),
      0
    );
    const answeredDoubts = doubts.filter((d) => d.status === 'Respondida').length;
    const avgScore =
      attempts.length > 0
        ? Math.round(
            attempts.reduce((acc, a) => acc + a.score, 0) / attempts.length
          )
        : 0;
    const passCount = attempts.filter((a) => a.passed).length;
    const passRate =
      attempts.length > 0 ? Math.round((passCount / attempts.length) * 100) : 0;

    return {
      totalRegs: registrations.length,
      confirmedRegs: confirmedRegs.length,
      uniqueActiveStudents,
      totalDownloads,
      totalViews,
      totalDoubts: doubts.length,
      answeredDoubts,
      totalAttempts: attempts.length,
      avgScore,
      passRate,
    };
  }, [registrations, materials, announcements, doubts, attempts]);

  const filteredRegistrations = useMemo(() => {
    const q = regSearch.trim().toLowerCase();
    return registrations.filter((r) => {
      if (regCourseFilter !== 'all' && r.courseId !== regCourseFilter) {
        return false;
      }
      if (regStatusFilter !== 'all' && r.status !== regStatusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        r.fullName.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q) ||
        r.protocol.toLowerCase().includes(q) ||
        (r.church || '').toLowerCase().includes(q)
      );
    });
  }, [registrations, regSearch, regCourseFilter, regStatusFilter]);

  const filteredDoubts = useMemo(() => {
    return doubts.filter(
      (d) => doubtStatusFilter === 'all' || d.status === doubtStatusFilter
    );
  }, [doubts, doubtStatusFilter]);

  const reportDataset: ReportDataset = useMemo(
    () => ({
      siteConfig,
      courses,
      registrations,
      announcements,
      materials,
      doubts,
      attempts,
    }),
    [siteConfig, courses, registrations, announcements, materials, doubts, attempts]
  );

  const requireCloudStaff = (): boolean => {
    if (!user || !isStaff) {
      onNotify(
        'Conecte sua conta Google da equipe para gravar diretamente no banco de dados em nuvem.',
        'error'
      );
      return false;
    }
    return true;
  };

  const hasDemoCourses = courses.some((c) => isDemoId(c.id));

  const requireRealCloudId = (id: string): boolean => {
    if (isDemoId(id)) {
      onNotify(
        'Este registro é simulado para avaliação visual. Conecte sua conta Google e publique o catálogo na nuvem para editar registros reais.',
        'error'
      );
      return false;
    }
    return true;
  };

  const handleSeedOfficial = async () => {
    if (!requireCloudStaff() || !user) return;
    setSeeding(true);
    try {
      const result = await publishDemoCatalogToFirestore(
        user.uid,
        user.displayName || 'Coordenação — Pr. Alan Brito'
      );
      if (result.alreadyPublished) {
        onNotify(
          'A grade oficial (cursos, avisos, apostilas PDF e avaliações) já está publicada na nuvem!',
          'success'
        );
      } else {
        onNotify(
          `Grade publicada na nuvem: ${result.coursesCreated} curso(s), ${result.announcementsCreated} aviso(s), ${result.materialsCreated} apostila(s) e ${result.quizzesCreated} avaliação(ões)!`,
          'success'
        );
      }
      await onRefreshAll();
    } catch (err) {
      onNotify(formatFriendlyFirestoreError(err), 'error');
      try {
        handleFirestoreError(err, OperationType.WRITE, 'courses');
      } catch {
        // Logged cleanly
      }
    } finally {
      setSeeding(false);
    }
  };

  const openNewCourse = () => {
    setEditingCourse(null);
    setCTitle('');
    setCDesc('');
    setCLevel('Básico');
    setCDuration(6);
    setCCapacity(100);
    setCInstructor('Pr. Alan Brito');
    setCStartDate('janeiro/2027');
    setCStatus('Aberto');
    setCObjectives('');
    setCModules('');
    setCourseFormOpen(true);
  };

  const openEditCourse = (c: Course) => {
    setEditingCourse(c);
    setCTitle(c.title);
    setCDesc(c.description);
    setCLevel(c.level);
    setCDuration(c.durationMonths);
    setCCapacity(c.capacity);
    setCInstructor(c.instructor);
    setCStartDate(c.startDate);
    setCStatus(c.status);
    setCObjectives(c.objectives.join('\n'));
    setCModules(c.modules.join('\n'));
    setCourseFormOpen(true);
  };

  const handleSaveCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireCloudStaff() || !user) return;
    const objectives = cObjectives
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 8);
    const modules = cModules
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 12);

    if (objectives.length === 0 || modules.length === 0) {
      onNotify(
        'Informe ao menos 1 objetivo e 1 módulo (um por linha).',
        'error'
      );
      return;
    }

    setSavingCourse(true);
    try {
      const payload = {
        title: clampStr(cTitle, 140),
        description: clampStr(cDesc, 2000),
        level: cLevel,
        durationMonths: Math.max(1, Math.min(24, Number(cDuration) || 6)),
        capacity: Math.max(1, Math.min(5000, Number(cCapacity) || 100)),
        enrolledCount: editingCourse ? editingCourse.enrolledCount : 0,
        instructor: clampStr(cInstructor, 120),
        objectives,
        modules,
        status: cStatus,
        startDate: clampStr(cStartDate, 40),
        order: editingCourse ? editingCourse.order : courses.length + 1,
        updatedAt: serverTimestamp(),
      };

      if (editingCourse) {
        if (!requireRealCloudId(editingCourse.id)) {
          setSavingCourse(false);
          return;
        }
        await updateDoc(doc(db, 'courses', editingCourse.id), payload);
        onNotify('Curso atualizado com sucesso.', 'success');
      } else {
        await setDoc(doc(db, 'courses', safeId('curso')), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        onNotify('Novo curso adicionado ao catálogo.', 'success');
      }
      setCourseFormOpen(false);
      await onRefreshAll();
    } catch (err) {
      onNotify(formatFriendlyFirestoreError(err), 'error');
    } finally {
      setSavingCourse(false);
    }
  };

  const handleDeleteCourse = async (courseId: string) => {
    if (!requireCloudStaff() || !requireRealCloudId(courseId)) return;
    try {
      await deleteDoc(doc(db, 'courses', courseId));
      onNotify('Curso excluído.', 'success');
      await onRefreshAll();
    } catch (err) {
      onNotify(formatFriendlyFirestoreError(err), 'error');
    }
  };

  const handleUpdateRegStatus = async (
    regId: string,
    status: RegistrationStatus
  ) => {
    if (!requireCloudStaff() || !requireRealCloudId(regId)) return;
    try {
      await updateDoc(doc(db, 'registrations', regId), {
        status,
        updatedAt: serverTimestamp(),
      });
      onNotify(`Status atualizado para ${status}.`, 'success');
      await onRefreshAll();
    } catch (err) {
      onNotify(formatFriendlyFirestoreError(err), 'error');
    }
  };

  const handleExportRegistrationsXls = () => {
    exportReportToXls(
      'inscricoes',
      { ...reportDataset, registrations: filteredRegistrations },
      'Relatório de Inscrições e Alunos',
      user?.displayName || siteConfig.hero.instructorName
    );
    onNotify('Planilha Excel (.xls) exportada com sucesso.', 'success');
  };

  const handleExportRegistrationsPdf = async () => {
    try {
      await downloadCustomPdfReport(
        {
          reportKind: 'inscricoes',
          title: 'Relatório de Inscrições e Alunos',
          subtitle: `Listagem filtrada (${filteredRegistrations.length} registro(s)).`,
          authorName: user?.displayName || siteConfig.hero.instructorName,
          orientation: 'landscape',
          includeMetrics: false,
          includeCourses: false,
          includeCalendar: false,
          includeRegistrations: true,
          includeDoubts: false,
          includeQuizzes: false,
        },
        { ...reportDataset, registrations: filteredRegistrations }
      );
      onNotify('Relatório PDF exportado com sucesso.', 'success');
    } catch {
      onNotify('Não foi possível gerar o PDF de inscrições.', 'error');
    }
  };

  const handleCreateAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireCloudStaff() || !user) return;
    setSavingAnn(true);
    try {
      await addDoc(collection(db, 'announcements'), {
        title: clampStr(aTitle, 140),
        body: clampStr(aBody, 3000),
        category: aCategory,
        authorName: clampStr(
          user.displayName || 'Coordenação — Pr. Alan Brito',
          120
        ),
        authorId: user.uid,
        pinned: aPinned,
        dateLabel: clampStr(aDateLabel, 40),
        viewsCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setATitle('');
      setABody('');
      setAPinned(false);
      await onRefreshAll();
      onNotify('Comunicado publicado no Mural Virtual.', 'success');
    } catch (err) {
      onNotify(formatFriendlyFirestoreError(err), 'error');
    } finally {
      setSavingAnn(false);
    }
  };

  const handleTogglePin = async (item: Announcement) => {
    if (!requireCloudStaff() || !requireRealCloudId(item.id)) return;
    try {
      await updateDoc(doc(db, 'announcements', item.id), {
        pinned: !item.pinned,
        updatedAt: serverTimestamp(),
      });
      await onRefreshAll();
    } catch (err) {
      onNotify(formatFriendlyFirestoreError(err), 'error');
    }
  };

  const handleDeleteAnnouncement = async (id: string) => {
    if (!requireCloudStaff() || !requireRealCloudId(id)) return;
    try {
      await deleteDoc(doc(db, 'announcements', id));
      onNotify('Aviso removido do mural.', 'success');
      await onRefreshAll();
    } catch (err) {
      onNotify(formatFriendlyFirestoreError(err), 'error');
    }
  };

  const handleCreateMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireCloudStaff() || !user) return;
    const course = courses.find((c) => c.id === mCourseId) || courses[0];
    if (!course) {
      onNotify('Cadastre ao menos um curso antes de enviar PDFs.', 'error');
      return;
    }
    setSavingMat(true);
    try {
      await addDoc(collection(db, 'materials'), {
        courseId: course.id,
        courseTitle: clampStr(course.title, 140),
        moduleNumber: Math.max(1, Math.min(24, Number(mModuleNum) || 1)),
        moduleTitle: clampStr(mModuleTitle, 140),
        title: clampStr(mTitle, 160),
        description: clampStr(mDesc, 1000),
        pages: Math.max(1, Math.min(500, Number(mPages) || 1)),
        fileSizeLabel: clampStr(mSize || '1,0 MB', 30),
        pdfUrl: clampStr(mPdfUrl, 1000),
        studyContent: clampStr(mContent, 15000),
        scriptureRef: clampStr(mScripture, 120),
        downloadsCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setMTitle('');
      setMModuleTitle('');
      setMDesc('');
      setMScripture('');
      setMPdfUrl('');
      setMContent('');
      await onRefreshAll();
      onNotify('Material cadastrado na Biblioteca PDF.', 'success');
    } catch (err) {
      onNotify(formatFriendlyFirestoreError(err), 'error');
    } finally {
      setSavingMat(false);
    }
  };

  const handleDeleteMaterial = async (id: string) => {
    if (!requireCloudStaff() || !requireRealCloudId(id)) return;
    try {
      await deleteDoc(doc(db, 'materials', id));
      onNotify('Material removido da biblioteca.', 'success');
      await onRefreshAll();
    } catch (err) {
      onNotify(formatFriendlyFirestoreError(err), 'error');
    }
  };

  const handleAnswerDoubt = async (doubt: Doubt, status: DoubtStatus) => {
    if (!requireCloudStaff() || !user || !requireRealCloudId(doubt.id)) return;
    const answerText = (replyDrafts[doubt.id] ?? doubt.answer ?? '').trim();
    if (status === 'Respondida' && answerText.length < 3) {
      onNotify('Escreva uma resposta antes de marcar como Respondida.', 'error');
      return;
    }
    setSavingDoubtId(doubt.id);
    try {
      await updateDoc(doc(db, 'doubts', doubt.id), {
        status,
        ...(answerText ? { answer: clampStr(answerText, 4000) } : {}),
        answeredBy: clampStr(user.displayName || 'Pr. Alan Brito', 120),
        answeredAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await onRefreshAll();
      onNotify('Resposta salva com sucesso.', 'success');
    } catch (err) {
      onNotify(formatFriendlyFirestoreError(err), 'error');
    } finally {
      setSavingDoubtId(null);
    }
  };

  const handleAddQuizQuestion = () => {
    if (!qPrompt.trim() || qOpts.some((o) => !o.trim())) {
      onNotify('Preencha o enunciado e as 4 alternativas da questão.', 'error');
      return;
    }
    const next: QuizQuestion = {
      id: `q-${Date.now()}-${qQuestions.length + 1}`,
      prompt: qPrompt.trim(),
      options: qOpts.map((o) => o.trim()),
      correctIndex: qCorrect,
      explanation: qExp.trim() || 'Revise a apostila do módulo correspondente.',
    };
    setQQuestions((prev) => [...prev, next]);
    setQPrompt('');
    setQOpts(['', '', '', '']);
    setQCorrect(0);
    setQExp('');
  };

  const handleCreateQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireCloudStaff() || !user) return;
    const course = courses.find((c) => c.id === qCourseId) || courses[0];
    if (!course) {
      onNotify('Cadastre ao menos um curso antes de criar avaliações.', 'error');
      return;
    }
    if (qQuestions.length === 0) {
      onNotify('Adicione pelo menos 1 questão à avaliação.', 'error');
      return;
    }
    setSavingQuiz(true);
    try {
      await addDoc(collection(db, 'quizzes'), {
        courseId: course.id,
        courseTitle: clampStr(course.title, 140),
        moduleNumber: Math.max(1, Math.min(24, Number(qModuleNum) || 1)),
        title: clampStr(qTitle, 140),
        description: clampStr(qDesc, 800),
        passingScore: Math.max(1, Math.min(100, Number(qPassing) || 70)),
        questions: qQuestions,
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setQTitle('');
      setQDesc('');
      setQQuestions([]);
      await onRefreshAll();
      onNotify('Questionário criado e disponibilizado aos alunos!', 'success');
    } catch (err) {
      onNotify(formatFriendlyFirestoreError(err), 'error');
    } finally {
      setSavingQuiz(false);
    }
  };

  const handleToggleQuizActive = async (quiz: Quiz) => {
    if (!requireCloudStaff() || !requireRealCloudId(quiz.id)) return;
    try {
      await updateDoc(doc(db, 'quizzes', quiz.id), {
        active: !quiz.active,
        updatedAt: serverTimestamp(),
      });
      await onRefreshAll();
    } catch (err) {
      onNotify(formatFriendlyFirestoreError(err), 'error');
    }
  };

  const handleDeleteQuiz = async (quizId: string) => {
    if (!requireCloudStaff() || !requireRealCloudId(quizId)) return;
    try {
      await deleteDoc(doc(db, 'quizzes', quizId));
      onNotify('Avaliação removida.', 'success');
      await onRefreshAll();
    } catch (err) {
      onNotify(formatFriendlyFirestoreError(err), 'error');
    }
  };

  const handleAssignRole = async (
    targetUid: string,
    targetRole: UserRoleType,
    email?: string,
    displayName?: string
  ) => {
    if (!requireCloudStaff() || !user) return;
    const cleanUid = targetUid.trim();
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(cleanUid)) {
      onNotify('UID inválido para atribuição de perfil.', 'error');
      return;
    }
    setSavingRole(true);
    try {
      await setDoc(doc(db, 'roles', cleanUid), {
        uid: cleanUid,
        role: targetRole,
        ...(email ? { email: clampStr(email, 160) } : {}),
        ...(displayName ? { displayName: clampStr(displayName, 120) } : {}),
        updatedBy: user.uid,
        updatedAt: serverTimestamp(),
      });
      setManualRoleUid('');
      setManualRoleEmail('');
      setManualRoleName('');
      await onRefreshAll();
      onNotify(`Perfil atualizado para ${targetRole}.`, 'success');
    } catch (err) {
      onNotify(formatFriendlyFirestoreError(err), 'error');
    } finally {
      setSavingRole(false);
    }
  };

  return (
    <main
      ref={panelRef}
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 bg-[#FAF9F6] overflow-y-auto px-5 sm:px-8 py-6 sm:py-8'
          : 'max-w-6xl mx-auto px-5 sm:px-8 py-8 sm:py-10'
      }
    >
      <div className={isFullscreen ? 'max-w-7xl mx-auto' : ''}>
        {/* Sticky Top Command Bar */}
        <div className="sticky top-0 z-30 -mx-5 sm:-mx-8 px-5 sm:px-8 py-4 mb-6 bg-[#FAF9F6]/95 backdrop-blur-md border-b border-[#E3E0D8]">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <p className="text-xs text-[#66736C] flex flex-wrap items-center gap-2 mb-1">
                <span className="font-semibold uppercase tracking-wider text-[#9A6F1C]">
                  {isInstructorMode ? 'Painel do Instrutor' : 'Painel do Administrador'}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {isStaff ? (
                    isAdmin && !isInstructorMode
                      ? 'Administrador (Nuvem)'
                      : 'Instrutor (Nuvem)'
                  ) : (
                    <span className="inline-flex items-center gap-1.5">
                      <span>Modo Local</span>
                      {cloudBannerDismissed && (
                        <button
                          type="button"
                          disabled={authSigningIn}
                          onClick={() => void onSignIn()}
                          className="text-[#9A6F1C] underline font-medium hover:text-[#7c5814] disabled:opacity-60 cursor-pointer"
                        >
                          {authSigningIn ? 'Conectando…' : 'Conectar Google'}
                        </button>
                      )}
                    </span>
                  )}
                </span>
                {!isInstructorMode && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        hasUnsavedChanges
                          ? 'font-semibold text-[#9A6F1C]'
                          : 'text-[#1B5E3C]'
                      }
                    >
                      {hasUnsavedChanges
                        ? 'Alterações pendentes'
                        : lastSavedAtIso
                        ? `Salvo às ${new Date(lastSavedAtIso).toLocaleTimeString(
                            'pt-BR',
                            { hour: '2-digit', minute: '2-digit', second: '2-digit' }
                          )}`
                        : 'Tudo salvo'}
                    </span>
                  </>
                )}
              </p>
              <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#17201B]">
                {isInstructorMode
                  ? 'Acompanhamento de Turmas e Conteúdos'
                  : 'Gestão da Jornada 2027'}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!isInstructorMode && (courses.length === 0 || hasDemoCourses) && isStaff && (
                <button
                  type="button"
                  disabled={seeding}
                  onClick={() => void handleSeedOfficial()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium text-white bg-[#9A6F1C] hover:bg-[#7c5814] disabled:opacity-60 rounded-lg cursor-pointer whitespace-nowrap"
                >
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                  <span>{seeding ? 'Publicando…' : 'Publicar Grade na Nuvem'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => void handleToggleFullscreen()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium text-[#17201B] bg-white border border-[#CDC8BC] hover:border-[#1B5E3C] rounded-lg cursor-pointer whitespace-nowrap"
              >
                {isFullscreen ? (
                  <>
                    <Minimize2 className="w-4 h-4" aria-hidden="true" />
                    <span>Sair da Tela Cheia</span>
                  </>
                ) : (
                  <>
                    <Maximize2 className="w-4 h-4" aria-hidden="true" />
                    <span>Tela Cheia</span>
                  </>
                )}
              </button>

              {!isInstructorMode && (
                <button
                  type="button"
                  disabled={savingAll}
                  onClick={() => void onSaveAll()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#1B5E3C] hover:bg-[#14492E] disabled:opacity-60 rounded-lg cursor-pointer whitespace-nowrap"
                >
                  <Save className="w-4 h-4" aria-hidden="true" />
                  <span>{savingAll ? 'Salvando…' : 'SALVAR'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleRequestExit}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-[#991B1B] bg-white border border-[#FECACA] hover:bg-[#FEF2F2] rounded-lg cursor-pointer whitespace-nowrap"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                <span>SAIR</span>
              </button>
            </div>
          </div>

          {!isStaff && (!cloudBannerDismissed || Boolean(user) || Boolean(authError)) && (
            <div className="mt-3 space-y-2">
              <div className="px-4 py-2.5 bg-[#FAF4E6] border border-[#E5C170]/60 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#46534C]">
                <span className="flex items-start sm:items-center gap-2">
                  <Cloud className="w-4 h-4 text-[#9A6F1C] shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
                  {user ? (
                    <span>
                      Você está conectado como{' '}
                      <strong className="text-[#17201B]">{user.email}</strong>, mas
                      esta conta não possui permissão de equipe. Troque para a
                      conta oficial (<strong className="text-[#17201B]">portal.estudobiblico2027@gmail.com</strong>)
                      ou peça liberação na aba Equipe para sincronizar com a nuvem.
                    </span>
                  ) : isEmbeddedPreview ? (
                    <span>
                      Edições da página e backups locais estão liberados. O login
                      do Google AI Studio é separado do login do portal (e a
                      prévia pode limpar a sessão ao recarregar). Clique em{' '}
                      <strong className="text-[#17201B]">Conectar Google</strong>{' '}
                      para sincronizar agora ou acesse o site oficial direto em
                      uma aba do navegador para manter conectado.
                    </span>
                  ) : (
                    <span>
                      Edições da página e backups locais estão liberados. Conecte a
                      conta Google oficial (<strong className="text-[#17201B]">portal.estudobiblico2027@gmail.com</strong>)
                      para sincronizar com a nuvem e gerenciar inscrições, dúvidas
                      e avaliações em todos os dispositivos.
                    </span>
                  )}
                </span>
                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  <button
                    type="button"
                    disabled={authSigningIn}
                    onClick={() => void onSignIn()}
                    className="px-3 py-1.5 font-semibold text-[#0E281C] bg-[#D4A94E] hover:bg-[#E0B962] disabled:opacity-60 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {authSigningIn
                      ? 'Conectando…'
                      : user
                      ? 'Trocar conta Google'
                      : 'Conectar Google'}
                  </button>
                  {!user && (
                    <button
                      type="button"
                      onClick={handleDismissCloudBanner}
                      aria-label="Ocultar aviso nesta sessão"
                      title="Ocultar aviso nesta sessão"
                      className="p-1.5 text-[#66736C] hover:text-[#17201B] hover:bg-[#E5C170]/25 rounded-md transition-colors cursor-pointer"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
              {authError && (
                <div
                  role="alert"
                  className="px-4 py-2.5 bg-[#FEF2F2] border border-[#FECACA] rounded-lg text-xs text-[#991B1B]"
                >
                  {authError}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Tabs */}
        <div className="mb-8 overflow-x-auto pb-1">
          <div className="inline-flex items-center gap-1 p-1 bg-[#F2F0EA] border border-[#E3E0D8] rounded-lg min-w-max">
            {(isInstructorMode
              ? ([
                  { id: 'metrics', label: 'Indicadores', icon: LayoutDashboard },
                  { id: 'courses', label: 'Cursos', icon: BookOpen },
                  { id: 'registrations', label: 'Inscrições', icon: Users },
                  { id: 'mural', label: 'Mural', icon: Pin },
                  { id: 'pdfs', label: 'Biblioteca PDF', icon: FileText },
                  { id: 'doubts', label: 'Dúvidas', icon: MessageSquare },
                  { id: 'quizzes', label: 'Avaliações', icon: HelpCircle },
                ] as const)
              : ([
                  { id: 'structure', label: 'Estrutura da Página', icon: LayoutTemplate },
                  { id: 'footer', label: 'Rodapé', icon: PanelBottom },
                  { id: 'metrics', label: 'Indicadores', icon: LayoutDashboard },
                  { id: 'reports', label: 'Relatórios', icon: FileSpreadsheet },
                  { id: 'backup', label: 'Backup', icon: DatabaseBackup },
                  { id: 'security', label: 'Segurança', icon: ShieldCheck },
                  ...(isAdmin
                    ? ([{ id: 'team', label: 'Equipe', icon: CheckCircle2 }] as const)
                    : []),
                ] as const)
            ).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    tab === item.id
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

        {/* ─── Tab: Estrutura da Página (ONE PAGE Editor) ─── */}
        {!isInstructorMode && tab === 'structure' && (
          <AdminPageStructureEditor
            siteConfig={siteConfig}
            onChange={onSiteConfigChange}
            onNotify={onNotify}
          />
        )}

        {/* ─── Tab: Rodapé (100% Editável) ─── */}
        {!isInstructorMode && tab === 'footer' && (
          <AdminFooterEditor
            siteConfig={siteConfig}
            onChange={onSiteConfigChange}
            onNotify={onNotify}
          />
        )}

        {/* ─── Tab: Relatórios (.XLS e PDF personalizado) ─── */}
        {!isInstructorMode && tab === 'reports' && (
          <AdminReportsTab
            dataset={reportDataset}
            siteConfig={siteConfig}
            defaultAuthorName={
              user?.displayName || siteConfig.hero.instructorName
            }
            onNotify={onNotify}
          />
        )}

        {/* ─── Tab: Backup (Tempo Real + Manual) ─── */}
        {!isInstructorMode && tab === 'backup' && (
          <AdminBackupTab
            backups={backups}
            lastAutoBackupAt={lastAutoBackupAtIso}
            canSyncCloud={isStaff}
            isAdmin={isAdmin}
            onCreateManualBackup={onCreateManualBackup}
            onRestoreBackup={onRestoreBackup}
            onDeleteBackup={onDeleteBackup}
            onImportBackupPayload={onImportBackupPayload}
            onNotify={onNotify}
          />
        )}

        {/* ─── Tab: Segurança (Senhas de Acesso) ─── */}
        {!isInstructorMode && tab === 'security' && (
          <AdminSecurityTab
            user={user}
            isAdmin={isAdmin}
            onSignIn={onSignIn}
            authSigningIn={authSigningIn}
            onNotify={onNotify}
          />
        )}

      {/* ─── Tab: Indicadores de Sucesso (PRD Section 8) ─── */}
      {tab === 'metrics' && (
        <div className="space-y-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Inscrições concluídas', value: metrics.confirmedRegs },
              { label: 'Alunos ativos', value: metrics.uniqueActiveStudents },
              { label: 'Downloads de PDFs', value: metrics.totalDownloads },
              { label: 'Visualizações do mural', value: metrics.totalViews },
              {
                label: 'Dúvidas respondidas',
                value: `${metrics.answeredDoubts}/${metrics.totalDoubts}`,
              },
              { label: 'Tentativas de avaliações', value: metrics.totalAttempts },
              {
                label: 'Desempenho médio',
                value: metrics.totalAttempts > 0 ? `${metrics.avgScore}%` : '—',
              },
              {
                label: 'Taxa de aprovação',
                value: metrics.totalAttempts > 0 ? `${metrics.passRate}%` : '—',
              },
            ].map((k) => (
              <div
                key={k.label}
                className="bg-white border border-[#E3E0D8] rounded-xl p-5"
              >
                <p className="text-xs text-[#66736C]">{k.label}</p>
                <p className="mt-2 font-editorial text-3xl font-semibold text-[#17201B] tabular-nums">
                  {k.value}
                </p>
              </div>
            ))}
          </div>

          <section className="bg-white border border-[#E3E0D8] rounded-xl p-6">
            <h2 className="font-editorial text-xl font-semibold text-[#17201B] mb-5">
              Alunos ativos por curso
            </h2>
            {courses.length === 0 ? (
              <p className="text-sm text-[#66736C]">
                Publique a grade oficial ou cadastre cursos para acompanhar a
                ocupação das vagas.
              </p>
            ) : (
              <div className="space-y-5">
                {courses.map((c) => {
                  const activeCount = registrations.filter(
                    (r) => r.courseId === c.id && r.status === 'Confirmada'
                  ).length;
                  const pct = Math.min(
                    100,
                    Math.round((activeCount / Math.max(1, c.capacity)) * 100)
                  );
                  return (
                    <div key={c.id}>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-sm mb-1.5">
                        <span className="font-medium text-[#17201B]">
                          {c.title}
                        </span>
                        <span className="text-xs font-mono text-[#46534C] tabular-nums">
                          {activeCount} / {c.capacity} vagas ({pct}%)
                        </span>
                      </div>
                      <div className="w-full h-2.5 bg-[#F2F0EA] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#1B5E3C]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ─── Tab: Cursos ─── */}
      {isInstructorMode && tab === 'courses' && (
        <div className="space-y-6">
          {(courses.length === 0 || hasDemoCourses) && (
            <div className="bg-[#FAF4E6] border border-[#E5C170]/70 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs sm:text-sm text-[#46534C]">
                <p className="font-semibold text-[#17201B]">
                  Grade em modo de demonstração local
                </p>
                <p className="mt-1">
                  Enquanto os cursos não forem publicados na nuvem, as inscrições dos alunos ficam salvas apenas no navegador onde foram feitas e não aparecem em outros dispositivos.
                </p>
              </div>
              {!isInstructorMode && isStaff && (
                <button
                  type="button"
                  disabled={seeding}
                  onClick={() => void handleSeedOfficial()}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#9A6F1C] hover:bg-[#7c5814] disabled:opacity-60 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                  <span>{seeding ? 'Publicando…' : 'Publicar Grade na Nuvem'}</span>
                </button>
              )}
            </div>
          )}

          <div className="flex justify-between items-center">
            <h2 className="font-editorial text-2xl font-semibold text-[#17201B]">
              Cursos e vagas
            </h2>
            <button
              type="button"
              onClick={openNewCourse}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#1B5E3C] hover:bg-[#14492E] rounded-lg cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Novo curso</span>
            </button>
          </div>

          <div className="divide-y divide-[#E3E0D8] bg-white border border-[#E3E0D8] rounded-xl overflow-hidden">
            {courses.map((c) => (
              <div
                key={c.id}
                className="px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div>
                  <p className="text-xs text-[#66736C] tabular-nums">
                    {c.level} · {c.status} · {c.enrolledCount}/{c.capacity}{' '}
                    inscritos · {c.durationMonths} meses
                  </p>
                  <h3 className="font-editorial text-xl font-semibold text-[#17201B] mt-1">
                    {c.title}
                  </h3>
                  <p className="text-xs text-[#46534C] mt-0.5">
                    {c.instructor} · Início: {c.startDate}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditCourse(c)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#17201B] bg-[#F2F0EA] hover:bg-[#E3E0D8] rounded-lg cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                    Editar
                  </button>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => void handleDeleteCourse(c.id)}
                      aria-label={`Excluir ${c.title}`}
                      className="inline-flex items-center justify-center w-9 h-9 text-[#991B1B] hover:bg-[#FEF2F2] rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            ))}
            {courses.length === 0 && (
              <p className="px-6 py-10 text-center text-sm text-[#66736C]">
                Nenhum curso cadastrado.
              </p>
            )}
          </div>
        </div>
      )}

      {/* ─── Tab: Inscrições & CSV ─── */}
      {isInstructorMode && tab === 'registrations' && (
        <div className="space-y-5">
          {(hasDemoCourses || usingSimulatedRegistrations) && (
            <div className="bg-[#FAF4E6] border border-[#E5C170]/70 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm text-[#46534C]">
              <div>
                <p className="font-semibold text-[#17201B]">
                  {hasDemoCourses
                    ? 'Atenção: as inscrições reais ainda não estão indo para a nuvem'
                    : 'Exibindo inscrições de exemplo (nenhuma inscrição real na nuvem ainda)'}
                </p>
                <p className="mt-1">
                  {hasDemoCourses
                    ? 'Clique em "Publicar Grade na Nuvem" para que todas as inscrições sejam gravadas no banco de dados e apareçam em "Meus cursos inscritos" em todos os navegadores.'
                    : 'Os nomes abaixo são apenas ilustrativos. Assim que o primeiro aluno concluir uma inscrição real, esta lista será substituída automaticamente.'}
                </p>
              </div>
              {!isInstructorMode && hasDemoCourses && isStaff && (
                <button
                  type="button"
                  disabled={seeding}
                  onClick={() => void handleSeedOfficial()}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#9A6F1C] hover:bg-[#7c5814] disabled:opacity-60 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                  <span>{seeding ? 'Publicando…' : 'Publicar Grade na Nuvem'}</span>
                </button>
              )}
            </div>
          )}

          <div className="bg-white border border-[#E3E0D8] rounded-xl p-4 flex flex-col lg:flex-row gap-3">
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-[#66736C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={regSearch}
                onChange={(e) => setRegSearch(e.target.value)}
                placeholder="Buscar por nome, e-mail, igreja ou protocolo…"
                className="w-full pl-10 pr-4 py-2 text-sm bg-[#FAF9F6] border border-[#E3E0D8] rounded-lg focus:border-[#1B5E3C] focus:bg-white focus:outline-none"
              />
            </div>
            <select
              value={regCourseFilter}
              onChange={(e) => setRegCourseFilter(e.target.value)}
              className="px-3 py-2 text-sm bg-[#FAF9F6] border border-[#E3E0D8] rounded-lg"
            >
              <option value="all">Todos os cursos</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
            <select
              value={regStatusFilter}
              onChange={(e) =>
                setRegStatusFilter(
                  e.target.value as 'all' | RegistrationStatus
                )
              }
              className="px-3 py-2 text-sm bg-[#FAF9F6] border border-[#E3E0D8] rounded-lg"
            >
              <option value="all">Todos os status</option>
              <option value="Confirmada">Confirmada</option>
              <option value="Pendente">Pendente</option>
              <option value="Cancelada">Cancelada</option>
            </select>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleExportRegistrationsXls}
                disabled={filteredRegistrations.length === 0}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-sm font-medium text-white bg-[#1B5E3C] hover:bg-[#14492E] disabled:bg-[#CDC8BC] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
                <span>.XLS</span>
              </button>
              <button
                type="button"
                onClick={() => void handleExportRegistrationsPdf()}
                disabled={filteredRegistrations.length === 0}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-sm font-semibold text-[#0E281C] bg-[#D4A94E] hover:bg-[#E0B962] disabled:bg-[#CDC8BC] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileText className="w-4 h-4" aria-hidden="true" />
                <span>PDF</span>
              </button>
            </div>
          </div>

          <div className="bg-white border border-[#E3E0D8] rounded-xl overflow-x-auto">
            <table className="w-full text-sm text-left min-w-[780px]">
              <thead className="bg-[#FAF9F6] border-b border-[#E3E0D8] text-xs uppercase tracking-wider text-[#66736C]">
                <tr>
                  <th className="px-5 py-3 font-medium">Protocolo</th>
                  <th className="px-5 py-3 font-medium">Aluno</th>
                  <th className="px-5 py-3 font-medium">Contato</th>
                  <th className="px-5 py-3 font-medium">Curso</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3E0D8]">
                {filteredRegistrations.map((r) => (
                  <tr key={r.id}>
                    <td className="px-5 py-3.5 font-mono text-xs text-[#1B5E3C] tabular-nums">
                      {r.protocol}
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-[#17201B]">{r.fullName}</p>
                      <p className="text-xs text-[#66736C]">
                        {r.church || 'Sem congregação informada'}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-[#46534C]">
                      <p>{r.email}</p>
                      <p className="tabular-nums">{r.phone}</p>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-[#17201B] max-w-[200px]">
                      {r.courseTitle}
                    </td>
                    <td className="px-5 py-3.5">
                      <select
                        value={r.status}
                        aria-label={`Status de ${r.fullName}`}
                        onChange={(e) =>
                          void handleUpdateRegStatus(
                            r.id,
                            e.target.value as RegistrationStatus
                          )
                        }
                        className="px-2.5 py-1.5 text-xs bg-[#FAF9F6] border border-[#CDC8BC] rounded-md"
                      >
                        <option value="Confirmada">Confirmada</option>
                        <option value="Pendente">Pendente</option>
                        <option value="Cancelada">Cancelada</option>
                      </select>
                    </td>
                  </tr>
                ))}
                {filteredRegistrations.length === 0 && (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-5 py-10 text-center text-sm text-[#66736C]"
                    >
                      Nenhuma inscrição encontrada.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ─── Tab: Mural ─── */}
      {isInstructorMode && tab === 'mural' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <form
            onSubmit={(e) => void handleCreateAnnouncement(e)}
            className="lg:col-span-5 bg-white border border-[#E3E0D8] rounded-xl p-6 space-y-4 self-start"
          >
            <h2 className="font-editorial text-2xl font-semibold text-[#17201B]">
              Publicar aviso
            </h2>
            <div>
              <label className="block text-sm font-medium mb-1">Título *</label>
              <input
                type="text"
                required
                maxLength={140}
                value={aTitle}
                onChange={(e) => setATitle(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-[#CDC8BC] rounded-lg"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium mb-1">
                  Categoria
                </label>
                <select
                  value={aCategory}
                  onChange={(e) =>
                    setACategory(e.target.value as AnnouncementCategory)
                  }
                  className="w-full px-3 py-2 text-sm border border-[#CDC8BC] rounded-lg"
                >
                  <option value="Aviso Geral">Aviso Geral</option>
                  <option value="Calendário">Calendário</option>
                  <option value="Material Novo">Material Novo</option>
                  <option value="Avaliação">Avaliação</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">
                  Referência de data
                </label>
                <input
                  type="text"
                  required
                  maxLength={40}
                  value={aDateLabel}
                  onChange={(e) => setADateLabel(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#CDC8BC] rounded-lg"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                Comunicado *
              </label>
              <textarea
                required
                rows={5}
                maxLength={3000}
                value={aBody}
                onChange={(e) => setABody(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-[#CDC8BC] rounded-lg resize-y"
              />
            </div>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={aPinned}
                onChange={(e) => setAPinned(e.target.checked)}
                className="accent-[#1B5E3C]"
              />
              <span>Fixar no topo do mural</span>
            </label>
            <button
              type="submit"
              disabled={savingAnn}
              className="w-full py-2.5 text-sm font-medium text-white bg-[#1B5E3C] hover:bg-[#14492E] rounded-lg cursor-pointer"
            >
              {savingAnn ? 'Publicando…' : 'Publicar comunicado'}
            </button>
          </form>

          <div className="lg:col-span-7 divide-y divide-[#E3E0D8] bg-white border border-[#E3E0D8] rounded-xl overflow-hidden self-start">
            {announcements.map((a) => (
              <div
                key={a.id}
                className="px-6 py-4 flex items-start justify-between gap-4"
              >
                <div>
                  <p className="text-xs text-[#66736C] tabular-nums">
                    {a.pinned ? 'Fixado · ' : ''}
                    {a.category} · {a.dateLabel} · {a.viewsCount}{' '}
                    {a.viewsCount === 1 ? 'visualização' : 'visualizações'}
                  </p>
                  <h3 className="font-editorial text-lg font-semibold text-[#17201B] mt-1">
                    {a.title}
                  </h3>
                  <p className="text-xs text-[#46534C] mt-1 line-clamp-2">
                    {a.body}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleTogglePin(a)}
                    title={a.pinned ? 'Desafixar' : 'Fixar'}
                    className={`w-9 h-9 inline-flex items-center justify-center rounded-lg cursor-pointer ${
                      a.pinned
                        ? 'text-[#9A6F1C] bg-[#FAF4E6]'
                        : 'text-[#66736C] hover:bg-[#F2F0EA]'
                    }`}
                  >
                    <Pin className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteAnnouncement(a.id)}
                    aria-label="Excluir aviso"
                    className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-[#991B1B] hover:bg-[#FEF2F2] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ─── Tab: Biblioteca PDF ─── */}
      {isInstructorMode && tab === 'pdfs' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <form
            onSubmit={(e) => void handleCreateMaterial(e)}
            className="lg:col-span-5 bg-white border border-[#E3E0D8] rounded-xl p-6 space-y-4 self-start"
          >
            <h2 className="font-editorial text-2xl font-semibold text-[#17201B]">
              Cadastrar apostila PDF
            </h2>
            <div>
              <label className="block text-sm font-medium mb-1">Curso *</label>
              <select
                value={mCourseId || courses[0]?.id || ''}
                onChange={(e) => setMCourseId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#CDC8BC] rounded-lg"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-sm font-medium mb-1">Módulo</label>
                <input
                  type="number"
                  min={1}
                  max={24}
                  value={mModuleNum}
                  onChange={(e) => setMModuleNum(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-[#CDC8BC] rounded-lg tabular-nums"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-sm font-medium mb-1">
                  Nome do módulo *
                </label>
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={mModuleTitle}
                  onChange={(e) => setMModuleTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#CDC8BC] rounded-lg"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                Título do material *
              </label>
              <input
                type="text"
                required
                maxLength={160}
                value={mTitle}
                onChange={(e) => setMTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#CDC8BC] rounded-lg"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium mb-1">
                  Páginas
                </label>
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={mPages}
                  onChange={(e) => setMPages(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-[#CDC8BC] rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">
                  Tamanho
                </label>
                <input
                  type="text"
                  maxLength={30}
                  value={mSize}
                  onChange={(e) => setMSize(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#CDC8BC] rounded-lg"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                Texto-base bíblico (opcional)
              </label>
              <input
                type="text"
                maxLength={120}
                value={mScripture}
                onChange={(e) => setMScripture(e.target.value)}
                placeholder="Ex.: Romanos 10.15"
                className="w-full px-3 py-2 text-sm border border-[#CDC8BC] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                Descrição breve
              </label>
              <input
                type="text"
                maxLength={1000}
                value={mDesc}
                onChange={(e) => setMDesc(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#CDC8BC] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                Link externo do PDF (opcional)
              </label>
              <input
                type="url"
                maxLength={1000}
                value={mPdfUrl}
                onChange={(e) => setMPdfUrl(e.target.value)}
                placeholder="https://... (ou deixe em branco para gerar PDF do texto abaixo)"
                className="w-full px-3 py-2 text-sm border border-[#CDC8BC] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                Conteúdo da apostila (gera PDF automaticamente)
              </label>
              <textarea
                rows={4}
                maxLength={15000}
                value={mContent}
                onChange={(e) => setMContent(e.target.value)}
                placeholder="Use '## Título' para seções e '> citação' para versículos."
                className="w-full px-3 py-2 text-sm border border-[#CDC8BC] rounded-lg resize-y"
              />
            </div>
            <button
              type="submit"
              disabled={savingMat || courses.length === 0}
              className="w-full py-2.5 text-sm font-medium text-white bg-[#1B5E3C] hover:bg-[#14492E] rounded-lg cursor-pointer"
            >
              {savingMat ? 'Salvando…' : 'Adicionar à biblioteca'}
            </button>
          </form>

          <div className="lg:col-span-7 divide-y divide-[#E3E0D8] bg-white border border-[#E3E0D8] rounded-xl overflow-hidden self-start">
            {materials.map((m) => (
              <div
                key={m.id}
                className="px-6 py-4 flex items-start justify-between gap-4"
              >
                <div>
                  <p className="text-xs text-[#66736C] tabular-nums">
                    Módulo {m.moduleNumber} · {m.pages}{' '}
                    {m.pages === 1 ? 'pág.' : 'págs.'} · {m.downloadsCount}{' '}
                    {m.downloadsCount === 1 ? 'download' : 'downloads'}
                  </p>
                  <h3 className="font-editorial text-lg font-semibold text-[#17201B] mt-1">
                    {m.title}
                  </h3>
                  <p className="text-xs text-[#1B5E3C]">{m.courseTitle}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDeleteMaterial(m.id)}
                  aria-label="Excluir material"
                  className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-[#991B1B] hover:bg-[#FEF2F2] shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            ))}
            {materials.length === 0 && (
              <p className="px-6 py-10 text-center text-sm text-[#66736C]">
                Nenhum material PDF cadastrado.
              </p>
            )}
          </div>
        </div>
      )}

      {/* ─── Tab: Responder Dúvidas ─── */}
      {isInstructorMode && tab === 'doubts' && (
        <div className="space-y-5">
          <div className="inline-flex flex-wrap gap-1 p-1 bg-[#F2F0EA] border border-[#E3E0D8] rounded-lg">
            {(['all', 'Pendente', 'Em análise', 'Respondida'] as const).map(
              (s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setDoubtStatusFilter(s)}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                    doubtStatusFilter === s
                      ? 'bg-white text-[#17201B]'
                      : 'text-[#46534C]'
                  }`}
                >
                  {s === 'all' ? 'Todas' : s}
                </button>
              )
            )}
          </div>

          <div className="space-y-4">
            {filteredDoubts.map((d) => (
              <article
                key={d.id}
                className="bg-white border border-[#E3E0D8] rounded-xl p-6 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-xs text-[#66736C]">
                        <strong className="text-[#17201B]">
                          {d.studentName}
                        </strong>{' '}
                        · {d.courseTitle}
                        {d.moduleRef ? ` · ${d.moduleRef}` : ''}
                      </p>
                      {d.subject
                        .toLowerCase()
                        .startsWith('pedido especial de material') && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#FAF4E6] border border-[#D4A94E]/60 text-[#9A6F1C] text-[10px] font-semibold uppercase tracking-wider">
                          Pedido especial PDF
                        </span>
                      )}
                    </div>
                    <h3 className="font-editorial text-xl font-semibold text-[#17201B] mt-1">
                      {d.subject}
                    </h3>
                  </div>
                  <span className="text-xs font-medium text-[#1B5E3C]">
                    Status: {d.status}
                  </span>
                </div>
                <p className="text-sm text-[#46534C] whitespace-pre-line">
                  {d.question}
                </p>
                <textarea
                  rows={3}
                  maxLength={4000}
                  value={replyDrafts[d.id] ?? d.answer ?? ''}
                  onChange={(e) =>
                    setReplyDrafts((prev) => ({
                      ...prev,
                      [d.id]: e.target.value,
                    }))
                  }
                  placeholder="Escreva a resposta pastoral/acadêmica ao aluno…"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#CDC8BC] rounded-lg resize-y"
                />
                <div className="flex flex-wrap gap-2 justify-end">
                  <button
                    type="button"
                    disabled={savingDoubtId === d.id}
                    onClick={() => void handleAnswerDoubt(d, 'Em análise')}
                    className="px-4 py-2 text-xs font-medium text-[#17201B] bg-[#F2F0EA] hover:bg-[#E3E0D8] rounded-lg cursor-pointer"
                  >
                    Marcar em análise
                  </button>
                  <button
                    type="button"
                    disabled={savingDoubtId === d.id}
                    onClick={() => void handleAnswerDoubt(d, 'Respondida')}
                    className="px-4 py-2 text-xs font-medium text-white bg-[#1B5E3C] hover:bg-[#14492E] rounded-lg cursor-pointer"
                  >
                    Enviar resposta
                  </button>
                </div>
              </article>
            ))}
            {filteredDoubts.length === 0 && (
              <p className="bg-white border border-[#E3E0D8] rounded-xl p-10 text-center text-sm text-[#66736C]">
                Nenhuma dúvida neste filtro.
              </p>
            )}
          </div>
        </div>
      )}

      {/* ─── Tab: Avaliações e Resultados ─── */}
      {isInstructorMode && tab === 'quizzes' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <form
              onSubmit={(e) => void handleCreateQuiz(e)}
              className="lg:col-span-6 bg-white border border-[#E3E0D8] rounded-xl p-6 space-y-4"
            >
              <h2 className="font-editorial text-2xl font-semibold text-[#17201B]">
                Criar nova avaliação
              </h2>
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-sm font-medium mb-1">
                    Curso
                  </label>
                  <select
                    value={qCourseId || courses[0]?.id || ''}
                    onChange={(e) => setQCourseId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#CDC8BC] rounded-lg"
                  >
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Módulo
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={24}
                    value={qModuleNum}
                    onChange={(e) => setQModuleNum(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm border border-[#CDC8BC] rounded-lg tabular-nums"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-sm font-medium mb-1">
                    Título da avaliação *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={140}
                    value={qTitle}
                    onChange={(e) => setQTitle(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#CDC8BC] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Mínimo (%)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={qPassing}
                    onChange={(e) => setQPassing(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm border border-[#CDC8BC] rounded-lg tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">
                  Descrição
                </label>
                <input
                  type="text"
                  maxLength={800}
                  value={qDesc}
                  onChange={(e) => setQDesc(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#CDC8BC] rounded-lg"
                />
              </div>

              <div className="pt-4 border-t border-[#E3E0D8] space-y-3">
                <p className="text-sm font-semibold text-[#17201B]">
                  Adicionar questão ({qQuestions.length}{' '}
                  {qQuestions.length === 1 ? 'adicionada' : 'adicionadas'})
                </p>
                <input
                  type="text"
                  value={qPrompt}
                  onChange={(e) => setQPrompt(e.target.value)}
                  placeholder="Enunciado da pergunta"
                  className="w-full px-3 py-2 text-sm border border-[#CDC8BC] rounded-lg"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {qOpts.map((opt, idx) => (
                    <input
                      key={idx}
                      type="text"
                      value={opt}
                      onChange={(e) =>
                        setQOpts((prev) =>
                          prev.map((o, i) => (i === idx ? e.target.value : o))
                        )
                      }
                      placeholder={`Alternativa ${idx + 1}`}
                      className="px-3 py-2 text-xs border border-[#CDC8BC] rounded-lg"
                    />
                  ))}
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <select
                    value={qCorrect}
                    onChange={(e) => setQCorrect(Number(e.target.value))}
                    className="px-3 py-2 text-xs border border-[#CDC8BC] rounded-lg"
                  >
                    <option value={0}>Correta: 1</option>
                    <option value={1}>Correta: 2</option>
                    <option value={2}>Correta: 3</option>
                    <option value={3}>Correta: 4</option>
                  </select>
                  <input
                    type="text"
                    value={qExp}
                    onChange={(e) => setQExp(e.target.value)}
                    placeholder="Comentário bíblico"
                    className="col-span-2 px-3 py-2 text-xs border border-[#CDC8BC] rounded-lg"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAddQuizQuestion}
                  className="px-4 py-2 text-xs font-medium text-[#17201B] bg-[#F2F0EA] hover:bg-[#E3E0D8] rounded-lg cursor-pointer"
                >
                  + Incluir questão
                </button>
              </div>

              <button
                type="submit"
                disabled={savingQuiz || qQuestions.length === 0}
                className="w-full py-2.5 text-sm font-medium text-white bg-[#1B5E3C] hover:bg-[#14492E] disabled:bg-[#CDC8BC] rounded-lg cursor-pointer"
              >
                {savingQuiz ? 'Publicando…' : 'Salvar e publicar avaliação'}
              </button>
            </form>

            <div className="lg:col-span-6 space-y-6">
              <div className="divide-y divide-[#E3E0D8] bg-white border border-[#E3E0D8] rounded-xl overflow-hidden">
                {quizzes.map((qz) => (
                  <div
                    key={qz.id}
                    className="px-5 py-4 flex items-center justify-between gap-4"
                  >
                    <div>
                      <p className="text-xs text-[#66736C] tabular-nums">
                        Módulo {qz.moduleNumber} · {qz.questions.length}{' '}
                        {qz.questions.length === 1 ? 'questão' : 'questões'} ·{' '}
                        {qz.active ? 'Ativo' : 'Oculto'}
                      </p>
                      <h3 className="font-editorial text-lg font-semibold text-[#17201B]">
                        {qz.title}
                      </h3>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleToggleQuizActive(qz)}
                        className="px-3 py-1.5 text-xs font-medium bg-[#F2F0EA] rounded-md cursor-pointer"
                      >
                        {qz.active ? 'Pausar' : 'Ativar'}
                      </button>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteQuiz(qz.id)}
                          className="w-8 h-8 inline-flex items-center justify-center text-[#991B1B] hover:bg-[#FEF2F2] rounded-md cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="bg-white border border-[#E3E0D8] rounded-xl overflow-x-auto">
                <div className="px-5 py-3.5 border-b border-[#E3E0D8] flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-editorial text-lg font-semibold text-[#17201B]">
                      Resultados e respostas individuais
                    </h3>
                    <p className="text-[11px] text-[#66736C]">
                      Visíveis exclusivamente neste Painel do Administrador.
                    </p>
                  </div>
                </div>
                <table className="w-full text-xs text-left min-w-[560px]">
                  <thead className="bg-[#FAF9F6] text-[#66736C] border-b border-[#E3E0D8]">
                    <tr>
                      <th className="px-4 py-2.5">Aluno</th>
                      <th className="px-4 py-2.5">Módulo / Avaliação</th>
                      <th className="px-4 py-2.5">Acertos</th>
                      <th className="px-4 py-2.5">Nota</th>
                      <th className="px-4 py-2.5 text-right">Respostas</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E3E0D8]">
                    {attempts.map((a) => {
                      const matchedQuiz = quizzes.find((q) => q.id === a.quizId);
                      const isExpanded = expandedAttemptId === a.id;
                      return (
                        <React.Fragment key={a.id}>
                          <tr>
                            <td className="px-4 py-2.5 font-medium text-[#17201B]">
                              {a.studentName}
                            </td>
                            <td className="px-4 py-2.5 text-[#46534C]">
                              {matchedQuiz
                                ? `Mód. ${matchedQuiz.moduleNumber} · `
                                : ''}
                              {a.quizTitle}
                            </td>
                            <td className="px-4 py-2.5 text-[#46534C] tabular-nums">
                              {a.correctCount}/{a.totalQuestions}
                            </td>
                            <td className="px-4 py-2.5 font-mono font-semibold tabular-nums">
                              <span
                                className={
                                  a.passed ? 'text-[#1B5E3C]' : 'text-[#9A6F1C]'
                                }
                              >
                                {a.score}%
                              </span>
                            </td>
                            <td className="px-4 py-2.5 text-right">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedAttemptId(isExpanded ? null : a.id)
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-[#1B5E3C] bg-[#ECF4EF] hover:bg-[#dcebe2] rounded-md cursor-pointer whitespace-nowrap"
                              >
                                {isExpanded ? (
                                  <>
                                    <X className="w-3 h-3" aria-hidden="true" />
                                    <span>Ocultar</span>
                                  </>
                                ) : (
                                  <>
                                    <Eye className="w-3 h-3" aria-hidden="true" />
                                    <span>Ver respostas</span>
                                  </>
                                )}
                              </button>
                            </td>
                          </tr>
                          {isExpanded && (
                            <tr>
                              <td
                                colSpan={5}
                                className="px-4 py-4 bg-[#FAF9F6] border-t border-[#E3E0D8]"
                              >
                                <div className="space-y-3">
                                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#9A6F1C]">
                                    Respostas individuais de {a.studentName} —{' '}
                                    {a.passed ? 'Aprovado' : 'Em revisão'} ({a.score}%)
                                  </p>
                                  {matchedQuiz ? (
                                    matchedQuiz.questions.map((q, qIdx) => {
                                      const picked = a.answers[qIdx];
                                      const isCorrect = picked === q.correctIndex;
                                      return (
                                        <div
                                          key={q.id}
                                          className="p-3 bg-white border border-[#E3E0D8] rounded-lg space-y-1"
                                        >
                                          <p className="text-xs font-medium text-[#17201B]">
                                            {qIdx + 1}. {q.prompt}
                                          </p>
                                          <p
                                            className={`text-[11px] font-semibold ${
                                              isCorrect
                                                ? 'text-[#1B5E3C]'
                                                : 'text-[#991B1B]'
                                            }`}
                                          >
                                            {isCorrect ? 'Correta' : 'Incorreta'} —{' '}
                                            Resposta marcada:{' '}
                                            {typeof picked === 'number' &&
                                            q.options[picked]
                                              ? q.options[picked]
                                              : 'Não registrada'}
                                          </p>
                                          {!isCorrect && (
                                            <p className="text-[11px] text-[#1B5E3C]">
                                              Alternativa correta:{' '}
                                              {q.options[q.correctIndex]}
                                            </p>
                                          )}
                                          {q.explanation && (
                                            <p className="text-[11px] text-[#46534C]">
                                              Comentário: {q.explanation}
                                            </p>
                                          )}
                                        </div>
                                      );
                                    })
                                  ) : (
                                    <p className="text-xs text-[#46534C] tabular-nums">
                                      Índices de respostas registradas:{' '}
                                      {a.answers.map((v) => v + 1).join(', ')}
                                    </p>
                                  )}
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                    {attempts.length === 0 && (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-4 py-6 text-center text-[#66736C]"
                        >
                          Nenhuma tentativa registrada ainda.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─── Tab: Equipe e Perfis (Admin Only) ─── */}
      {!isInstructorMode && tab === 'team' && isAdmin && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5 bg-white border border-[#E3E0D8] rounded-xl p-6 space-y-4 self-start">
            <h2 className="font-editorial text-2xl font-semibold text-[#17201B]">
              Atribuir perfil manual
            </h2>
            <p className="text-xs text-[#46534C]">
              Defina quem pode atuar como instrutor ou administrador da
              plataforma.
            </p>
            <input
              type="text"
              value={manualRoleUid}
              onChange={(e) => setManualRoleUid(e.target.value)}
              placeholder="UID do usuário"
              className="w-full px-3 py-2 text-sm border border-[#CDC8BC] rounded-lg font-mono"
            />
            <input
              type="text"
              value={manualRoleName}
              onChange={(e) => setManualRoleName(e.target.value)}
              placeholder="Nome (opcional)"
              className="w-full px-3 py-2 text-sm border border-[#CDC8BC] rounded-lg"
            />
            <input
              type="email"
              value={manualRoleEmail}
              onChange={(e) => setManualRoleEmail(e.target.value)}
              placeholder="E-mail (opcional)"
              className="w-full px-3 py-2 text-sm border border-[#CDC8BC] rounded-lg"
            />
            <select
              value={manualRoleValue}
              onChange={(e) =>
                setManualRoleValue(e.target.value as UserRoleType)
              }
              className="w-full px-3 py-2 text-sm border border-[#CDC8BC] rounded-lg"
            >
              <option value="instrutor">Instrutor</option>
              <option value="administrador">Administrador</option>
              <option value="aluno">Aluno</option>
            </select>
            <button
              type="button"
              disabled={savingRole || !manualRoleUid.trim()}
              onClick={() =>
                void handleAssignRole(
                  manualRoleUid,
                  manualRoleValue,
                  manualRoleEmail,
                  manualRoleName
                )
              }
              className="w-full py-2.5 text-sm font-medium text-white bg-[#1B5E3C] hover:bg-[#14492E] disabled:bg-[#CDC8BC] rounded-lg cursor-pointer"
            >
              Salvar perfil
            </button>
          </div>

          <div className="lg:col-span-7 bg-white border border-[#E3E0D8] rounded-xl overflow-x-auto self-start">
            <div className="px-6 py-4 border-b border-[#E3E0D8]">
              <h3 className="font-editorial text-xl font-semibold text-[#17201B]">
                Usuários cadastrados
              </h3>
            </div>
            <table className="w-full text-sm text-left min-w-[520px]">
              <thead className="bg-[#FAF9F6] text-xs uppercase text-[#66736C] border-b border-[#E3E0D8]">
                <tr>
                  <th className="px-5 py-3">Nome / E-mail</th>
                  <th className="px-5 py-3">Perfil atual</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3E0D8]">
                {usersList.map((u) => {
                  const rec = rolesList.find((r) => r.uid === u.uid);
                  const currentRole: UserRoleType =
                    u.email === 'portal.estudobiblico2027@gmail.com'
                      ? 'administrador'
                      : rec?.role || 'aluno';
                  return (
                    <tr key={u.uid}>
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-[#17201B]">
                          {u.displayName}
                        </p>
                        <p className="text-xs text-[#66736C]">{u.email}</p>
                      </td>
                      <td className="px-5 py-3.5">
                        <select
                          value={currentRole}
                          disabled={
                            u.email === 'portal.estudobiblico2027@gmail.com'
                          }
                          onChange={(e) =>
                            void handleAssignRole(
                              u.uid,
                              e.target.value as UserRoleType,
                              u.email,
                              u.displayName
                            )
                          }
                          className="px-2.5 py-1.5 text-xs border border-[#CDC8BC] rounded-md bg-[#FAF9F6]"
                        >
                          <option value="aluno">Aluno</option>
                          <option value="instrutor">Instrutor</option>
                          <option value="administrador">Administrador</option>
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ─── Modal de Curso ─── */}
      {courseFormOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#17201B]/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={(e) => void handleSaveCourse(e)}
            className="max-w-2xl w-full bg-white border border-[#E3E0D8] rounded-xl overflow-hidden flex flex-col max-h-[90vh]"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E3E0D8]">
              <h2 className="font-editorial text-2xl font-semibold text-[#17201B]">
                {editingCourse ? 'Editar curso' : 'Novo curso'}
              </h2>
              <button
                type="button"
                onClick={() => setCourseFormOpen(false)}
                className="w-9 h-9 inline-flex items-center justify-center rounded-lg hover:bg-[#F2F0EA] cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <div className="px-6 py-5 space-y-4 overflow-y-auto">
              <div>
                <label className="block text-sm font-medium mb-1">
                  Título *
                </label>
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={cTitle}
                  onChange={(e) => setCTitle(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-[#CDC8BC] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">
                  Descrição *
                </label>
                <textarea
                  required
                  rows={3}
                  maxLength={2000}
                  value={cDesc}
                  onChange={(e) => setCDesc(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-[#CDC8BC] rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Nível
                  </label>
                  <select
                    value={cLevel}
                    onChange={(e) => setCLevel(e.target.value as CourseLevel)}
                    className="w-full px-2.5 py-2 text-sm border border-[#CDC8BC] rounded-lg"
                  >
                    <option value="Básico">Básico</option>
                    <option value="Intermediário">Intermediário</option>
                    <option value="Avançado">Avançado</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Duração (meses)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={24}
                    value={cDuration}
                    onChange={(e) => setCDuration(Number(e.target.value))}
                    className="w-full px-2.5 py-2 text-sm border border-[#CDC8BC] rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Vagas
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={5000}
                    value={cCapacity}
                    onChange={(e) => setCCapacity(Number(e.target.value))}
                    className="w-full px-2.5 py-2 text-sm border border-[#CDC8BC] rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Status
                  </label>
                  <select
                    value={cStatus}
                    onChange={(e) => setCStatus(e.target.value as CourseStatus)}
                    className="w-full px-2.5 py-2 text-sm border border-[#CDC8BC] rounded-lg"
                  >
                    <option value="Aberto">Aberto</option>
                    <option value="Lotado">Lotado</option>
                    <option value="Encerrado">Encerrado</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Instrutor *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={cInstructor}
                    onChange={(e) => setCInstructor(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#CDC8BC] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Previsão de início *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={40}
                    value={cStartDate}
                    onChange={(e) => setCStartDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#CDC8BC] rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  Objetivos (um por linha, máx. 8) *
                </label>
                <textarea
                  rows={3}
                  required
                  value={cObjectives}
                  onChange={(e) => setCObjectives(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#CDC8BC] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  Módulos (um por linha, máx. 12) *
                </label>
                <textarea
                  rows={4}
                  required
                  value={cModules}
                  onChange={(e) => setCModules(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#CDC8BC] rounded-lg"
                />
              </div>
            </div>
            <div className="px-6 py-4 border-t border-[#E3E0D8] flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setCourseFormOpen(false)}
                className="px-4 py-2 text-sm font-medium text-[#46534C] hover:bg-[#F2F0EA] rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={savingCourse}
                className="px-5 py-2 text-sm font-medium text-white bg-[#1B5E3C] hover:bg-[#14492E] rounded-lg cursor-pointer"
              >
                {savingCourse ? 'Salvando…' : 'Salvar curso'}
              </button>
            </div>
          </form>
        </div>
      )}

        {/* Unsaved Changes Confirmation on SAIR */}
        {exitConfirmOpen && (
          <div
            className="fixed inset-0 z-50 bg-[#0E281C]/65 backdrop-blur-[2px] flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="exit-confirm-title"
          >
            <div className="w-full max-w-sm bg-white border border-[#E3E0D8] rounded-xl shadow-2xl p-6 space-y-4">
              <h2
                id="exit-confirm-title"
                className="font-editorial text-xl font-semibold text-[#17201B]"
              >
                Alterações não salvas
              </h2>
              <p className="text-sm text-[#46534C]">
                Você possui alterações pendentes no Painel do Administrador.
                Deseja salvar antes de sair?
              </p>
              <div className="flex flex-wrap justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setExitConfirmOpen(false)}
                  className="px-3.5 py-2 text-xs font-medium text-[#46534C] bg-[#F2F0EA] rounded-lg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setExitConfirmOpen(false);
                    setIsFullscreen(false);
                    if (document.fullscreenElement && document.exitFullscreen) {
                      void document.exitFullscreen().catch(() => {});
                    }
                    onExitAdmin();
                  }}
                  className="px-3.5 py-2 text-xs font-medium text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-lg cursor-pointer"
                >
                  Sair sem salvar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void (async () => {
                      await onSaveAll();
                      setExitConfirmOpen(false);
                      setIsFullscreen(false);
                      if (
                        document.fullscreenElement &&
                        document.exitFullscreen
                      ) {
                        void document.exitFullscreen().catch(() => {});
                      }
                      onExitAdmin();
                    })();
                  }}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#1B5E3C] hover:bg-[#14492E] rounded-lg cursor-pointer"
                >
                  Salvar e sair
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

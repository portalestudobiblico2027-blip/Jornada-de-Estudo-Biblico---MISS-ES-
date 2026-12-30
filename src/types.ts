import type { Timestamp } from 'firebase/firestore';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export type UserRoleType = 'administrador' | 'instrutor' | 'aluno';

export type CourseLevel = 'Básico' | 'Intermediário' | 'Avançado';
export type CourseStatus = 'Aberto' | 'Lotado' | 'Encerrado';
export type RegistrationStatus = 'Confirmada' | 'Pendente' | 'Cancelada';
export type AnnouncementCategory =
  | 'Aviso Geral'
  | 'Calendário'
  | 'Material Novo'
  | 'Avaliação';
export type DoubtStatus = 'Pendente' | 'Em análise' | 'Respondida';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  church?: string;
  phone?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface UserRoleRecord {
  uid: string;
  role: UserRoleType;
  email?: string;
  displayName?: string;
  updatedBy: string;
  updatedAt?: Timestamp;
}

export interface Course {
  id: string;
  title: string;
  subtitle?: string;
  description: string;
  level: CourseLevel;
  durationMonths: number;
  capacity: number;
  enrolledCount: number;
  instructor: string;
  objectives: string[];
  modules: string[];
  status: CourseStatus;
  startDate: string;
  order: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Registration {
  id: string;
  protocol: string;
  userId: string;
  courseId: string;
  courseTitle: string;
  fullName: string;
  email: string;
  phone: string;
  church?: string;
  lgpdAccepted: boolean;
  status: RegistrationStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  category: AnnouncementCategory;
  authorName: string;
  authorId: string;
  pinned: boolean;
  dateLabel: string;
  viewsCount: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface StudyMaterial {
  id: string;
  courseId: string;
  courseTitle: string;
  moduleNumber: number;
  moduleTitle: string;
  title: string;
  description?: string;
  pages: number;
  fileSizeLabel: string;
  pdfUrl?: string;
  studyContent?: string;
  scriptureRef?: string;
  downloadsCount: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Doubt {
  id: string;
  userId: string;
  studentName: string;
  courseId: string;
  courseTitle: string;
  moduleRef?: string;
  subject: string;
  question: string;
  status: DoubtStatus;
  answer?: string;
  answeredBy?: string;
  answeredAt?: Timestamp;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface QuizQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface Quiz {
  id: string;
  courseId: string;
  courseTitle: string;
  moduleNumber: number;
  title: string;
  description?: string;
  passingScore: number;
  questions: QuizQuestion[];
  active: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface QuizAttempt {
  id: string;
  quizId: string;
  quizTitle: string;
  courseId: string;
  courseTitle: string;
  userId: string;
  studentName: string;
  score: number;
  correctCount: number;
  totalQuestions: number;
  passed: boolean;
  answers: number[];
  createdAt?: Timestamp;
}

export interface PortalStats {
  totalRegistrations: number;
  confirmedRegistrations: number;
  activeStudentsCount: number;
  totalDownloads: number;
  totalAnnouncementViews: number;
  totalDoubts: number;
  answeredDoubts: number;
  totalAttempts: number;
  averageQuizScore: number;
  passRate: number;
}

export type TextAlignOption = 'left' | 'center' | 'right' | 'justify';

export interface TextStyleSetting {
  align?: TextAlignOption;
  bold?: boolean;
}

export interface SiteSpecItem {
  id: string;
  label: string;
  value: string;
}

export interface VisionPillarItem {
  id: string;
  title: string;
  text: string;
}

export interface JourneyStepItem {
  id: string;
  num: string;
  title: string;
  desc: string;
}

export interface CalendarSlotItem {
  id: string;
  num: string;
  month: string;
  title: string;
  desc: string;
  deliverable: string;
}

export interface FaqItem {
  id: string;
  q: string;
  a: string;
}

export type FooterLinkAction =
  | 'section:projeto'
  | 'section:cursos'
  | 'section:calendario'
  | 'section:mural'
  | 'section:biblioteca-preview'
  | 'section:inscricao'
  | 'section:canal-duvidas'
  | 'section:duvidas-frequentes'
  | 'view:student'
  | 'view:guide'
  | 'modal:lgpd'
  | 'url';

export interface FooterLinkItem {
  id: string;
  label: string;
  action: FooterLinkAction;
  url?: string;
}

export interface FooterConfig {
  showLogo: boolean;
  logoUrl: string;
  logoAlt: string;
  title: string;
  description: string;
  quote: string;
  contactInfo: string;
  navTitle: string;
  navLinks: FooterLinkItem[];
  accessTitle: string;
  accessLinks: FooterLinkItem[];
  copyright: string;
  bottomInfo: string;
}

export interface SiteConfig {
  version: number;
  hero: {
    eyebrow: string;
    title: string;
    subtitle: string;
    instructorLabel: string;
    instructorName: string;
    primaryCta: string;
    secondaryCta: string;
    quote: string;
    quoteRef: string;
    logoUrl: string;
    logoAlt: string;
  };
  specs: SiteSpecItem[];
  vision: {
    eyebrow: string;
    title: string;
    description: string;
    pillars: VisionPillarItem[];
    instructorEyebrow: string;
    instructorName: string;
    instructorDept: string;
    instructorBio: string;
    highlights: string[];
  };
  journey: {
    eyebrow: string;
    title: string;
    subtitle: string;
    steps: JourneyStepItem[];
    showManualCard?: boolean;
    manualEyebrow?: string;
    manualTitle?: string;
    manualDescription?: string;
    manualPdfUrl?: string;
    manualPdfFileName?: string;
    manualPdfSizeLabel?: string;
    manualPdfUpdatedAtIso?: string;
  };
  coursesSection: {
    eyebrow: string;
    title: string;
    subtitle: string;
  };
  calendarSection: {
    eyebrow: string;
    title: string;
    subtitle: string;
    slots: CalendarSlotItem[];
  };
  muralSection: {
    eyebrow: string;
    title: string;
    subtitle: string;
  };
  resourcesSection: {
    eyebrow: string;
    title: string;
    subtitle: string;
  };
  registrationSection: {
    eyebrow: string;
    title: string;
    subtitle: string;
  };
  doubtsSection: {
    eyebrow: string;
    title: string;
    subtitle: string;
  };
  faqSection: {
    eyebrow: string;
    title: string;
    items: FaqItem[];
  };
  footer: FooterConfig;
  textStyles: Record<string, TextStyleSetting>;
  updatedAtIso?: string;
}

export interface BackupSummary {
  coursesCount: number;
  calendarSlotsCount: number;
  faqCount: number;
  announcementsCount: number;
  materialsCount: number;
  quizzesCount: number;
  registrationsCount: number;
  doubtsCount: number;
}

export interface BackupPayload {
  schemaVersion: number;
  exportedAtIso: string;
  siteConfig: SiteConfig;
  courses: Course[];
  announcements: Announcement[];
  materials: StudyMaterial[];
  quizzes: Quiz[];
  registrationsCount: number;
  doubtsCount: number;
}

export interface BackupSnapshotRecord {
  id: string;
  label: string;
  kind: 'auto' | 'manual';
  createdAtIso: string;
  createdByName: string;
  source: 'local' | 'cloud';
  summary: BackupSummary;
  payload: BackupPayload;
}


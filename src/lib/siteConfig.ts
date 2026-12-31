import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { clampStr, db, safeId } from './firebase';
import type {
  Announcement,
  BackupPayload,
  BackupSnapshotRecord,
  BackupSummary,
  Course,
  Quiz,
  SiteConfig,
  StudyMaterial,
  TextStyleSetting,
} from '../types';

const SITE_CONFIG_STORAGE_KEY = 'jeb2027_site_config_v2';
const LEGACY_SITE_CONFIG_KEYS = ['jeb2027_site_config_v1'];
const LOCAL_BACKUPS_STORAGE_KEY = 'jeb2027_backups_v1';
const PASSCODE_STORAGE_KEY = 'jeb2027_admin_hash_v1';
const INSTRUCTOR_PASSCODE_STORAGE_KEY = 'jeb2027_instructor_hash_v1';
const PASSCODE_SALT = 'jeb2027-admin-gate-v1:';
// Salted SHA-256 hash of the initial administrator access code (no plaintext stored)
const DEFAULT_PASSCODE_HASH =
  '4478674ec1e61f67da7549223513a2f74d0c135c271b0d8899ac938db3da3b20';
// Salted SHA-256 hash of the initial instructor panel access code (no plaintext stored)
const INSTRUCTOR_PASSCODE_HASH =
  '81a2dd9d32df504365f39b54a5de8561f69f073a60119541c2c031b707b39e63';

const BUILD_ASSET_SUFFIX =
  typeof __APP_BUILD_ID__ === 'string' &&
  __APP_BUILD_ID__ &&
  __APP_BUILD_ID__ !== 'dev'
    ? `?v=${encodeURIComponent(__APP_BUILD_ID__)}`
    : '';

export const OFFICIAL_HD_LOGO_PATH = `${import.meta.env.BASE_URL}assets/logo-missoes-hd.png${BUILD_ASSET_SUFFIX}`;

const LEGACY_LOGO_PATHS = new Set([
  '/assets/logo-missoes.png',
  '/assets/logo-missoes-transparent.png',
  '/assets/logo-missoes-hd.png',
  './assets/logo-missoes.png',
  './assets/logo-missoes-transparent.png',
  './assets/logo-missoes-hd.png',
]);

/**
 * Resolves local logo/image URLs safely against Vite's BASE_URL and current build version
 * so logos update immediately in preview, custom root domain (jornada2027.online), and subpaths.
 */
export function resolveAssetUrl(raw: string | undefined): string {
  const trimmed = raw?.trim() || '';
  const pathWithoutQuery = trimmed.split('?')[0];
  if (!trimmed || LEGACY_LOGO_PATHS.has(pathWithoutQuery)) {
    return OFFICIAL_HD_LOGO_PATH;
  }
  if (
    trimmed.startsWith('data:') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('blob:')
  ) {
    return trimmed;
  }
  if (trimmed.startsWith('/')) {
    return `${import.meta.env.BASE_URL}${trimmed.slice(1)}`;
  }
  return trimmed;
}

/**
 * Validates that a custom Manual PDF URL is either a base64 PDF data URL
 * or an http/https link, blocking unsafe protocols.
 */
export function isSafeManualPdfUrl(raw: string | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith('data:application/pdf;base64,') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    /^firestore-pdf:\/\/[a-zA-Z0-9_-]{4,64}:[1-6]$/.test(trimmed) ||
    ((trimmed.startsWith('./') || trimmed.startsWith('/')) &&
      trimmed.split('?')[0].toLowerCase().endsWith('.pdf'))
  ) {
    return trimmed;
  }
  return null;
}

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  version: 1,
  hero: {
    eyebrow: 'Departamento de Missões · Formação Bíblica e Teológica',
    title: '1ª Jornada de Estudo Bíblico 2027',
    subtitle:
      'Uma plataforma acolhedora, segura e organizada para reunir inscrições, catálogo de cursos, apostilas em PDF, mural de avisos, canal de dúvidas e avaliações bíblicas em um só lugar — com a Palavra de Deus no centro.',
    instructorLabel: 'Idealização e ministração:',
    instructorName: 'Pr. Alan Brito',
    primaryCta: 'Inscrever-se na Jornada',
    secondaryCta: 'Conhecer os cursos',
    quote:
      '“Quão formosos são os pés dos que anunciam a paz, dos que anunciam coisas boas!”',
    quoteRef: 'Romanos 10.15 · Secretaria de Missões',
    logoUrl: OFFICIAL_HD_LOGO_PATH,
    logoAlt: 'Logotipo oficial da Secretaria de Missões — Romanos 10.15',
  },
  specs: [
    { id: 'previsao', label: 'Previsão', value: 'janeiro/2027' },
    { id: 'duracao', label: 'Duração', value: '6 meses' },
    { id: 'modalidade', label: 'Modalidade', value: 'On-line' },
    { id: 'material', label: 'Material', value: 'Apostilas em PDF' },
    { id: 'publico', label: 'Público', value: 'Alunos e membros' },
  ],
  vision: {
    eyebrow: 'Visão do Projeto',
    title: 'Formação bíblica acessível, clara e orientada ao serviço cristão',
    description:
      'Idealizada para atender membros da igreja, alunos e todos os interessados no estudo responsável das Escrituras, a plataforma funciona com naturalidade no computador e no celular — mesmo para quem tem pouca familiaridade com ambientes digitais.',
    pillars: [
      {
        id: 'catalogo',
        title: 'Catálogo organizado',
        text: 'Escolha simples de cursos bíblicos e teológicos, por nível.',
      },
      {
        id: 'biblioteca',
        title: 'Biblioteca em PDF',
        text: 'Apostilas prontas para leitura na tela e download gratuito.',
      },
      {
        id: 'duvidas',
        title: 'Canal de dúvidas',
        text: 'Contato direto com o instrutor e a coordenação do curso.',
      },
      {
        id: 'avaliacoes',
        title: 'Avaliações bíblicas',
        text: 'Questionários por módulo com histórico e comentários das respostas.',
      },
    ],
    instructorEyebrow: 'Idealização e Ministração',
    instructorName: 'Pr. Alan Brito',
    instructorDept: 'Departamento de Missões',
    instructorBio:
      'O conteúdo foi estruturado ao longo de 6 meses para unir fidelidade às Escrituras, clareza didática e edificação prática. Cada módulo convida o aluno a aprender, refletir e aplicar a Palavra na vida diária e na missão da Igreja.',
    highlights: [
      'Acesso gratuito a todas as apostilas em PDF',
      'Acompanhamento direto pelo mural e pelo canal de dúvidas',
      'Proteção de dados conforme a LGPD',
    ],
  },
  journey: {
    eyebrow: 'Como Funciona',
    title: 'A Jornada do Aluno, passo a passo',
    subtitle:
      'Do primeiro acesso às avaliações, cada etapa foi pensada para ser simples, intuitiva e segura.',
    steps: [
      {
        id: 'step-1',
        num: '01',
        title: 'Conheça o projeto',
        desc: 'Consulte a apresentação, o calendário semestral e os cursos bíblicos e teológicos disponíveis.',
      },
      {
        id: 'step-2',
        num: '02',
        title: 'Inscreva-se com segurança',
        desc: 'Entre com sua conta Google, confirme seus dados básicos e aceite o termo de privacidade (LGPD).',
      },
      {
        id: 'step-3',
        num: '03',
        title: 'Acesse a Área do Aluno',
        desc: 'Acompanhe os cursos em que você se inscreveu, seu progresso e os comunicados em um ambiente simples e acolhedor.',
      },
      {
        id: 'step-4',
        num: '04',
        title: 'Baixe as apostilas em PDF',
        desc: 'Leia e faça o download dos materiais organizados por curso e módulo, no celular ou no computador.',
      },
      {
        id: 'step-5',
        num: '05',
        title: 'Envie suas dúvidas',
        desc: 'Converse diretamente com o Pr. Alan Brito e a equipe, acompanhando o andamento de cada resposta.',
      },
      {
        id: 'step-6',
        num: '06',
        title: 'Realize as avaliações',
        desc: 'Responda aos questionários de cada módulo, com correção automática, comentários bíblicos e histórico.',
      },
    ],
    showManualCard: true,
    manualEyebrow: 'Guia do Participante · Edição 2027',
    manualTitle: 'Manual de Instrução de Uso do Portal',
    manualDescription:
      'Consulte o passo a passo completo para usar cada seção do portal — Projeto, Cursos, Calendário, Mural e Inscrição — além de todos os recursos da Área do Aluno em leitura prática ou em PDF ilustrado.',
    manualPdfUrl: '',
    manualPdfFileName: '',
    manualPdfSizeLabel: '',
    manualPdfUpdatedAtIso: '',
  },
  coursesSection: {
    eyebrow: 'Catálogo 2027',
    title: 'Cursos bíblicos e teológicos',
    subtitle:
      'Escolha a trilha que melhor corresponde ao seu momento de aprendizagem. Todos os cursos incluem apostilas em PDF e avaliações bíblicas.',
  },
  calendarSection: {
    eyebrow: 'Calendário Previsto',
    title: 'Seis meses de caminhada bíblica',
    subtitle:
      'De janeiro a junho de 2027, cada mês concentra um módulo com leitura orientada em PDF, canal de dúvidas e avaliação bíblica.',
    slots: [
      {
        id: 'cal-1',
        num: '01',
        month: 'jan. 2027',
        title: 'Abertura e Módulo 1',
        desc: 'Boas-vindas da coordenação, liberação da primeira apostila em PDF e encontro inaugural on-line.',
        deliverable: 'Apostila do Módulo 1',
      },
      {
        id: 'cal-2',
        num: '02',
        month: 'fev. 2027',
        title: 'Módulo 2 e Primeira Avaliação',
        desc: 'Continuidade da leitura guiada, envio de dúvidas e liberação dos questionários iniciais.',
        deliverable: 'Apostila + Autoavaliação',
      },
      {
        id: 'cal-3',
        num: '03',
        month: 'mar. 2027',
        title: 'Módulo 3 — Aprofundamento',
        desc: 'Estudo intermediário com materiais complementares e revisão das principais dúvidas dos alunos.',
        deliverable: 'Apostila do Módulo 3',
      },
      {
        id: 'cal-4',
        num: '04',
        month: 'abr. 2027',
        title: 'Módulo 4 — Aplicação Prática',
        desc: 'Conexões entre o estudo bíblico, o discipulado diário e o serviço cristão na igreja local.',
        deliverable: 'Apostila + Autoavaliação',
      },
      {
        id: 'cal-5',
        num: '05',
        month: 'mai. 2027',
        title: 'Módulo 5 — Síntese Teológica',
        desc: 'Consolidação dos temas estudados, com foco na missão da Igreja e na leitura devocional madura.',
        deliverable: 'Apostila do Módulo 5',
      },
      {
        id: 'cal-6',
        num: '06',
        month: 'jun. 2027',
        title: 'Módulo 6 e Encerramento',
        desc: 'Questionários finais, balanço da aprendizagem e orientações para os próximos ciclos de estudo.',
        deliverable: 'Avaliação Final',
      },
    ],
  },
  muralSection: {
    eyebrow: 'Mural Virtual',
    title: 'Avisos e comunicados da coordenação',
    subtitle: 'Atualizações oficiais sobre prazos, materiais e avaliações.',
  },
  resourcesSection: {
    eyebrow: 'Recursos de Estudo',
    title: 'Biblioteca PDF e avaliações bíblicas',
    subtitle:
      'Explore as apostilas organizadas por módulo e os questionários com correção comentada disponíveis na Área do Aluno.',
  },
  registrationSection: {
    eyebrow: 'Inscrição On-line',
    title: 'Garanta sua participação na Jornada 2027',
    subtitle:
      'O processo leva menos de dois minutos. Ao confirmar, seu acesso à Área do Aluno é liberado imediatamente, com as apostilas em PDF, o mural de avisos, o canal de dúvidas e as avaliações.',
  },
  doubtsSection: {
    eyebrow: 'Canal de Dúvidas',
    title: 'Perguntas recentes e orientações do instrutor',
    subtitle:
      'Acompanhe como dúvidas bíblicas, teológicas e práticas são respondidas pelo Pr. Alan Brito e pela equipe do Departamento de Missões.',
  },
  faqSection: {
    eyebrow: 'Tire suas dúvidas',
    title: 'Perguntas frequentes',
    items: [
      {
        id: 'faq-1',
        q: 'A participação na 1ª Jornada de Estudo Bíblico 2027 é gratuita?',
        a: 'Sim. Tanto a participação nos cursos quanto as apostilas em PDF e as avaliações bíblicas oferecidas nesta primeira edição pelo Departamento de Missões são totalmente gratuitos para alunos e membros.',
      },
      {
        id: 'faq-2',
        q: 'Posso acompanhar os estudos apenas pelo celular?',
        a: 'Sim. Todo o portal foi desenvolvido para funcionar com facilidade em celulares, tablets e computadores, sem necessidade de instalar aplicativos.',
      },
      {
        id: 'faq-3',
        q: 'Por que preciso entrar com minha conta Google para me inscrever?',
        a: 'A autenticação segura com o Google protege seus dados pessoais, evita cadastros duplicados e vincula automaticamente seus cursos, apostilas em PDF, dúvidas e avaliações à sua Área do Aluno.',
      },
      {
        id: 'faq-4',
        q: 'Como funcionam as apostilas em PDF e as avaliações bíblicas?',
        a: 'Cada módulo oferece materiais organizados na aba Biblioteca PDF, dentro da Área do Aluno, para leitura na tela ou download. Ao final de cada estudo, você pode responder aos questionários de avaliação com correção imediata, comentários explicativos e histórico de tentativas.',
      },
      {
        id: 'faq-5',
        q: 'Como faço para tirar dúvidas com o instrutor ou a equipe?',
        a: 'Basta acessar a Área do Aluno e abrir a aba Dúvidas. Envie sua pergunta bíblica, teológica ou administrativa e acompanhe por lá o andamento e a resposta do Pr. Alan Brito e da coordenação.',
      },
      {
        id: 'faq-6',
        q: 'Meus dados pessoais estão protegidos?',
        a: 'Sim. O portal segue rigorosamente a Lei Geral de Proteção de Dados (LGPD — Lei nº 13.709/2018). Seus dados de contato e suas mensagens ficam visíveis apenas para você e para a equipe autorizada.',
      },
    ],
  },
  footer: {
    showLogo: true,
    logoUrl: OFFICIAL_HD_LOGO_PATH,
    logoAlt: 'Logotipo oficial da Secretaria de Missões',
    title: '1ª Jornada de Estudo Bíblico 2027',
    description:
      'Plataforma on-line de formação bíblica e teológica promovida pelo Departamento de Missões. Idealização e ministração: Pr. Alan Brito.',
    quote:
      '“Quão formosos são os pés dos que anunciam a paz, dos que anunciam coisas boas!” — Romanos 10.15',
    contactInfo: '',
    navTitle: 'Navegação',
    navLinks: [
      { id: 'fnav-1', label: 'Apresentação', action: 'section:projeto' },
      { id: 'fnav-2', label: 'Catálogo de Cursos', action: 'section:cursos' },
      { id: 'fnav-3', label: 'Calendário Semestral', action: 'section:calendario' },
      { id: 'fnav-4', label: 'Mural Virtual', action: 'section:mural' },
    ],
    accessTitle: 'Acesso e Privacidade',
    accessLinks: [
      { id: 'facc-1', label: 'Formulário de Inscrição', action: 'section:inscricao' },
      { id: 'facc-2', label: 'Área do Aluno', action: 'view:student' },
      { id: 'facc-3', label: 'Privacidade e LGPD', action: 'modal:lgpd' },
    ],
    copyright:
      '© 2027 Departamento de Missões · 1ª Jornada de Estudo Bíblico',
    bottomInfo:
      'Modalidade on-line · Previsão: janeiro de 2027 · Duração: 6 meses',
  },
  textStyles: {},
};

/**
 * Returns only text alignment and bold Tailwind utility classes so existing
 * layout, dimensions, spacing, and visual positions remain completely intact.
 */
export function getTextStyleClass(
  styles: Record<string, TextStyleSetting> | undefined,
  key: string
): string {
  const entry = styles?.[key];
  if (!entry) return '';
  const classes: string[] = [];
  if (entry.align === 'left') classes.push('text-left');
  else if (entry.align === 'center') classes.push('text-center');
  else if (entry.align === 'right') classes.push('text-right');
  else if (entry.align === 'justify') classes.push('text-justify');

  if (entry.bold === true) classes.push('font-bold');
  else if (entry.bold === false) classes.push('font-normal');

  return classes.join(' ');
}

export function normalizeHeroTitleOrdinal(text: string): string {
  return text.replace(/\b(\d+)[aA](?=\s|$)/g, '$1ª');
}

export function mergeSiteConfig(partial: Partial<SiteConfig> | null | undefined): SiteConfig {
  if (!partial || typeof partial !== 'object') return DEFAULT_SITE_CONFIG;
  const mergedHero = { ...DEFAULT_SITE_CONFIG.hero, ...(partial.hero || {}) };
  mergedHero.title = normalizeHeroTitleOrdinal(
    mergedHero.title || DEFAULT_SITE_CONFIG.hero.title
  );
  mergedHero.logoUrl = resolveAssetUrl(mergedHero.logoUrl);

  return {
    version: Number(partial.version) || 1,
    hero: mergedHero,
    specs:
      Array.isArray(partial.specs) && partial.specs.length > 0
        ? partial.specs
        : DEFAULT_SITE_CONFIG.specs,
    vision: {
      ...DEFAULT_SITE_CONFIG.vision,
      ...(partial.vision || {}),
      pillars:
        Array.isArray(partial.vision?.pillars) && partial.vision.pillars.length > 0
          ? partial.vision.pillars
          : DEFAULT_SITE_CONFIG.vision.pillars,
      highlights:
        Array.isArray(partial.vision?.highlights) && partial.vision.highlights.length > 0
          ? partial.vision.highlights
          : DEFAULT_SITE_CONFIG.vision.highlights,
    },
    journey: {
      ...DEFAULT_SITE_CONFIG.journey,
      ...(partial.journey || {}),
      steps:
        Array.isArray(partial.journey?.steps) && partial.journey.steps.length > 0
          ? partial.journey.steps
          : DEFAULT_SITE_CONFIG.journey.steps,
    },
    coursesSection: {
      ...DEFAULT_SITE_CONFIG.coursesSection,
      ...(partial.coursesSection || {}),
    },
    calendarSection: {
      ...DEFAULT_SITE_CONFIG.calendarSection,
      ...(partial.calendarSection || {}),
      slots:
        Array.isArray(partial.calendarSection?.slots) &&
        partial.calendarSection.slots.length > 0
          ? partial.calendarSection.slots
          : DEFAULT_SITE_CONFIG.calendarSection.slots,
    },
    muralSection: {
      ...DEFAULT_SITE_CONFIG.muralSection,
      ...(partial.muralSection || {}),
    },
    resourcesSection: {
      ...DEFAULT_SITE_CONFIG.resourcesSection,
      ...(partial.resourcesSection || {}),
    },
    registrationSection: {
      ...DEFAULT_SITE_CONFIG.registrationSection,
      ...(partial.registrationSection || {}),
    },
    doubtsSection: {
      ...DEFAULT_SITE_CONFIG.doubtsSection,
      ...(partial.doubtsSection || {}),
    },
    faqSection: {
      ...DEFAULT_SITE_CONFIG.faqSection,
      ...(partial.faqSection || {}),
      items:
        Array.isArray(partial.faqSection?.items) &&
        partial.faqSection.items.length > 0
          ? partial.faqSection.items
          : DEFAULT_SITE_CONFIG.faqSection.items,
    },
    footer: {
      ...DEFAULT_SITE_CONFIG.footer,
      ...(partial.footer || {}),
      logoUrl: resolveAssetUrl(partial.footer?.logoUrl),
      navLinks:
        Array.isArray(partial.footer?.navLinks) &&
        partial.footer.navLinks.length > 0
          ? partial.footer.navLinks
          : DEFAULT_SITE_CONFIG.footer.navLinks,
      accessLinks:
        Array.isArray(partial.footer?.accessLinks) &&
        partial.footer.accessLinks.length > 0
          ? partial.footer.accessLinks
          : DEFAULT_SITE_CONFIG.footer.accessLinks,
    },
    textStyles:
      partial.textStyles && typeof partial.textStyles === 'object'
        ? partial.textStyles
        : {},
    updatedAtIso:
      typeof partial.updatedAtIso === 'string' ? partial.updatedAtIso : '',
  };
}

export function loadLocalSiteConfig(): SiteConfig {
  try {
    // Discard stale v1 local cache so corrupted/divergent text never reappears
    for (const oldKey of LEGACY_SITE_CONFIG_KEYS) {
      if (localStorage.getItem(oldKey) !== null) {
        localStorage.removeItem(oldKey);
      }
    }
    const raw = localStorage.getItem(SITE_CONFIG_STORAGE_KEY);
    if (!raw) return DEFAULT_SITE_CONFIG;
    return mergeSiteConfig(JSON.parse(raw) as Partial<SiteConfig>);
  } catch {
    return DEFAULT_SITE_CONFIG;
  }
}

export function persistLocalSiteConfigExact(config: SiteConfig): void {
  try {
    localStorage.setItem(SITE_CONFIG_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors
  }
}

export function saveLocalSiteConfig(config: SiteConfig): SiteConfig {
  const stamped: SiteConfig = {
    ...config,
    hero: {
      ...config.hero,
      title: normalizeHeroTitleOrdinal(config.hero.title),
    },
    updatedAtIso: new Date().toISOString(),
  };
  persistLocalSiteConfigExact(stamped);
  return stamped;
}

export async function loadSiteConfigFromFirestore(): Promise<SiteConfig | null> {
  try {
    const snap = await getDoc(doc(db, 'siteConfig', 'main'));
    if (!snap.exists()) return null;
    const data = snap.data() as { payloadJson?: string };
    if (!data.payloadJson) return null;
    const parsed = JSON.parse(data.payloadJson) as Partial<SiteConfig>;
    return mergeSiteConfig(parsed);
  } catch {
    return null;
  }
}

export async function saveSiteConfigToFirestore(
  config: SiteConfig,
  uid: string,
  displayName: string
): Promise<void> {
  const stamped: SiteConfig = {
    ...config,
    hero: {
      ...config.hero,
      title: normalizeHeroTitleOrdinal(config.hero.title),
    },
    updatedAtIso: new Date().toISOString(),
  };
  const payloadJson = JSON.stringify(stamped);
  if (payloadJson.length > 450000) {
    throw new Error('O conteúdo da página excede o limite de armazenamento.');
  }
  await setDoc(doc(db, 'siteConfig', 'main'), {
    version: stamped.version,
    payloadJson,
    updatedBy: uid,
    updatedByName: clampStr(displayName || 'Administrador', 120),
    updatedAt: serverTimestamp(),
  });
}

// ─── Passcode Verifier (Salted SHA-256 + Firestore Cross-Browser Sync) ─────

const ACCESS_CONTROL_DOC_ID = 'accessControl';
const HEX_64_RE = /^[a-f0-9]{64}$/;

export interface CloudAccessPasscodes {
  adminHash?: string | null;
  instructorHash?: string | null;
  updatedAtIso?: string;
}

export interface PasscodeWriterAuth {
  uid: string;
  displayName?: string | null;
}

export interface PasscodeMutationResult {
  syncedToCloud: boolean;
  cloudError?: string;
}

async function sha256Hex(value: string): Promise<string> {
  const encoded = new TextEncoder().encode(PASSCODE_SALT + value);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function readLocalHash(storageKey: string): string | null {
  try {
    const custom = localStorage.getItem(storageKey);
    if (custom && HEX_64_RE.test(custom)) {
      return custom;
    }
  } catch {
    // Ignore storage access errors
  }
  return null;
}

function writeLocalHash(storageKey: string, hash: string | null): void {
  try {
    if (hash && HEX_64_RE.test(hash)) {
      localStorage.setItem(storageKey, hash);
    } else {
      localStorage.removeItem(storageKey);
    }
  } catch {
    // Ignore storage access errors
  }
}

function getActivePasscodeHash(): string {
  return readLocalHash(PASSCODE_STORAGE_KEY) || DEFAULT_PASSCODE_HASH;
}

export function hasCustomAdminPasscode(): boolean {
  return Boolean(readLocalHash(PASSCODE_STORAGE_KEY));
}

function getActiveInstructorPasscodeHash(): string {
  return readLocalHash(INSTRUCTOR_PASSCODE_STORAGE_KEY) || INSTRUCTOR_PASSCODE_HASH;
}

export function hasCustomInstructorPasscode(): boolean {
  return Boolean(readLocalHash(INSTRUCTOR_PASSCODE_STORAGE_KEY));
}

export function getLocalCustomPasscodes(): CloudAccessPasscodes {
  return {
    adminHash: readLocalHash(PASSCODE_STORAGE_KEY),
    instructorHash: readLocalHash(INSTRUCTOR_PASSCODE_STORAGE_KEY),
  };
}

/**
 * Loads the cloud-synced passcode hashes from Firestore (`siteConfig/accessControl`).
 * Returns:
 * - `CloudAccessPasscodes` if the document exists in Firestore
 * - `null` if the document does not exist yet
 * - `undefined` if Firestore could not be reached (offline/error)
 */
export async function loadAccessPasscodeConfigFromFirestore(): Promise<
  CloudAccessPasscodes | null | undefined
> {
  try {
    const snap = await getDoc(doc(db, 'siteConfig', ACCESS_CONTROL_DOC_ID));
    if (!snap.exists()) return null;
    const data = snap.data() as { payloadJson?: string };
    if (!data.payloadJson) return null;
    const parsed = JSON.parse(data.payloadJson) as Partial<CloudAccessPasscodes>;
    const hasAdminField = Object.prototype.hasOwnProperty.call(
      parsed,
      'adminHash'
    );
    const hasInstructorField = Object.prototype.hasOwnProperty.call(
      parsed,
      'instructorHash'
    );
    const result: CloudAccessPasscodes = {
      updatedAtIso:
        typeof parsed.updatedAtIso === 'string'
          ? parsed.updatedAtIso
          : undefined,
    };

    if (hasAdminField) {
      const adminHash =
        typeof parsed.adminHash === 'string' && HEX_64_RE.test(parsed.adminHash)
          ? parsed.adminHash
          : null;
      writeLocalHash(PASSCODE_STORAGE_KEY, adminHash);
      result.adminHash = adminHash;
    }

    if (hasInstructorField) {
      const instructorHash =
        typeof parsed.instructorHash === 'string' &&
        HEX_64_RE.test(parsed.instructorHash)
          ? parsed.instructorHash
          : null;
      writeLocalHash(INSTRUCTOR_PASSCODE_STORAGE_KEY, instructorHash);
      result.instructorHash = instructorHash;
    }

    return result;
  } catch {
    return undefined;
  }
}

async function saveAccessPasscodeConfigToFirestore(
  patch: Partial<Pick<CloudAccessPasscodes, 'adminHash' | 'instructorHash'>>,
  auth: PasscodeWriterAuth
): Promise<CloudAccessPasscodes> {
  const existingCloud = await loadAccessPasscodeConfigFromFirestore();
  if (existingCloud === undefined) {
    throw new Error(
      'Não foi possível conectar à nuvem agora. Verifique sua conexão e tente novamente.'
    );
  }
  const next: Record<string, string | null> = {
    updatedAtIso: new Date().toISOString(),
  };

  if (patch.adminHash !== undefined) {
    next.adminHash = patch.adminHash;
  } else if (existingCloud && existingCloud.adminHash !== undefined) {
    next.adminHash = existingCloud.adminHash;
  }

  if (patch.instructorHash !== undefined) {
    next.instructorHash = patch.instructorHash;
  } else if (existingCloud && existingCloud.instructorHash !== undefined) {
    next.instructorHash = existingCloud.instructorHash;
  }

  await setDoc(doc(db, 'siteConfig', ACCESS_CONTROL_DOC_ID), {
    version: 1,
    payloadJson: JSON.stringify(next),
    updatedBy: auth.uid,
    updatedByName: clampStr(auth.displayName || 'Administrador', 120),
    updatedAt: serverTimestamp(),
  });

  return {
    adminHash: next.adminHash ?? null,
    instructorHash: next.instructorHash ?? null,
    updatedAtIso: next.updatedAtIso || undefined,
  };
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export type RestrictedPanelRole = 'admin' | 'instructor';

export async function verifyAccessPasscode(
  input: string
): Promise<RestrictedPanelRole | null> {
  const normalized = (input || '').trim();
  if (!normalized || normalized.length > 128) return null;

  // Always check Firestore first so password changes made by the admin
  // immediately apply across all browsers and devices (even before login).
  const cloud = await loadAccessPasscodeConfigFromFirestore();
  const activeAdminHash =
    cloud !== undefined
      ? cloud?.adminHash || DEFAULT_PASSCODE_HASH
      : getActivePasscodeHash();
  const activeInstructorHash =
    cloud !== undefined
      ? cloud?.instructorHash || INSTRUCTOR_PASSCODE_HASH
      : getActiveInstructorPasscodeHash();

  const computed = await sha256Hex(normalized);
  if (constantTimeEqual(computed, activeAdminHash)) {
    return 'admin';
  }
  if (constantTimeEqual(computed, activeInstructorHash)) {
    return 'instructor';
  }
  return null;
}

export async function verifyAdminPasscode(input: string): Promise<boolean> {
  return (await verifyAccessPasscode(input)) === 'admin';
}

export async function setCustomAdminPasscode(
  nextPassword: string,
  auth?: PasscodeWriterAuth | null
): Promise<PasscodeMutationResult> {
  const trimmed = nextPassword.trim();
  if (trimmed.length < 6) {
    throw new Error('A nova senha precisa ter pelo menos 6 caracteres.');
  }
  const cloud = await loadAccessPasscodeConfigFromFirestore();
  const currentInstructorHash =
    cloud !== undefined
      ? cloud?.instructorHash || INSTRUCTOR_PASSCODE_HASH
      : getActiveInstructorPasscodeHash();

  const hash = await sha256Hex(trimmed);
  if (constantTimeEqual(hash, currentInstructorHash)) {
    throw new Error(
      'A senha do Administrador não pode ser igual à senha atual do Instrutor.'
    );
  }

  writeLocalHash(PASSCODE_STORAGE_KEY, hash);
  if (!auth?.uid) {
    return { syncedToCloud: false };
  }
  try {
    await saveAccessPasscodeConfigToFirestore({ adminHash: hash }, auth);
    return { syncedToCloud: true };
  } catch (err) {
    return {
      syncedToCloud: false,
      cloudError:
        err instanceof Error ? err.message : 'Erro ao sincronizar na nuvem.',
    };
  }
}

export async function resetCustomAdminPasscode(
  auth?: PasscodeWriterAuth | null
): Promise<PasscodeMutationResult> {
  writeLocalHash(PASSCODE_STORAGE_KEY, null);
  if (!auth?.uid) {
    return { syncedToCloud: false };
  }
  try {
    await saveAccessPasscodeConfigToFirestore({ adminHash: null }, auth);
    return { syncedToCloud: true };
  } catch (err) {
    return {
      syncedToCloud: false,
      cloudError:
        err instanceof Error ? err.message : 'Erro ao sincronizar na nuvem.',
    };
  }
}

export async function setCustomInstructorPasscode(
  nextPassword: string,
  auth?: PasscodeWriterAuth | null
): Promise<PasscodeMutationResult> {
  const trimmed = nextPassword.trim();
  if (trimmed.length < 6) {
    throw new Error('A nova senha precisa ter pelo menos 6 caracteres.');
  }
  const cloud = await loadAccessPasscodeConfigFromFirestore();
  const currentAdminHash =
    cloud !== undefined
      ? cloud?.adminHash || DEFAULT_PASSCODE_HASH
      : getActivePasscodeHash();

  const hash = await sha256Hex(trimmed);
  if (constantTimeEqual(hash, currentAdminHash)) {
    throw new Error(
      'A senha do Instrutor não pode ser igual à senha atual do Administrador.'
    );
  }

  writeLocalHash(INSTRUCTOR_PASSCODE_STORAGE_KEY, hash);
  if (!auth?.uid) {
    return { syncedToCloud: false };
  }
  try {
    await saveAccessPasscodeConfigToFirestore({ instructorHash: hash }, auth);
    return { syncedToCloud: true };
  } catch (err) {
    return {
      syncedToCloud: false,
      cloudError:
        err instanceof Error ? err.message : 'Erro ao sincronizar na nuvem.',
    };
  }
}

export async function resetCustomInstructorPasscode(
  auth?: PasscodeWriterAuth | null
): Promise<PasscodeMutationResult> {
  writeLocalHash(INSTRUCTOR_PASSCODE_STORAGE_KEY, null);
  if (!auth?.uid) {
    return { syncedToCloud: false };
  }
  try {
    await saveAccessPasscodeConfigToFirestore({ instructorHash: null }, auth);
    return { syncedToCloud: true };
  } catch (err) {
    return {
      syncedToCloud: false,
      cloudError:
        err instanceof Error ? err.message : 'Erro ao sincronizar na nuvem.',
    };
  }
}

export async function publishLocalPasscodeToCloud(
  target: RestrictedPanelRole,
  auth: PasscodeWriterAuth
): Promise<void> {
  const localHash =
    target === 'admin'
      ? readLocalHash(PASSCODE_STORAGE_KEY)
      : readLocalHash(INSTRUCTOR_PASSCODE_STORAGE_KEY);
  if (!localHash) {
    throw new Error('Não há senha personalizada local para publicar.');
  }
  const cloud = await loadAccessPasscodeConfigFromFirestore();
  const otherHash =
    target === 'admin'
      ? cloud?.instructorHash || INSTRUCTOR_PASSCODE_HASH
      : cloud?.adminHash || DEFAULT_PASSCODE_HASH;
  if (constantTimeEqual(localHash, otherHash)) {
    throw new Error(
      target === 'admin'
        ? 'A senha local do Administrador é igual à senha do Instrutor na nuvem.'
        : 'A senha local do Instrutor é igual à senha do Administrador na nuvem.'
    );
  }
  await saveAccessPasscodeConfigToFirestore(
    target === 'admin'
      ? { adminHash: localHash }
      : { instructorHash: localHash },
    auth
  );
}

// ─── Backup Helpers (Real-Time Local + Cloud Sync) ──────────────────────────

export function buildBackupPayload(params: {
  siteConfig: SiteConfig;
  courses: Course[];
  announcements: Announcement[];
  materials: StudyMaterial[];
  quizzes: Quiz[];
  registrationsCount: number;
  doubtsCount: number;
}): { payload: BackupPayload; summary: BackupSummary } {
  const stripTimestamps = <T extends Record<string, unknown>>(items: T[]): T[] =>
    items.map((item) => {
      const clone: Record<string, unknown> = { ...item };
      delete clone.createdAt;
      delete clone.updatedAt;
      return clone as T;
    });

  const payload: BackupPayload = {
    schemaVersion: 1,
    exportedAtIso: new Date().toISOString(),
    siteConfig: params.siteConfig,
    courses: stripTimestamps(params.courses as unknown as Record<string, unknown>[]) as unknown as Course[],
    announcements: stripTimestamps(
      params.announcements as unknown as Record<string, unknown>[]
    ) as unknown as Announcement[],
    materials: stripTimestamps(
      params.materials as unknown as Record<string, unknown>[]
    ) as unknown as StudyMaterial[],
    quizzes: stripTimestamps(
      params.quizzes as unknown as Record<string, unknown>[]
    ) as unknown as Quiz[],
    registrationsCount: params.registrationsCount,
    doubtsCount: params.doubtsCount,
  };

  const summary: BackupSummary = {
    coursesCount: params.courses.length,
    calendarSlotsCount: params.siteConfig.calendarSection.slots.length,
    faqCount: params.siteConfig.faqSection.items.length,
    announcementsCount: params.announcements.length,
    materialsCount: params.materials.length,
    quizzesCount: params.quizzes.length,
    registrationsCount: params.registrationsCount,
    doubtsCount: params.doubtsCount,
  };

  return { payload, summary };
}

export function loadLocalBackups(): BackupSnapshotRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_BACKUPS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as BackupSnapshotRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalBackupSnapshot(
  snapshot: BackupSnapshotRecord
): BackupSnapshotRecord[] {
  const existing = loadLocalBackups();
  let updated: BackupSnapshotRecord[];
  if (snapshot.kind === 'auto') {
    const withoutAuto = existing.filter((b) => b.kind !== 'auto');
    updated = [snapshot, ...withoutAuto].slice(0, 15);
  } else {
    updated = [snapshot, ...existing].slice(0, 15);
  }
  try {
    localStorage.setItem(LOCAL_BACKUPS_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Keep only latest 5 if quota tight
    try {
      localStorage.setItem(
        LOCAL_BACKUPS_STORAGE_KEY,
        JSON.stringify(updated.slice(0, 5))
      );
    } catch {
      // Ignore
    }
  }
  return updated;
}

export function deleteLocalBackupSnapshot(id: string): BackupSnapshotRecord[] {
  const updated = loadLocalBackups().filter((b) => b.id !== id);
  try {
    localStorage.setItem(LOCAL_BACKUPS_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore
  }
  return updated;
}

export async function saveCloudBackupSnapshot(
  params: {
    id?: string;
    label: string;
    kind: 'auto' | 'manual';
    payload: BackupPayload;
    summary: BackupSummary;
  },
  uid: string,
  displayName: string
): Promise<BackupSnapshotRecord> {
  const docId = params.id || (params.kind === 'auto' ? 'latest-auto' : safeId('bkp'));
  const snapshotJson = JSON.stringify(params.payload);
  if (snapshotJson.length > 750000) {
    throw new Error('O backup excede o limite de armazenamento em nuvem.');
  }
  const nowIso = new Date().toISOString();
  await setDoc(doc(db, 'backups', docId), {
    label: clampStr(params.label, 140),
    kind: params.kind,
    snapshotJson,
    summary: params.summary,
    createdBy: uid,
    createdByName: clampStr(displayName || 'Administrador', 120),
    createdAtIso: nowIso,
    updatedAt: serverTimestamp(),
  });
  return {
    id: docId,
    label: params.label,
    kind: params.kind,
    createdAtIso: nowIso,
    createdByName: displayName || 'Administrador',
    source: 'cloud',
    summary: params.summary,
    payload: params.payload,
  };
}

export async function loadCloudBackups(): Promise<BackupSnapshotRecord[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'backups'), orderBy('updatedAt', 'desc'), limit(20))
    );
    return snap.docs
      .map((d) => {
        const data = d.data() as {
          label?: string;
          kind?: 'auto' | 'manual';
          snapshotJson?: string;
          summary?: BackupSummary;
          createdByName?: string;
          createdAtIso?: string;
        };
        if (!data.snapshotJson) return null;
        try {
          const payload = JSON.parse(data.snapshotJson) as BackupPayload;
          const record: BackupSnapshotRecord = {
            id: d.id,
            label: data.label || 'Backup',
            kind: data.kind === 'auto' ? 'auto' : 'manual',
            createdAtIso: data.createdAtIso || payload.exportedAtIso || new Date().toISOString(),
            createdByName: data.createdByName || 'Administrador',
            source: 'cloud',
            summary: data.summary || {
              coursesCount: payload.courses?.length || 0,
              calendarSlotsCount: payload.siteConfig?.calendarSection?.slots?.length || 0,
              faqCount: payload.siteConfig?.faqSection?.items?.length || 0,
              announcementsCount: payload.announcements?.length || 0,
              materialsCount: payload.materials?.length || 0,
              quizzesCount: payload.quizzes?.length || 0,
              registrationsCount: payload.registrationsCount || 0,
              doubtsCount: payload.doubtsCount || 0,
            },
            payload,
          };
          return record;
        } catch {
          return null;
        }
      })
      .filter((x): x is BackupSnapshotRecord => x !== null);
  } catch {
    return [];
  }
}

export async function deleteCloudBackupSnapshot(id: string): Promise<void> {
  await deleteDoc(doc(db, 'backups', id));
}

export function downloadBackupJsonFile(snapshot: BackupSnapshotRecord): void {
  const blob = new Blob([JSON.stringify(snapshot.payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const datePart = new Date().toISOString().slice(0, 10);
  link.download = `backup-jornada-biblica-2027-${datePart}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

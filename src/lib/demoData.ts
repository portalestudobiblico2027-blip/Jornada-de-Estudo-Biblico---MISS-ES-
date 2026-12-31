import {
  doc,
  getDoc,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { db } from './firebase';
import type {
  Announcement,
  Course,
  Doubt,
  Quiz,
  QuizAttempt,
  Registration,
  StudyMaterial,
} from '../types';

export const isDemoId = (id: string | undefined | null): boolean =>
  Boolean(id && id.startsWith('demo-'));

export const normalizeCourseId = (id: string | undefined | null): string =>
  String(id || '').trim().replace(/^demo-/, '');

/**
 * 6 Cursos bíblicos e teológicos simulados (2 Básicos, 2 Intermediários, 2 Avançados)
 * com metas, módulos completos e ocupação realista para avaliação prática da ONE PAGE.
 */
export const DEMO_COURSES: Course[] = [
  {
    id: 'demo-curso-panorama',
    title: 'Panorama Bíblico: de Gênesis a Apocalipse',
    subtitle: 'Uma visão integrada da história da redenção em toda a Escritura.',
    description:
      'Estudo estruturado para conduzir membros e alunos a compreender a unidade narrativa da Bíblia, os principais pactos, personagens, períodos históricos e o cumprimento messiânico em Jesus Cristo.',
    level: 'Básico',
    durationMonths: 6,
    capacity: 120,
    enrolledCount: 84,
    instructor: 'Pr. Alan Brito',
    objectives: [
      'Compreender a cronologia e a divisão canônica do Antigo e do Novo Testamento.',
      'Identificar o fio condutor da redenção de Gênesis a Apocalipse.',
      'Desenvolver hábitos sólidos de leitura bíblica contextualizada e diária.',
      'Relacionar as promessas bíblicas ao propósito missionário da Igreja.',
    ],
    modules: [
      'Módulo 1: Pentateuco e os fundamentos da fé',
      'Módulo 2: Livros Históricos e a caminhada de Israel',
      'Módulo 3: Poesia, sabedoria e profecia bíblica',
      'Módulo 4: Evangelhos e Atos dos Apóstolos',
      'Módulo 5: Epístolas e a vida da Igreja',
      'Módulo 6: Apocalipse e a consumação da esperança',
    ],
    status: 'Aberto',
    startDate: 'janeiro/2027',
    order: 1,
  },
  {
    id: 'demo-curso-evangelhos',
    title: 'Vida e Ensinos de Jesus nos Evangelhos',
    subtitle: 'Uma caminhada devocional e histórica pelos quatro Evangelhos.',
    description:
      'Apresenta o ministério terreno de Jesus Cristo em Mateus, Marcos, Lucas e João, destacando Suas parábolas, milagres, o Sermão do Monte e o chamado prático ao discipulado cristão.',
    level: 'Básico',
    durationMonths: 6,
    capacity: 100,
    enrolledCount: 71,
    instructor: 'Dc.ª Helena Moraes',
    objectives: [
      'Reconhecer a ênfase própria de cada um dos quatro Evangelhos.',
      'Compreender as principais parábolas e ensinamentos do Reino de Deus.',
      'Aplicar os princípios do discipulado de Cristo no cotidiano da família e da igreja.',
    ],
    modules: [
      'Módulo 1: O mundo do Novo Testamento e a vinda do Messias',
      'Módulo 2: O Sermão do Monte e o caráter do discípulo',
      'Módulo 3: As parábolas do Reino de Deus',
      'Módulo 4: Sinais, milagres e compaixão de Jesus',
      'Módulo 5: A semana da paixão, cruz e ressurreição',
      'Módulo 6: A Grande Comissão e o envio dos discípulos',
    ],
    status: 'Aberto',
    startDate: 'janeiro/2027',
    order: 2,
  },
  {
    id: 'demo-curso-hermeneutica',
    title: 'Princípios de Interpretação Bíblica (Hermenêutica)',
    subtitle: 'Ferramentas seguras para ler, interpretar e aplicar a Palavra.',
    description:
      'Curso voltado ao estudo responsável do texto sagrado, abordando contexto histórico, literário e teológico, figuras de linguagem e cuidados práticos para evitar interpretações isoladas.',
    level: 'Intermediário',
    durationMonths: 6,
    capacity: 80,
    enrolledCount: 58,
    instructor: 'Pr. Alan Brito',
    objectives: [
      'Aplicar regras fundamentais de observação, interpretação e aplicação.',
      'Reconhecer os principais gêneros literários presentes nas Escrituras.',
      'Preparar devocionais e estudos em grupo com fidelidade bíblica.',
    ],
    modules: [
      'Módulo 1: Por que precisamos interpretar a Bíblia',
      'Módulo 2: Contexto histórico, cultural e geográfico',
      'Módulo 3: Análise gramatical e gêneros literários',
      'Módulo 4: A Escritura interpretando a Escritura',
      'Módulo 5: Da exegese à aplicação pastoral',
      'Módulo 6: Prática guiada de estudo de passagem',
    ],
    status: 'Aberto',
    startDate: 'janeiro/2027',
    order: 3,
  },
  {
    id: 'demo-curso-atos-missoes',
    title: 'Atos dos Apóstolos e a Expansão Missionária',
    subtitle: 'A ação do Espírito Santo e o modelo bíblico de missões urbanas e transculturais.',
    description:
      'Estudo expositivo do livro de Atos, analisando o nascimento da Igreja em Jerusalém, a perseguição, o papel da oração, as viagens missionárias de Paulo e lições práticas para a evangelização hoje.',
    level: 'Intermediário',
    durationMonths: 6,
    capacity: 75,
    enrolledCount: 75,
    instructor: 'Pb. Marcos Vinícius Almeida',
    objectives: [
      'Acompanhar o avanço geográfico e cultural do Evangelho no século I.',
      'Entender a atuação do Espírito Santo na vocação missionária da Igreja.',
      'Extrair princípios aplicáveis aos projetos missionários locais.',
    ],
    modules: [
      'Módulo 1: Pentecostes e o nascimento da Igreja',
      'Módulo 2: Comunhão, ensino e serviço em Jerusalém',
      'Módulo 3: Da Judeia a Samaria — quebrando barreiras',
      'Módulo 4: A igreja de Antioquia e o envio missionário',
      'Módulo 5: As viagens de Paulo e a plantação de igrejas',
      'Módulo 6: Testemunho cristão até os confins da terra',
    ],
    status: 'Encerrado',
    startDate: 'janeiro/2027',
    order: 4,
  },
  {
    id: 'demo-curso-teologia-sistematica',
    title: 'Fundamentos da Teologia Sistemática e Missões',
    subtitle: 'Doutrinas essenciais da fé cristã aplicadas ao serviço missionário.',
    description:
      'Formação doutrinária sólida sobre as Escrituras, Deus, Cristo, o Espírito Santo, salvação, Igreja e missão cristã no mundo contemporâneo, em alinhamento com o propósito do Departamento de Missões.',
    level: 'Avançado',
    durationMonths: 6,
    capacity: 60,
    enrolledCount: 54,
    instructor: 'Pr. Alan Brito',
    objectives: [
      'Articular com clareza as doutrinas centrais da fé evangélica.',
      'Relacionar teologia bíblica com a vocação missionária da Igreja.',
      'Responder perguntas contemporâneas com mansidão e base bíblica.',
    ],
    modules: [
      'Módulo 1: Bibliologia e a autoridade das Escrituras',
      'Módulo 2: Teologia Própria e Cristologia',
      'Módulo 3: Pneumatologia e a obra do Espírito Santo',
      'Módulo 4: Soteriologia — a graça da salvação',
      'Módulo 5: Eclesiologia e Missiologia (Rm 10.15)',
      'Módulo 6: Escatologia e esperança cristã',
    ],
    status: 'Aberto',
    startDate: 'janeiro/2027',
    order: 5,
  },
  {
    id: 'demo-curso-lideranca-discipulado',
    title: 'Liderança Cristã, Discipulado e Aconselhamento',
    subtitle: 'Capacitação bíblica para obreiros, líderes de pequenos grupos e mentores.',
    description:
      'Turma voltada a irmãos que desejam servir com maturidade emocional e espiritual, aprendendo princípios bíblicos de liderança servidora, escuta acolhedora, ética ministerial e acompanhamento pessoal.',
    level: 'Avançado',
    durationMonths: 6,
    capacity: 50,
    enrolledCount: 50,
    instructor: 'Pr. Samuel Nogueira',
    objectives: [
      'Desenvolver um estilo de liderança baseado no exemplo servidor de Cristo.',
      'Praticar o discipulado pessoal com foco em caráter e perseverança.',
      'Reconhecer limites éticos e pastorais no aconselhamento bíblico.',
    ],
    modules: [
      'Módulo 1: Fundamentos bíblicos do caráter do líder',
      'Módulo 2: Liderança servidora e trabalho em equipe',
      'Módulo 3: O processo de discipulado pessoal',
      'Módulo 4: Escuta ativa e acolhimento bíblico',
      'Módulo 5: Resolução de conflitos à luz das Escrituras',
      'Módulo 6: Planejamento de pequenos grupos e prestação de contas',
    ],
    status: 'Lotado',
    startDate: 'janeiro/2027',
    order: 6,
  },
];

/**
 * 6 Avisos simulados para o Mural Virtual (1 destaque fixado + 5 secundários)
 * cobrindo todas as categorias oficiais.
 */
export const DEMO_ANNOUNCEMENTS: Announcement[] = [
  {
    id: 'demo-aviso-boas-vindas',
    title: 'Inscrições abertas para a 1ª Jornada de Estudo Bíblico 2027',
    body: 'É com grande alegria que o Departamento de Missões abre oficialmente as inscrições para a primeira edição semestral da nossa Jornada de Estudo Bíblico e Teológico, idealizada e ministrada pelo Pr. Alan Brito.\n\nNesta edição, oferecemos seis trilhas de formação — nos níveis Básico, Intermediário e Avançado — totalmente gratuitas e on-line. Escolha o curso que mais se alinha ao seu momento de caminhada cristã, conclua sua inscrição e acesse imediatamente a Área do Aluno para ler e baixar as apostilas em PDF.',
    category: 'Aviso Geral',
    authorName: 'Coordenação — Pr. Alan Brito',
    authorId: 'demo-admin',
    pinned: true,
    dateLabel: 'dezembro/2026',
    viewsCount: 184,
  },
  {
    id: 'demo-aviso-encontro-inaugural',
    title: 'Encontro inaugural on-line confirmado para 16 de janeiro de 2027',
    body: 'Nosso momento de abertura e oração será transmitido às 19h30 (horário de Brasília), apresentando o cronograma semestral, a navegação pela Área do Aluno e orientações de estudo para cada curso.',
    category: 'Calendário',
    authorName: 'Secretaria de Missões',
    authorId: 'demo-admin',
    pinned: false,
    dateLabel: 'janeiro/2027',
    viewsCount: 142,
  },
  {
    id: 'demo-aviso-apostilas-mod1',
    title: 'Apostilas do Módulo 1 e Módulo 2 liberadas na Biblioteca PDF',
    body: 'Já estão disponíveis para leitura na tela e download gratuito os primeiros guias de estudo de Panorama Bíblico, Evangelhos, Hermenêutica, Atos e Teologia Sistemática. Recomendamos imprimir ou salvar em seu celular para acompanhar durante os encontros.',
    category: 'Material Novo',
    authorName: 'Coordenação Pedagógica',
    authorId: 'demo-admin',
    pinned: false,
    dateLabel: 'janeiro/2027',
    viewsCount: 118,
  },
  {
    id: 'demo-aviso-avaliacao-mod1',
    title: 'Avaliações de autoaprendizagem do Módulo 1 abertas',
    body: 'Após concluir a leitura da primeira apostila, acesse a aba Avaliações na Área do Aluno. Cada questionário apresenta correção imediata, comentários bíblicos explicativos e histórico de tentativas para acompanhar sua evolução.',
    category: 'Avaliação',
    authorName: 'Pr. Alan Brito',
    authorId: 'demo-admin',
    pinned: false,
    dateLabel: 'fevereiro/2027',
    viewsCount: 96,
  },
  {
    id: 'demo-aviso-turma-lotada',
    title: 'Turma de Liderança Cristã atingiu limite de 50 vagas',
    body: 'Agradecemos o expressivo interesse na turma de Liderança Cristã, Discipulado e Aconselhamento. As vagas foram totalmente preenchidas; novos interessados podem optar por Teologia Sistemática ou Atos dos Apóstolos enquanto preparamos nova turma para o segundo semestre.',
    category: 'Aviso Geral',
    authorName: 'Secretaria de Missões',
    authorId: 'demo-admin',
    pinned: false,
    dateLabel: 'fevereiro/2027',
    viewsCount: 79,
  },
  {
    id: 'demo-aviso-plantao-duvidas',
    title: 'Novo prazo médio de resposta no Canal de Dúvidas: até 48 horas',
    body: 'Para melhor atender os alunos de todas as congregações, nossa equipe ampliou a escala de acompanhamento das perguntas enviadas pela plataforma. Utilize o Canal de Dúvidas sempre que surgir uma questão bíblica, teológica ou técnica.',
    category: 'Calendário',
    authorName: 'Coordenação — Pr. Alan Brito',
    authorId: 'demo-admin',
    pinned: false,
    dateLabel: 'março/2027',
    viewsCount: 64,
  },
];

/**
 * 8 Materiais em PDF simulados com conteúdo completo para leitura na tela e geração real em PDF.
 */
export const DEMO_MATERIALS: StudyMaterial[] = [
  {
    id: 'demo-mat-panorama-1',
    courseId: 'demo-curso-panorama',
    courseTitle: 'Panorama Bíblico: de Gênesis a Apocalipse',
    moduleNumber: 1,
    moduleTitle: 'Pentateuco e os fundamentos da fé',
    title: 'Guia de Estudo — A Criação, a Queda e a Aliança',
    description:
      'Síntese introdutória dos cinco primeiros livros da Bíblia, destacando a soberania de Deus, a promessa em Gênesis 3.15 e a formação do povo da aliança.',
    pages: 8,
    fileSizeLabel: '1,2 MB',
    pdfUrl: '',
    scriptureRef: 'Gênesis 1.1 – Deuteronômio 34.12',
    downloadsCount: 94,
    studyContent: `## 1. Visão Geral do Pentateuco
Os cinco primeiros livros da Bíblia — Gênesis, Êxodo, Levítico, Números e Deuteronômio — formam a base histórica e teológica de toda a revelação escrita. Neles encontramos a origem do universo, da humanidade, do pecado, da promessa redentora e do chamado de Israel.

## 2. Estrutura Narrativa
Gênesis apresenta a criação e os patriarcas (Abraão, Isaque, Jacó e José). Êxodo narra a libertação do Egito e a aliança no Sinai. Levítico instrui sobre santidade e adoração. Números registra a caminhada no deserto. Deuteronômio renova a aliança antes da entrada em Canaã.

> "E porei inimizade entre ti e a mulher e entre a tua semente e a sua semente; esta te ferirá a cabeça, e tu lhe ferirás o calcanhar." — Gênesis 3.15

## 3. Pontes para o Novo Testamento
A promessa feita a Abraão de que todas as famílias da terra seriam abençoadas (Gn 12.3) encontra pleno cumprimento em Jesus Cristo e na missão universal da Igreja.

## 4. Perguntas para Reflexão
1. Como a aliança com Abraão ilumina o propósito missionário de Deus hoje?
2. De que maneira a santidade ensinada em Levítico aponta para a graça revelada em Cristo?`,
  },
  {
    id: 'demo-mat-panorama-2',
    courseId: 'demo-curso-panorama',
    courseTitle: 'Panorama Bíblico: de Gênesis a Apocalipse',
    moduleNumber: 2,
    moduleTitle: 'Livros Históricos e a caminhada de Israel',
    title: 'Apostila — Da Conquista ao Retorno do Exílio',
    description:
      'Linha do tempo prática de Josué a Ester com lições espirituais sobre liderança, obediência, arrependimento e providência divina.',
    pages: 10,
    fileSizeLabel: '1,6 MB',
    pdfUrl: '',
    scriptureRef: 'Josué 1.8; 2 Samuel 7.12-16',
    downloadsCount: 78,
    studyContent: `## 1. Propósito dos Livros Históricos
Os doze livros históricos (de Josué a Ester) demonstram como Deus governa a história humana e cumpre Suas promessas apesar das falhas do Seu povo.

## 2. Principais Períodos
Conquista e divisão da terra (Josué); ciclo dos juízes (Juízes e Rute); monarquia unida (1 e 2 Samuel, 1 Reis); reino dividido e exílio (Reis e Crônicas); retorno e reconstrução (Esdras, Neemias e Ester).

> "Tão somente esforça-te e tem muito bom ânimo para teres o cuidado de fazer conforme toda a lei." — Josué 1.7`,
  },
  {
    id: 'demo-mat-evangelhos-1',
    courseId: 'demo-curso-evangelhos',
    courseTitle: 'Vida e Ensinos de Jesus nos Evangelhos',
    moduleNumber: 1,
    moduleTitle: 'O mundo do Novo Testamento e a vinda do Messias',
    title: 'Caderno Introdutório — Quatro Retratos de um Só Salvador',
    description:
      'Comparativo claro entre Mateus, Marcos, Lucas e João, destacando destinatários originais, temas centrais e contexto histórico da Judeia.',
    pages: 9,
    fileSizeLabel: '1,4 MB',
    pdfUrl: '',
    scriptureRef: 'Lucas 1.1-4; João 20.31',
    downloadsCount: 63,
    studyContent: `## 1. Por que Quatro Evangelhos?
Cada evangelista foi inspirado pelo Espírito Santo a destacar aspectos complementares da pessoa e obra de Jesus Cristo: Mateus (o Rei prometido), Marcos (o Servo atuante), Lucas (o Filho do Homem compassivo) e João (o Filho de Deus eterno).

> "Estes, porém, foram escritos para que creiais que Jesus é o Cristo, o Filho de Deus, e para que, crendo, tenhais vida em seu nome." — João 20.31`,
  },
  {
    id: 'demo-mat-evangelhos-2',
    courseId: 'demo-curso-evangelhos',
    courseTitle: 'Vida e Ensinos de Jesus nos Evangelhos',
    moduleNumber: 2,
    moduleTitle: 'O Sermão do Monte e o caráter do discípulo',
    title: 'Guia Prático — Bem-aventuranças e Ética do Reino',
    description:
      'Análise de Mateus 5 a 7 com aplicações para o perdão, a oração, a generosidade e o testemunho cristão diante da sociedade.',
    pages: 11,
    fileSizeLabel: '1,7 MB',
    pdfUrl: '',
    scriptureRef: 'Mateus 5.1-16; Mateus 6.9-13',
    downloadsCount: 55,
    studyContent: `## 1. A Cultura do Reino de Deus
No Sermão do Monte, Jesus descreve não apenas regras externas, mas a transformação interior produzida pela graça no coração do discípulo.

## 2. Sal da Terra e Luz do Mundo
O cristão não é chamado ao isolamento, mas a viver de modo íntegro, anunciando Cristo com palavras e obras de misericórdia.`,
  },
  {
    id: 'demo-mat-hermeneutica-1',
    courseId: 'demo-curso-hermeneutica',
    courseTitle: 'Princípios de Interpretação Bíblica (Hermenêutica)',
    moduleNumber: 1,
    moduleTitle: 'Por que precisamos interpretar a Bíblia',
    title: 'Apostila — Fundamentos da Leitura Contextualizada',
    description:
      'Método em três passos (Observação, Interpretação e Aplicação) para evitar erros comuns e aprofundar a compreensão fiel do texto sagrado.',
    pages: 12,
    fileSizeLabel: '1,9 MB',
    pdfUrl: '',
    scriptureRef: '2 Timóteo 2.15; Neemias 8.8',
    downloadsCount: 49,
    studyContent: `## 1. Os Três Passos do Estudo Indutivo
Observação: O que o texto realmente diz?
Interpretação: O que significou para os primeiros leitores?
Aplicação: Como essa verdade transforma nossa vida e serviço cristão hoje?

> "Procura apresentar-te a Deus aprovado, como obreiro que não tem de que se envergonhar, que maneja bem a palavra da verdade." — 2 Timóteo 2.15`,
  },
  {
    id: 'demo-mat-atos-1',
    courseId: 'demo-curso-atos-missoes',
    courseTitle: 'Atos dos Apóstolos e a Expansão Missionária',
    moduleNumber: 1,
    moduleTitle: 'Pentecostes e o nascimento da Igreja',
    title: 'Apostila — O Poder do Espírito e o Testemunho em Jerusalém',
    description:
      'Estudo de Atos 1 e 2 enfatizando a oração unânime, a pregação apostólica e o modelo missionário que começa em casa e alcança as nações.',
    pages: 10,
    fileSizeLabel: '1,5 MB',
    pdfUrl: '',
    scriptureRef: 'Atos 1.8; Atos 2.42-47',
    downloadsCount: 41,
    studyContent: `## 1. O Programa de Atos (Atos 1.8)
"Mas recebereis a virtude do Espírito Santo, que há de vir sobre vós; e ser-me-eis testemunhas tanto em Jerusalém como em toda a Judeia e Samaria e até aos confins da terra."

## 2. Os Pilares da Igreja Primitiva
Doutrina dos apóstolos, comunhão, partir do pão e orações constantes formavam o alicerce da evangelização eficaz.`,
  },
  {
    id: 'demo-mat-teologia-1',
    courseId: 'demo-curso-teologia-sistematica',
    courseTitle: 'Fundamentos da Teologia Sistemática e Missões',
    moduleNumber: 1,
    moduleTitle: 'Bibliologia e a autoridade das Escrituras',
    title: 'Caderno Teológico — Inspiração e Suficiência da Bíblia',
    description:
      'Estudo doutrinário sobre revelação geral e especial, inspiração plenária, autoridade das Escrituras e sua relação com a missão da Igreja.',
    pages: 14,
    fileSizeLabel: '2,1 MB',
    pdfUrl: '',
    scriptureRef: '2 Timóteo 3.16-17; Romanos 10.15',
    downloadsCount: 36,
    studyContent: `## 1. Revelação Geral e Especial
Deus se dá a conhecer pela criação (Salmo 19.1) e, de forma salvadora e clara, por Sua Palavra escrita e pela pessoa de Jesus Cristo (Hebreus 1.1-2).

## 2. Teologia e Missões
A verdadeira teologia conduz sempre à adoração reverente e ao anúncio compassivo do Evangelho às nações.`,
  },
  {
    id: 'demo-mat-lideranca-1',
    courseId: 'demo-curso-lideranca-discipulado',
    courseTitle: 'Liderança Cristã, Discipulado e Aconselhamento',
    moduleNumber: 1,
    moduleTitle: 'Fundamentos bíblicos do caráter do líder',
    title: 'Manual do Obreiro — Liderança Servidora segundo Cristo',
    description:
      'Reflexão prática sobre humildade, integridade, cuidado pastoral e equilíbrio espiritual na liderança de ministérios e pequenos grupos.',
    pages: 13,
    fileSizeLabel: '1,8 MB',
    pdfUrl: '',
    scriptureRef: 'Marcos 10.45; 1 Pedro 5.2-3',
    downloadsCount: 28,
    studyContent: `## 1. Autoridade que Serve
Jesus inverteu os padrões mundanos de liderança ao ensinar que o maior no Reino é aquele que serve com amor sincero e exemplo de vida.

> "Porque o Filho do Homem também não veio para ser servido, mas para servir e dar a sua vida em resgate de muitos." — Marcos 10.45`,
  },
];

/**
 * 7 Dúvidas simuladas do Canal de Dúvidas cobrindo todos os status (Respondida, Em análise, Pendente).
 */
export const DEMO_DOUBTS: Doubt[] = [
  {
    id: 'demo-duvida-1',
    userId: 'demo-aluno-1',
    studentName: 'Ana Clara Ferreira',
    courseId: 'demo-curso-panorama',
    courseTitle: 'Panorama Bíblico: de Gênesis a Apocalipse',
    moduleRef: 'Módulo 1, página 4',
    subject: 'Diferença entre pacto condicional e incondicional',
    question:
      'Pastor Alan, na leitura do Pentateuco notei que algumas promessas de Deus parecem depender da obediência de Israel e outras dependem apenas da fidelidade do Senhor. Como diferenciar com segurança?',
    status: 'Respondida',
    answer:
      'Excelente pergunta, Ana Clara! A aliança abraâmica (Gn 12 e 15) e a davídica (2 Sm 7) têm base incondicional na promessa soberana de Deus — Ele mesmo garante o cumprimento final em Cristo. Já a aliança mosaica no Sinai tinha caráter condicional quanto às bênçãos temporais na terra de Canaã (Dt 28). Essa distinção ajuda a compreender por que Israel enfrentou o exílio sem que a promessa messiânica fosse anulada.',
    answeredBy: 'Pr. Alan Brito',
  },
  {
    id: 'demo-duvida-2',
    userId: 'demo-aluno-2',
    studentName: 'Lucas Eduardo Santos',
    courseId: 'demo-curso-hermeneutica',
    courseTitle: 'Princípios de Interpretação Bíblica (Hermenêutica)',
    moduleRef: 'Módulo 1, seção 3',
    subject: 'Como identificar linguagem figurada e literal nos Salmos?',
    question:
      'Ao estudar o Salmo 91 e os livros poéticos, fico em dúvida sobre até onde devemos interpretar metáforas de forma literal. Existe uma regra prática para iniciantes?',
    status: 'Respondida',
    answer:
      'Paz, Lucas! A poesia hebraica usa paralelismos e imagens vívidas — como "asas" ou "rocha" — para comunicar verdades teológicas reais de forma memorável. A regra de ouro é: interprete o texto de acordo com o gênero literário pretendido pelo autor inspirado. A verdade expressa (proteção e fidelidade divina) é literal, mesmo quando a imagem poética (asas) é figurada.',
    answeredBy: 'Pr. Alan Brito',
  },
  {
    id: 'demo-duvida-3',
    userId: 'demo-aluno-3',
    studentName: 'Beatriz Oliveira Lima',
    courseId: 'demo-curso-teologia-sistematica',
    courseTitle: 'Fundamentos da Teologia Sistemática e Missões',
    moduleRef: 'Módulo 1',
    subject: 'Qual a relação entre inspiração bíblica e traduções em português?',
    question:
      'Quando estudamos com diferentes traduções (ARC, ARA, NVI, NAA), podemos confiar que todas preservam a inspiração das Escrituras?',
    status: 'Respondida',
    answer:
      'Sim, Beatriz! A inspiração plena refere-se originalmente aos autógrafos (textos originais em hebraico, aramaico e grego). Contudo, as traduções evangélicas reconhecidas reproduzem com altíssima fidelidade a mensagem original. Comparar duas versões sérias — uma mais literal (como ARA/NAA) e outra de equivalência dinâmica (como NVI) — enriquece muito o estudo pessoal.',
    answeredBy: 'Coordenação — Pr. Alan Brito',
  },
  {
    id: 'demo-duvida-4',
    userId: 'demo-aluno-4',
    studentName: 'Rafael Gomes da Costa',
    courseId: 'demo-curso-evangelhos',
    courseTitle: 'Vida e Ensinos de Jesus nos Evangelhos',
    moduleRef: 'Módulo 2',
    subject: 'Ordem cronológica diferente entre Mateus e Lucas',
    question:
      'Por que alguns episódios da vida de Jesus aparecem em ordens diferentes no Evangelho de Mateus em comparação com o de Lucas?',
    status: 'Respondida',
    answer:
      'Ótima observação, Rafael! Os autores antigos frequentemente agrupavam ensinos e milagres por tema teológico, e não apenas por ordem cronológica estrita. Mateus, por exemplo, reúne cinco grandes blocos de discursos de Jesus para ensinar o povo sobre o Reino dos Céus, enquanto Lucas segue uma linha narrativa histórica mais linear.',
    answeredBy: 'Dc.ª Helena Moraes',
  },
  {
    id: 'demo-duvida-5',
    userId: 'demo-aluno-5',
    studentName: 'Mariana Souza Ribeiro',
    courseId: 'demo-curso-atos-missoes',
    courseTitle: 'Atos dos Apóstolos e a Expansão Missionária',
    moduleRef: 'Módulo 1, página 6',
    subject: 'Como aplicar o modelo de Atos 2.42 em pequenos grupos?',
    question:
      'Gostaria de saber quais práticas da Igreja primitiva podem ser adaptadas hoje em nossos encontros semanais nos lares, sem perder a simplicidade bíblica.',
    status: 'Respondida',
    answer:
      'Que iniciativa abençoada, Mariana! O texto de Atos 2.42 destaca quatro pilares simples e reproduzíveis: estudo fiel da Bíblia, comunhão fraterna (escuta e apoio mútuo), celebração simples da mesa e oração perseverante. Um encontro semanal de 75 minutos que equilibra esses quatro elementos já reflete muito bem a saúde da igreja primitiva.',
    answeredBy: 'Pb. Marcos Vinícius Almeida',
  },
  {
    id: 'demo-duvida-6',
    userId: 'demo-aluno-6',
    studentName: 'Gabriel Henrique Martins',
    courseId: 'demo-curso-panorama',
    courseTitle: 'Panorama Bíblico: de Gênesis a Apocalipse',
    moduleRef: 'Módulo 3',
    subject: 'Sugestão de plano de leitura paralelo aos módulos',
    question:
      'A coordenação recomenda algum plano de leitura bíblica diária que acompanhe exatamente a sequência dos seis módulos do curso de Panorama Bíblico?',
    status: 'Em análise',
  },
  {
    id: 'demo-duvida-7',
    userId: 'demo-aluno-7',
    studentName: 'Camila Rodrigues Silva',
    courseId: 'demo-curso-hermeneutica',
    courseTitle: 'Princípios de Interpretação Bíblica (Hermenêutica)',
    moduleRef: 'Acesso e Certificado',
    subject: 'Haverá encontro tira-dúvidas antes da avaliação final?',
    question:
      'Gostaria de saber se haverá um encontro on-line específico de revisão dos módulos 1 a 3 antes da abertura do questionário do meio do semestre.',
    status: 'Pendente',
  },
];

/**
 * 12 Inscrições simuladas (dados fictícios) para avaliação de Indicadores, filtros e exportação .XLS/PDF.
 */
export const DEMO_REGISTRATIONS: Registration[] = [
  {
    id: 'demo-reg-1',
    protocol: 'JEB-2027-0101',
    userId: 'demo-aluno-1',
    courseId: 'demo-curso-panorama',
    courseTitle: 'Panorama Bíblico: de Gênesis a Apocalipse',
    fullName: 'Ana Clara Ferreira',
    email: 'anaclara.ferreira@exemplo.org.br',
    phone: '(11) 98412-3011',
    church: 'Congregação Esperança — Sede',
    lgpdAccepted: true,
    status: 'Confirmada',
  },
  {
    id: 'demo-reg-2',
    protocol: 'JEB-2027-0102',
    userId: 'demo-aluno-2',
    courseId: 'demo-curso-hermeneutica',
    courseTitle: 'Princípios de Interpretação Bíblica (Hermenêutica)',
    fullName: 'Lucas Eduardo Santos',
    email: 'lucas.santos@exemplo.org.br',
    phone: '(21) 99234-4410',
    church: 'Igreja Batista Vida Nova',
    lgpdAccepted: true,
    status: 'Confirmada',
  },
  {
    id: 'demo-reg-3',
    protocol: 'JEB-2027-0103',
    userId: 'demo-aluno-3',
    courseId: 'demo-curso-teologia-sistematica',
    courseTitle: 'Fundamentos da Teologia Sistemática e Missões',
    fullName: 'Beatriz Oliveira Lima',
    email: 'beatriz.lima@exemplo.org.br',
    phone: '(31) 98821-7723',
    church: 'Congregação Jardim da Paz',
    lgpdAccepted: true,
    status: 'Confirmada',
  },
  {
    id: 'demo-reg-4',
    protocol: 'JEB-2027-0104',
    userId: 'demo-aluno-4',
    courseId: 'demo-curso-evangelhos',
    courseTitle: 'Vida e Ensinos de Jesus nos Evangelhos',
    fullName: 'Rafael Gomes da Costa',
    email: 'rafael.costa@exemplo.org.br',
    phone: '(62) 99605-1288',
    church: 'Assembleia Monte Sião',
    lgpdAccepted: true,
    status: 'Confirmada',
  },
  {
    id: 'demo-reg-5',
    protocol: 'JEB-2027-0105',
    userId: 'demo-aluno-5',
    courseId: 'demo-curso-atos-missoes',
    courseTitle: 'Atos dos Apóstolos e a Expansão Missionária',
    fullName: 'Mariana Souza Ribeiro',
    email: 'mariana.ribeiro@exemplo.org.br',
    phone: '(41) 98744-5509',
    church: 'Congregação Esperança — Norte',
    lgpdAccepted: true,
    status: 'Confirmada',
  },
  {
    id: 'demo-reg-6',
    protocol: 'JEB-2027-0106',
    userId: 'demo-aluno-6',
    courseId: 'demo-curso-panorama',
    courseTitle: 'Panorama Bíblico: de Gênesis a Apocalipse',
    fullName: 'Gabriel Henrique Martins',
    email: 'gabriel.martins@exemplo.org.br',
    phone: '(85) 99102-6634',
    church: 'Comunidade Graça e Verdade',
    lgpdAccepted: true,
    status: 'Confirmada',
  },
  {
    id: 'demo-reg-7',
    protocol: 'JEB-2027-0107',
    userId: 'demo-aluno-7',
    courseId: 'demo-curso-hermeneutica',
    courseTitle: 'Princípios de Interpretação Bíblica (Hermenêutica)',
    fullName: 'Camila Rodrigues Silva',
    email: 'camila.silva@exemplo.org.br',
    phone: '(71) 99318-8820',
    church: 'Igreja Evangélica Betel',
    lgpdAccepted: true,
    status: 'Confirmada',
  },
  {
    id: 'demo-reg-8',
    protocol: 'JEB-2027-0108',
    userId: 'demo-aluno-8',
    courseId: 'demo-curso-teologia-sistematica',
    courseTitle: 'Fundamentos da Teologia Sistemática e Missões',
    fullName: 'João Pedro Carvalho',
    email: 'joaopedro.c@exemplo.org.br',
    phone: '(19) 98170-2145',
    church: 'Congregação Esperança — Sede',
    lgpdAccepted: true,
    status: 'Confirmada',
  },
  {
    id: 'demo-reg-9',
    protocol: 'JEB-2027-0109',
    userId: 'demo-aluno-9',
    courseId: 'demo-curso-evangelhos',
    courseTitle: 'Vida e Ensinos de Jesus nos Evangelhos',
    fullName: 'Larissa Mendonça Alves',
    email: 'larissa.alves@exemplo.org.br',
    phone: '(81) 99543-0912',
    church: 'Igreja Missionária Filadélfia',
    lgpdAccepted: true,
    status: 'Confirmada',
  },
  {
    id: 'demo-reg-10',
    protocol: 'JEB-2027-0110',
    userId: 'demo-aluno-10',
    courseId: 'demo-curso-atos-missoes',
    courseTitle: 'Atos dos Apóstolos e a Expansão Missionária',
    fullName: 'Felipe Augusto Barbosa',
    email: 'felipe.barbosa@exemplo.org.br',
    phone: '(51) 98309-4477',
    church: 'Congregação Vale da Bênção',
    lgpdAccepted: true,
    status: 'Pendente',
  },
  {
    id: 'demo-reg-11',
    protocol: 'JEB-2027-0111',
    userId: 'demo-aluno-11',
    courseId: 'demo-curso-panorama',
    courseTitle: 'Panorama Bíblico: de Gênesis a Apocalipse',
    fullName: 'Priscila Rocha Azevedo',
    email: 'priscila.azevedo@exemplo.org.br',
    phone: '(27) 99812-3350',
    church: 'Igreja Presbiteriana Renovo',
    lgpdAccepted: true,
    status: 'Pendente',
  },
  {
    id: 'demo-reg-12',
    protocol: 'JEB-2027-0112',
    userId: 'demo-aluno-12',
    courseId: 'demo-curso-lideranca-discipulado',
    courseTitle: 'Liderança Cristã, Discipulado e Aconselhamento',
    fullName: 'Daniel Teixeira Nunes',
    email: 'daniel.nunes@exemplo.org.br',
    phone: '(61) 98214-9081',
    church: 'Congregação Esperança — Sul',
    lgpdAccepted: true,
    status: 'Cancelada',
  },
];

/**
 * 4 Avaliações (questionários) simuladas com comentários explicativos bíblicos.
 */
export const DEMO_QUIZZES: Quiz[] = [
  {
    id: 'demo-quiz-panorama-1',
    courseId: 'demo-curso-panorama',
    courseTitle: 'Panorama Bíblico: de Gênesis a Apocalipse',
    moduleNumber: 1,
    title: 'Autoavaliação — Módulo 1: Pentateuco e Fundamentos',
    description:
      'Verifique sua compreensão sobre os cinco primeiros livros da Bíblia e o início da história da redenção.',
    passingScore: 70,
    active: true,
    questions: [
      {
        id: 'pq1',
        prompt: 'Quais livros compõem o Pentateuco?',
        options: [
          'Gênesis, Êxodo, Levítico, Números e Deuteronômio',
          'Mateus, Marcos, Lucas, João e Atos',
          'Josué, Juízes, Rute, 1 e 2 Samuel',
          'Salmos, Provérbios, Eclesiastes, Cantares e Jó',
        ],
        correctIndex: 0,
        explanation:
          'O Pentateuco corresponde aos cinco primeiros livros do Antigo Testamento, que estabelecem os fundamentos da fé e da aliança.',
      },
      {
        id: 'pq2',
        prompt:
          'Qual versículo é tradicionalmente chamado de "protoevangelho" (primeiro anúncio da redenção)?',
        options: ['Êxodo 20.1', 'Gênesis 3.15', 'Salmo 23.1', 'Levítico 19.2'],
        correctIndex: 1,
        explanation:
          'Em Gênesis 3.15, Deus promete que a semente da mulher feriria a cabeça da serpente, apontando para a vitória de Cristo.',
      },
      {
        id: 'pq3',
        prompt: 'Qual foi o alcance da promessa feita por Deus a Abraão em Gênesis 12.3?',
        options: [
          'Apenas uma família específica em Canaã',
          'Todas as famílias da terra seriam abençoadas',
          'Somente o período do reino unido de Israel',
          'Exclusivamente os sacerdotes levitas',
        ],
        correctIndex: 1,
        explanation:
          'A bênção abraâmica revela desde o princípio o coração missionário de Deus para todas as nações.',
      },
      {
        id: 'pq4',
        prompt: 'Em qual livro bíblico ocorre a renovação da aliança antes da entrada em Canaã?',
        options: ['Gênesis', 'Êxodo', 'Levítico', 'Deuteronômio'],
        correctIndex: 3,
        explanation:
          'Deuteronômio registra os discursos finais de Moisés renovando a aliança com a nova geração de Israel.',
      },
    ],
  },
  {
    id: 'demo-quiz-evangelhos-1',
    courseId: 'demo-curso-evangelhos',
    courseTitle: 'Vida e Ensinos de Jesus nos Evangelhos',
    moduleNumber: 1,
    title: 'Autoavaliação — Módulo 1: Os Quatro Evangelhos',
    description:
      'Avalie sua compreensão sobre o propósito e a ênfase de Mateus, Marcos, Lucas e João.',
    passingScore: 70,
    active: true,
    questions: [
      {
        id: 'eq1',
        prompt: 'Qual evangelista destaca Jesus principalmente como o Filho de Deus eterno?',
        options: ['Mateus', 'Marcos', 'Lucas', 'João'],
        correctIndex: 3,
        explanation:
          'O Evangelho de João inicia com "No princípio era o Verbo" e registra os sete sinais para que o leitor creia em Jesus como o Filho de Deus (Jo 20.31).',
      },
      {
        id: 'eq2',
        prompt: 'Onde encontramos as bem-aventuranças e o Sermão do Monte completos?',
        options: ['Mateus 5 a 7', 'Marcos 1 a 2', 'Atos 2', 'Romanos 8'],
        correctIndex: 0,
        explanation:
          'Os capítulos 5 a 7 de Mateus reúnem o Sermão do Monte, apresentando a ética e o caráter do Reino de Deus.',
      },
      {
        id: 'eq3',
        prompt: 'Qual é o versículo-chave frequentemente ligado ao serviço de Jesus em Marcos?',
        options: ['Marcos 10.45', 'Marcos 1.1', 'Mateus 28.19', 'João 11.35'],
        correctIndex: 0,
        explanation:
          'Em Marcos 10.45, Jesus declara que veio para servir e dar a Sua vida em resgate de muitos.',
      },
    ],
  },
  {
    id: 'demo-quiz-hermeneutica-1',
    courseId: 'demo-curso-hermeneutica',
    courseTitle: 'Princípios de Interpretação Bíblica (Hermenêutica)',
    moduleNumber: 1,
    title: 'Autoavaliação — Módulo 1: Leitura Contextualizada',
    description:
      'Avalie os princípios básicos de observação, interpretação e aplicação fiel das Escrituras.',
    passingScore: 70,
    active: true,
    questions: [
      {
        id: 'hq1',
        prompt: 'Qual é a sequência correta do método indutivo de estudo bíblico?',
        options: [
          'Aplicação → Observação → Interpretação',
          'Observação → Interpretação → Aplicação',
          'Interpretação → Opinião → Observação',
          'Memorização → Imaginação → Debate',
        ],
        correctIndex: 1,
        explanation:
          'Primeiro observamos o que o texto diz, depois interpretamos seu sentido original e por fim aplicamos à nossa vida.',
      },
      {
        id: 'hq2',
        prompt: 'Qual texto exorta o obreiro a "manejar bem a palavra da verdade"?',
        options: ['2 Timóteo 2.15', 'Tiago 1.5', 'Filipenses 4.13', 'Romanos 12.2'],
        correctIndex: 0,
        explanation:
          'Em 2 Timóteo 2.15, Paulo destaca o compromisso de interpretar e ensinar a Escritura com exatidão.',
      },
      {
        id: 'hq3',
        prompt: 'O que ajuda a evitar interpretações distorcidas de um versículo isolado?',
        options: [
          'Ignorar os capítulos anteriores e posteriores',
          'Ler o texto considerando seu contexto histórico, literário e canônico',
          'Escolher apenas a tradução mais curta',
          'Basear a interpretação apenas em impressões pessoais',
        ],
        correctIndex: 1,
        explanation:
          'O contexto imediato, literário e histórico protege a fidelidade do sentido pretendido pelo autor inspirado.',
      },
    ],
  },
  {
    id: 'demo-quiz-teologia-1',
    courseId: 'demo-curso-teologia-sistematica',
    courseTitle: 'Fundamentos da Teologia Sistemática e Missões',
    moduleNumber: 1,
    title: 'Autoavaliação — Módulo 1: Bibliologia e Missões',
    description:
      'Avalie seus conhecimentos sobre revelação, inspiração bíblica e vocação missionária (Rm 10.15).',
    passingScore: 70,
    active: true,
    questions: [
      {
        id: 'tq1',
        prompt: 'Qual passagem bíblica acompanha o emblema oficial da Secretaria de Missões?',
        options: ['Mateus 5.9', 'Romanos 10.15', 'João 3.16', 'Atos 1.8'],
        correctIndex: 1,
        explanation:
          'Romanos 10.15 declara: "Quão formosos são os pés dos que anunciam a paz, dos que anunciam coisas boas!"',
      },
      {
        id: 'tq2',
        prompt: 'O que significa dizer que a Escritura é "theopneustos" (2 Tm 3.16)?',
        options: [
          'Apenas inspirada poeticamente',
          'Soprada ou inspirada por Deus',
          'Escrita sem autores humanos',
          'Restrita ao Antigo Testamento',
        ],
        correctIndex: 1,
        explanation:
          'O termo grego "theopneustos" indica que toda a Escritura procede do sopro criador e soberano de Deus.',
      },
      {
        id: 'tq3',
        prompt: 'Qual deve ser o fruto natural de uma teologia bíblica sadia?',
        options: [
          'Apenas debate acadêmico',
          'Adoração reverente e serviço missionário cristão',
          'Isolamento da igreja local',
          'Desinteresse pela leitura diária',
        ],
        correctIndex: 1,
        explanation:
          'O estudo teológico saudável promove maturidade espiritual, comunhão e engajamento na missão de Deus.',
      },
    ],
  },
];

/**
 * 10 Tentativas simuladas de avaliação para alimentar os Indicadores e relatórios.
 */
export const DEMO_ATTEMPTS: QuizAttempt[] = [
  {
    id: 'demo-att-1',
    quizId: 'demo-quiz-panorama-1',
    quizTitle: 'Autoavaliação — Módulo 1: Pentateuco e Fundamentos',
    courseId: 'demo-curso-panorama',
    courseTitle: 'Panorama Bíblico: de Gênesis a Apocalipse',
    userId: 'demo-aluno-1',
    studentName: 'Ana Clara Ferreira',
    score: 100,
    correctCount: 4,
    totalQuestions: 4,
    passed: true,
    answers: [0, 1, 1, 3],
  },
  {
    id: 'demo-att-2',
    quizId: 'demo-quiz-panorama-1',
    quizTitle: 'Autoavaliação — Módulo 1: Pentateuco e Fundamentos',
    courseId: 'demo-curso-panorama',
    courseTitle: 'Panorama Bíblico: de Gênesis a Apocalipse',
    userId: 'demo-aluno-6',
    studentName: 'Gabriel Henrique Martins',
    score: 75,
    correctCount: 3,
    totalQuestions: 4,
    passed: true,
    answers: [0, 1, 1, 2],
  },
  {
    id: 'demo-att-3',
    quizId: 'demo-quiz-hermeneutica-1',
    quizTitle: 'Autoavaliação — Módulo 1: Leitura Contextualizada',
    courseId: 'demo-curso-hermeneutica',
    courseTitle: 'Princípios de Interpretação Bíblica (Hermenêutica)',
    userId: 'demo-aluno-2',
    studentName: 'Lucas Eduardo Santos',
    score: 100,
    correctCount: 3,
    totalQuestions: 3,
    passed: true,
    answers: [1, 0, 1],
  },
  {
    id: 'demo-att-4',
    quizId: 'demo-quiz-hermeneutica-1',
    quizTitle: 'Autoavaliação — Módulo 1: Leitura Contextualizada',
    courseId: 'demo-curso-hermeneutica',
    courseTitle: 'Princípios de Interpretação Bíblica (Hermenêutica)',
    userId: 'demo-aluno-7',
    studentName: 'Camila Rodrigues Silva',
    score: 67,
    correctCount: 2,
    totalQuestions: 3,
    passed: false,
    answers: [1, 2, 1],
  },
  {
    id: 'demo-att-5',
    quizId: 'demo-quiz-teologia-1',
    quizTitle: 'Autoavaliação — Módulo 1: Bibliologia e Missões',
    courseId: 'demo-curso-teologia-sistematica',
    courseTitle: 'Fundamentos da Teologia Sistemática e Missões',
    userId: 'demo-aluno-3',
    studentName: 'Beatriz Oliveira Lima',
    score: 100,
    correctCount: 3,
    totalQuestions: 3,
    passed: true,
    answers: [1, 1, 1],
  },
  {
    id: 'demo-att-6',
    quizId: 'demo-quiz-teologia-1',
    quizTitle: 'Autoavaliação — Módulo 1: Bibliologia e Missões',
    courseId: 'demo-curso-teologia-sistematica',
    courseTitle: 'Fundamentos da Teologia Sistemática e Missões',
    userId: 'demo-aluno-8',
    studentName: 'João Pedro Carvalho',
    score: 100,
    correctCount: 3,
    totalQuestions: 3,
    passed: true,
    answers: [1, 1, 1],
  },
  {
    id: 'demo-att-7',
    quizId: 'demo-quiz-evangelhos-1',
    quizTitle: 'Autoavaliação — Módulo 1: Os Quatro Evangelhos',
    courseId: 'demo-curso-evangelhos',
    courseTitle: 'Vida e Ensinos de Jesus nos Evangelhos',
    userId: 'demo-aluno-4',
    studentName: 'Rafael Gomes da Costa',
    score: 100,
    correctCount: 3,
    totalQuestions: 3,
    passed: true,
    answers: [3, 0, 0],
  },
  {
    id: 'demo-att-8',
    quizId: 'demo-quiz-evangelhos-1',
    quizTitle: 'Autoavaliação — Módulo 1: Os Quatro Evangelhos',
    courseId: 'demo-curso-evangelhos',
    courseTitle: 'Vida e Ensinos de Jesus nos Evangelhos',
    userId: 'demo-aluno-9',
    studentName: 'Larissa Mendonça Alves',
    score: 67,
    correctCount: 2,
    totalQuestions: 3,
    passed: false,
    answers: [3, 0, 2],
  },
  {
    id: 'demo-att-9',
    quizId: 'demo-quiz-panorama-1',
    quizTitle: 'Autoavaliação — Módulo 1: Pentateuco e Fundamentos',
    courseId: 'demo-curso-panorama',
    courseTitle: 'Panorama Bíblico: de Gênesis a Apocalipse',
    userId: 'demo-aluno-11',
    studentName: 'Priscila Rocha Azevedo',
    score: 75,
    correctCount: 3,
    totalQuestions: 4,
    passed: true,
    answers: [0, 1, 0, 3],
  },
  {
    id: 'demo-att-10',
    quizId: 'demo-quiz-hermeneutica-1',
    quizTitle: 'Autoavaliação — Módulo 1: Leitura Contextualizada',
    courseId: 'demo-curso-hermeneutica',
    courseTitle: 'Princípios de Interpretação Bíblica (Hermenêutica)',
    userId: 'demo-aluno-7',
    studentName: 'Camila Rodrigues Silva',
    score: 100,
    correctCount: 3,
    totalQuestions: 3,
    passed: true,
    answers: [1, 0, 1],
  },
];

export interface PublishCatalogResult {
  coursesCreated: number;
  announcementsCreated: number;
  materialsCreated: number;
  quizzesCreated: number;
  alreadyPublished: boolean;
}

/**
 * Grava no Firestore os conteúdos da grade (cursos, mural, biblioteca PDF e avaliações)
 * respeitando rigorosamente as regras de segurança:
 *  - Lote 1: cria apenas cursos e avisos inexistentes (viewsCount = 0, enrolledCount = 0)
 *  - Lote 2: cria apenas materiais (downloadsCount = 0) e avaliações inexistentes,
 *    após os cursos já existirem no banco (satisfaz exists(/courses/...) nas regras).
 */
export async function publishDemoCatalogToFirestore(
  uid: string,
  displayName: string
): Promise<PublishCatalogResult> {
  const safeAuthorName = (displayName || 'Coordenação — Pr. Alan Brito')
    .trim()
    .slice(0, 120);

  // Verifica quais documentos já existem para garantir idempotência (evita update com createdAt diferente)
  const [existingCourses, existingAnns, existingMats, existingQuizzes] =
    await Promise.all([
      Promise.all(
        DEMO_COURSES.map((c) => getDoc(doc(db, 'courses', normalizeCourseId(c.id))))
      ),
      Promise.all(
        DEMO_ANNOUNCEMENTS.map((a) =>
          getDoc(doc(db, 'announcements', normalizeCourseId(a.id)))
        )
      ),
      Promise.all(
        DEMO_MATERIALS.map((m) =>
          getDoc(doc(db, 'materials', normalizeCourseId(m.id)))
        )
      ),
      Promise.all(
        DEMO_QUIZZES.map((q) =>
          getDoc(doc(db, 'quizzes', normalizeCourseId(q.id)))
        )
      ),
    ]);

  // Lote 1: cursos + avisos (viewsCount obrigatoriamente 0 na criação)
  const batch1 = writeBatch(db);
  let coursesCreated = 0;
  let announcementsCreated = 0;

  DEMO_COURSES.forEach((course, idx) => {
    if (existingCourses[idx].exists()) return;
    const cleanId = normalizeCourseId(course.id);
    batch1.set(doc(db, 'courses', cleanId), {
      title: course.title,
      subtitle: course.subtitle || '',
      description: course.description,
      level: course.level,
      durationMonths: course.durationMonths,
      capacity: course.capacity,
      enrolledCount: 0,
      instructor: course.instructor,
      objectives: course.objectives,
      modules: course.modules,
      status: course.status,
      startDate: course.startDate,
      order: course.order,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    coursesCreated += 1;
  });

  DEMO_ANNOUNCEMENTS.forEach((item, idx) => {
    if (existingAnns[idx].exists()) return;
    const cleanId = normalizeCourseId(item.id);
    batch1.set(doc(db, 'announcements', cleanId), {
      title: item.title,
      body: item.body,
      category: item.category,
      authorName: (item.authorName || safeAuthorName).trim().slice(0, 120),
      authorId: uid,
      pinned: item.pinned,
      dateLabel: item.dateLabel,
      viewsCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    announcementsCreated += 1;
  });

  if (coursesCreated > 0 || announcementsCreated > 0) {
    await batch1.commit();
  }

  // Lote 2: materiais (downloadsCount = 0) + avaliações (agora exists(/courses/...) é verdadeiro!)
  const batch2 = writeBatch(db);
  let materialsCreated = 0;
  let quizzesCreated = 0;

  DEMO_MATERIALS.forEach((mat, idx) => {
    if (existingMats[idx].exists()) return;
    const cleanId = normalizeCourseId(mat.id);
    const cleanCourseId = normalizeCourseId(mat.courseId);
    batch2.set(doc(db, 'materials', cleanId), {
      courseId: cleanCourseId,
      courseTitle: mat.courseTitle,
      moduleNumber: mat.moduleNumber,
      moduleTitle: mat.moduleTitle,
      title: mat.title,
      description: mat.description || '',
      pages: mat.pages,
      fileSizeLabel: mat.fileSizeLabel,
      pdfUrl: mat.pdfUrl || '',
      studyContent: mat.studyContent || '',
      scriptureRef: mat.scriptureRef || '',
      downloadsCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    materialsCreated += 1;
  });

  DEMO_QUIZZES.forEach((quiz, idx) => {
    if (existingQuizzes[idx].exists()) return;
    const cleanId = normalizeCourseId(quiz.id);
    const cleanCourseId = normalizeCourseId(quiz.courseId);
    batch2.set(doc(db, 'quizzes', cleanId), {
      courseId: cleanCourseId,
      courseTitle: quiz.courseTitle,
      moduleNumber: quiz.moduleNumber,
      title: quiz.title,
      description: quiz.description || '',
      passingScore: quiz.passingScore,
      questions: quiz.questions,
      active: quiz.active,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    quizzesCreated += 1;
  });

  if (materialsCreated > 0 || quizzesCreated > 0) {
    await batch2.commit();
  }

  const totalCreated =
    coursesCreated + announcementsCreated + materialsCreated + quizzesCreated;

  return {
    coursesCreated,
    announcementsCreated,
    materialsCreated,
    quizzesCreated,
    alreadyPublished: totalCreated === 0,
  };
}

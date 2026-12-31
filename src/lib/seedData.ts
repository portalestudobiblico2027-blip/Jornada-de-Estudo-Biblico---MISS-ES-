import {
  doc,
  getDoc,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { db } from './firebase';

export const SEED_COURSES = [
  {
    id: 'curso-panorama-biblico',
    title: 'Panorama Bíblico: de Gênesis a Apocalipse',
    subtitle: 'Uma visão integrada da história da redenção em toda a Escritura.',
    description:
      'Estudo estruturado para conduzir membros e alunos a compreender a unidade narrativa da Bíblia, os principais pactos, personagens, períodos históricos e o cumprimento messiânico em Jesus Cristo.',
    level: 'Básico' as const,
    durationMonths: 6,
    capacity: 120,
    enrolledCount: 0,
    instructor: 'Pr. Alan Brito',
    objectives: [
      'Compreender a cronologia e a divisão canônica do Antigo e do Novo Testamento.',
      'Identificar o fio condutor da redenção de Gênesis a Apocalipse.',
      'Desenvolver hábitos sólidos de leitura bíblica contextualizada.',
    ],
    modules: [
      'Módulo 1: Pentateuco e os fundamentos da fé',
      'Módulo 2: Livros Históricos e a caminhada de Israel',
      'Módulo 3: Poesia, sabedoria e profecia bíblica',
      'Módulo 4: Evangelhos e Atos dos Apóstolos',
      'Módulo 5: Epístolas e a vida da Igreja',
      'Módulo 6: Apocalipse e a consumação da esperança',
    ],
    status: 'Aberto' as const,
    startDate: 'janeiro/2027',
    order: 1,
  },
  {
    id: 'curso-hermeneutica-biblica',
    title: 'Princípios de Interpretação Bíblica (Hermenêutica)',
    subtitle: 'Ferramentas seguras para ler, interpretar e aplicar a Palavra.',
    description:
      'Curso voltado ao estudo responsável do texto sagrado, abordando contexto histórico, literário e teológico, figuras de linguagem e cuidados práticos para evitar interpretações isoladas.',
    level: 'Intermediário' as const,
    durationMonths: 6,
    capacity: 80,
    enrolledCount: 0,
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
    status: 'Aberto' as const,
    startDate: 'janeiro/2027',
    order: 2,
  },
  {
    id: 'curso-teologia-sistematica',
    title: 'Fundamentos da Teologia Sistemática e Missões',
    subtitle: 'Doutrinas essenciais da fé cristã aplicadas ao serviço missionário.',
    description:
      'Formação doutrinária sólida sobre as Escrituras, Deus, Cristo, o Espírito Santo, salvação, Igreja e missão cristã no mundo contemporâneo, em alinhamento com o propósito do Departamento de Missões.',
    level: 'Avançado' as const,
    durationMonths: 6,
    capacity: 60,
    enrolledCount: 0,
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
    status: 'Aberto' as const,
    startDate: 'janeiro/2027',
    order: 3,
  },
];

export const SEED_ANNOUNCEMENTS = [
  {
    id: 'aviso-boas-vindas-2027',
    title: 'Inscrições abertas para a 1ª Jornada de Estudo Bíblico 2027',
    body: 'É com grande alegria que o Departamento de Missões abre as inscrições para a nossa primeira jornada semestral de formação bíblica e teológica, idealizada e ministrada pelo Pr. Alan Brito. Escolha seu curso no catálogo, realize sua inscrição e acesse imediatamente a Área do Aluno para acompanhar os materiais em PDF e o calendário oficial.',
    category: 'Aviso Geral' as const,
    pinned: true,
    dateLabel: 'dezembro/2026',
  },
  {
    id: 'aviso-calendario-semestral',
    title: 'Calendário previsto: janeiro a junho de 2027',
    body: 'A Jornada terá duração de 6 meses, na modalidade totalmente on-line. Cada mês será dedicado a um módulo com apostila em PDF para leitura e download, espaço aberto para dúvidas e questionário de autoavaliação na Área do Aluno.',
    category: 'Calendário' as const,
    pinned: false,
    dateLabel: 'janeiro/2027',
  },
  {
    id: 'aviso-biblioteca-pdf',
    title: 'Primeiras apostilas do Módulo 1 disponíveis na Biblioteca PDF',
    body: 'Os alunos inscritos já podem consultar e baixar os primeiros materiais de apoio em PDF diretamente pela aba Biblioteca PDF, na Área do Aluno. Recomendamos a leitura semanal acompanhada de anotações pessoais em sua Bíblia de estudo.',
    category: 'Material Novo' as const,
    pinned: false,
    dateLabel: 'janeiro/2027',
  },
  {
    id: 'aviso-canal-duvidas',
    title: 'Envie suas dúvidas pelo canal integrado da plataforma',
    body: 'Durante o estudo dos módulos, qualquer pergunta bíblica, teológica ou administrativa pode ser enviada pela aba Dúvidas, na Área do Aluno. Nossa equipe e o Pr. Alan Brito acompanharão cada solicitação com andamento atualizado da resposta.',
    category: 'Avaliação' as const,
    pinned: false,
    dateLabel: 'fevereiro/2027',
  },
];

export const SEED_MATERIALS = [
  {
    id: 'mat-panorama-mod1',
    courseId: 'curso-panorama-biblico',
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
    studyContent: `## 1. Visão Geral do Pentateuco
Os cinco primeiros livros da Bíblia — Gênesis, Êxodo, Levítico, Números e Deuteronômio — formam a base histórica e teológica de toda a revelação escrita. Neles encontramos a origem do universo, da humanidade, do pecado, da promessa redentora e do chamado de Israel.

## 2. Estrutura Narrativa
Gênesis apresenta a criação e os patriarcas (Abraão, Isaque, Jacó e José). Êxodo narra a libertação do Egito e a aliança no Sinai. Levítico instrui sobre santidade e adoração. Números registra a caminhada no deserto. Deuteronômio renova a aliança antes da entrada em Canaã.

> "E porei inimizade entre ti e a mulher e entre a tua semente e a sua semente; esta te ferirá a cabeça, e tu lhe ferirás o calcanhar." — Gênesis 3.15

## 3. Pontes para o Novo Testamento
A promessa feita a Abraão de que todas as famílias da terra seriam abençoadas (Gn 12.3) encontra pleno cumprimento em Jesus Cristo e na missão universal da Igreja. O cordeiro pascal antecipa o sacrifício perfeito do Cordeiro de Deus.

## 4. Perguntas para Reflexão
1. Como a aliança com Abraão ilumina o propósito missionário de Deus hoje?
2. De que maneira a santidade ensinada em Levítico aponta para a graça revelada em Cristo?
3. Separe um momento de oração e agradeça pela fidelidade do Senhor ao longo da história.`,
  },
  {
    id: 'mat-panorama-mod2',
    courseId: 'curso-panorama-biblico',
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
    studyContent: `## 1. Propósito dos Livros Históricos
Os doze livros históricos (de Josué a Ester) demonstram como Deus governa a história humana e cumpre Suas promessas apesar das falhas do Seu povo.

## 2. Principais Períodos
Conquista e divisão da terra (Josué); ciclo dos juízes (Juízes e Rute); monarquia unida sob Saul, Davi e Salomão (1 e 2 Samuel, 1 Reis); reino dividido e exílio (Reis e Crônicas); retorno e reconstrução (Esdras, Neemias e Ester).

> "Tão somente esforça-te e tem muito bom ânimo para teres o cuidado de fazer conforme toda a lei." — Josué 1.7

## 3. A Aliança Davídica
Em 2 Samuel 7, Deus promete estabelecer um reino eterno na linhagem de Davi. Essa promessa sustenta a esperança messiânica em todo o Antigo Testamento e se cumpre definitivamente em Jesus.`,
  },
  {
    id: 'mat-hermeneutica-mod1',
    courseId: 'curso-hermeneutica-biblica',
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
    studyContent: `## 1. O Chamado à Fidelidade Bíblica
O apóstolo Paulo exorta Timóteo a manejar bem a palavra da verdade (2 Tm 2.15). Interpretar a Escritura com cuidado é um ato de reverência a Deus e de responsabilidade para com a Igreja.

## 2. Os Três Passos do Estudo Indutivo
Observação: O que o texto realmente diz? Leia o capítulo inteiro, observe palavras repetidas, conectores e personagens.
Interpretação: O que o texto significou para os primeiros leitores? Considere o contexto histórico, literário e teológico.
Aplicação: Como esta verdade transforma nossa vida e serviço cristão hoje?

> "Procura apresentar-te a Deus aprovado, como obreiro que não tem de que se envergonhar, que maneja bem a palavra da verdade." — 2 Timóteo 2.15

## 3. Regra de Ouro do Contexto
Nunca construa uma doutrina sobre um versículo isolado. Um texto fora do contexto perde seu sentido original e pode ser usado de maneira equivocada.`,
  },
  {
    id: 'mat-teologia-mod1',
    courseId: 'curso-teologia-sistematica',
    courseTitle: 'Fundamentos da Teologia Sistemática e Missões',
    moduleNumber: 1,
    moduleTitle: 'Bibliologia e a autoridade das Escrituras',
    title: 'Caderno Teológico — Inspiração e Suficiência da Bíblia',
    description:
      'Estudo doutrinário sobre revelação geral e especial, inspiração plenária, inerrância e autoridade das Escrituras na vida e missão da Igreja.',
    pages: 14,
    fileSizeLabel: '2,1 MB',
    pdfUrl: '',
    scriptureRef: '2 Timóteo 3.16-17; Romanos 10.15',
    studyContent: `## 1. Revelação Geral e Especial
Deus se dá a conhecer por meio da criação (revelação geral — Salmo 19.1) e de maneira salvadora e clara por meio de Sua Palavra escrita e da pessoa de Jesus Cristo (revelação especial — Hebreus 1.1-2).

## 2. Inspiração e Autoridade
Toda a Escritura é divinamente inspirada (theopneustos — soprada por Deus) e plenamente suficiente para ensinar, repreender, corrigir e instruir em justiça.

> "E como pregarão, se não forem enviados? Como está escrito: Quão formosos são os pés dos que anunciam a paz, dos que anunciam coisas boas!" — Romanos 10.15

## 3. Teologia e Missões
A verdadeira teologia nunca termina apenas em conhecimento intelectual; ela conduz o cristão à adoração mais profunda e ao anúncio compassivo do Evangelho às nações.`,
  },
];

export const SEED_QUIZZES = [
  {
    id: 'quiz-panorama-mod1',
    courseId: 'curso-panorama-biblico',
    courseTitle: 'Panorama Bíblico: de Gênesis a Apocalipse',
    moduleNumber: 1,
    title: 'Autoavaliação — Módulo 1: Pentateuco e Fundamentos',
    description:
      'Verifique sua compreensão sobre os cinco primeiros livros da Bíblia e o início da história da redenção.',
    passingScore: 70,
    active: true,
    questions: [
      {
        id: 'q1',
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
        id: 'q2',
        prompt: 'Qual versículo é tradicionalmente chamado de "protoevangelho" (primeiro anúncio da redenção)?',
        options: ['Êxodo 20.1', 'Gênesis 3.15', 'Salmo 23.1', 'Levítico 19.2'],
        correctIndex: 1,
        explanation:
          'Em Gênesis 3.15, Deus promete que a semente da mulher feriria a cabeça da serpente, apontando para a vitória de Cristo.',
      },
      {
        id: 'q3',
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
        id: 'q4',
        prompt: 'Em qual livro bíblico ocorre a renovação da aliança antes da entrada em Canaã?',
        options: ['Gênesis', 'Êxodo', 'Levítico', 'Deuteronômio'],
        correctIndex: 3,
        explanation:
          'Deuteronômio registra os discursos finais de Moisés renovando a aliança com a nova geração de Israel.',
      },
    ],
  },
  {
    id: 'quiz-hermeneutica-mod1',
    courseId: 'curso-hermeneutica-biblica',
    courseTitle: 'Princípios de Interpretação Bíblica (Hermenêutica)',
    moduleNumber: 1,
    title: 'Autoavaliação — Módulo 1: Leitura Contextualizada',
    description:
      'Avalie os princípios básicos de observação, interpretação e aplicação fiel das Escrituras.',
    passingScore: 70,
    active: true,
    questions: [
      {
        id: 'h1',
        prompt: 'Qual é a sequência correta do método indutivo de estudo bíblico?',
        options: [
          'Aplicação → Observação → Interpretação',
          'Observação → Interpretação → Aplicação',
          'Interpretação → Opinião → Observação',
          'Memorização → Imaginação → Debate',
        ],
        correctIndex: 1,
        explanation:
          'Primeiro observamos o que o texto diz, depois interpretamos o que significava originalmente e por fim aplicamos à nossa vida.',
      },
      {
        id: 'h2',
        prompt: 'Qual texto exorta o obreiro a "manejar bem a palavra da verdade"?',
        options: ['2 Timóteo 2.15', 'Tiago 1.5', 'Filipenses 4.13', 'Romanos 12.2'],
        correctIndex: 0,
        explanation:
          'Em 2 Timóteo 2.15, Paulo destaca o compromisso de interpretar e ensinar a Escritura com exatidão.',
      },
      {
        id: 'h3',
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
    id: 'quiz-teologia-mod1',
    courseId: 'curso-teologia-sistematica',
    courseTitle: 'Fundamentos da Teologia Sistemática e Missões',
    moduleNumber: 1,
    title: 'Autoavaliação — Módulo 1: Bibliologia e Missões',
    description:
      'Avalie seus conhecimentos sobre revelação, inspiração bíblica e vocação missionária (Rm 10.15).',
    passingScore: 70,
    active: true,
    questions: [
      {
        id: 't1',
        prompt: 'Qual passagem bíblica acompanha o emblema oficial da Secretaria de Missões?',
        options: ['Mateus 5.9', 'Romanos 10.15', 'João 3.16', 'Atos 1.8'],
        correctIndex: 1,
        explanation:
          'Romanos 10.15 declara: "Quão formosos são os pés dos que anunciam a paz, dos que anunciam coisas boas!"',
      },
      {
        id: 't2',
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
        id: 't3',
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

export async function runOfficialSeedOnce(
  uid: string,
  displayName: string
): Promise<{ alreadySeeded: boolean }> {
  const metaRef = doc(db, 'meta', 'seedStatus');
  const existingMeta = await getDoc(metaRef);
  if (existingMeta.exists() && existingMeta.data()?.seeded === true) {
    return { alreadySeeded: true };
  }

  const [existingCourses, existingAnns, existingMats, existingQuizzes] =
    await Promise.all([
      Promise.all(SEED_COURSES.map((c) => getDoc(doc(db, 'courses', c.id)))),
      Promise.all(
        SEED_ANNOUNCEMENTS.map((a) => getDoc(doc(db, 'announcements', a.id)))
      ),
      Promise.all(SEED_MATERIALS.map((m) => getDoc(doc(db, 'materials', m.id)))),
      Promise.all(SEED_QUIZZES.map((q) => getDoc(doc(db, 'quizzes', q.id)))),
    ]);

  // Lote 1: cursos e avisos primeiro (viewsCount = 0 na criação)
  const batch1 = writeBatch(db);
  let batch1Count = 0;

  SEED_COURSES.forEach((course, idx) => {
    if (existingCourses[idx].exists()) return;
    batch1.set(doc(db, 'courses', course.id), {
      title: course.title,
      subtitle: course.subtitle,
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
    batch1Count += 1;
  });

  SEED_ANNOUNCEMENTS.forEach((item, idx) => {
    if (existingAnns[idx].exists()) return;
    batch1.set(doc(db, 'announcements', item.id), {
      title: item.title,
      body: item.body,
      category: item.category,
      authorName: (displayName || 'Coordenação — Pr. Alan Brito')
        .trim()
        .slice(0, 120),
      authorId: uid,
      pinned: item.pinned,
      dateLabel: item.dateLabel,
      viewsCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch1Count += 1;
  });

  if (batch1Count > 0) {
    await batch1.commit();
  }

  // Lote 2: materiais (downloadsCount = 0), avaliações e sentinela meta
  const batch2 = writeBatch(db);

  SEED_MATERIALS.forEach((mat, idx) => {
    if (existingMats[idx].exists()) return;
    batch2.set(doc(db, 'materials', mat.id), {
      courseId: mat.courseId,
      courseTitle: mat.courseTitle,
      moduleNumber: mat.moduleNumber,
      moduleTitle: mat.moduleTitle,
      title: mat.title,
      description: mat.description,
      pages: mat.pages,
      fileSizeLabel: mat.fileSizeLabel,
      pdfUrl: mat.pdfUrl,
      studyContent: mat.studyContent,
      scriptureRef: mat.scriptureRef,
      downloadsCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  SEED_QUIZZES.forEach((quiz, idx) => {
    if (existingQuizzes[idx].exists()) return;
    batch2.set(doc(db, 'quizzes', quiz.id), {
      courseId: quiz.courseId,
      courseTitle: quiz.courseTitle,
      moduleNumber: quiz.moduleNumber,
      title: quiz.title,
      description: quiz.description,
      passingScore: quiz.passingScore,
      questions: quiz.questions,
      active: quiz.active,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  batch2.set(metaRef, {
    seeded: true,
    seededBy: uid,
    updatedAt: serverTimestamp(),
  });

  await batch2.commit();
  return { alreadySeeded: false };
}

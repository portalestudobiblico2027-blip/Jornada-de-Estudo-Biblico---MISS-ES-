/**
 * Single source of truth for the Portal Public User Guide (Manual de Instrução de Uso).
 * Strictly covers public portal (ONE PAGE) and Student Area features only.
 */

export interface GuidePortalSection {
  id: string;
  anchor: string;
  chapter: string;
  title: string;
  subtitle: string;
  summary: string;
  steps: string[];
  tip: string;
  portalSectionId?: string;
}

export interface GuideStudentField {
  id: string;
  chapter: string;
  title: string;
  group: 'Aba' | 'Painel da Visão Geral';
  purpose: string;
  howToUse: string[];
  highlight: string;
}

export const GUIDE_META = {
  eyebrow: 'Departamento de Missões · Publicação Oficial',
  title: 'Manual de Instrução de Uso',
  subtitle:
    'Guia prático e objetivo para conhecer, navegar e aproveitar cada recurso da 1ª Jornada de Estudo Bíblico 2027 — no celular, tablet ou computador.',
  edition: 'Edição 2027 · Portal On-line',
  instructor: 'Pr. Alan Brito',
  quote:
    '“Lâmpada para os meus pés é a tua palavra e luz, para o meu caminho.”',
  quoteRef: 'Salmos 119.105',
};

export const GUIDE_PURPOSE = {
  objectiveTitle: 'Principal Objetivo',
  objectiveText:
    'Reunir em um único ambiente on-line — simples, acolhedor e seguro — toda a caminhada de formação bíblica e teológica da 1ª Jornada de Estudo Bíblico 2027, aproximando alunos, membros e interessados do estudo organizado das Escrituras.',
  purposeTitle: 'Finalidade',
  purposeText:
    'Orientar cada participante de forma clara e passo a passo, desde o primeiro acesso à página principal até a inscrição, leitura das apostilas em PDF, acompanhamento dos avisos, envio de dúvidas e realização das avaliações por módulo.',
  benefits: [
    {
      num: '01',
      title: 'Acesso simples e intuitivo',
      desc: 'Navegação clara em português, pensada para atender inclusive quem tem pouca familiaridade com tecnologia.',
    },
    {
      num: '02',
      title: 'Totalmente gratuito',
      desc: 'Participação nos cursos, download de apostilas em PDF e avaliações bíblicas sem custos.',
    },
    {
      num: '03',
      title: 'Estudo no seu ritmo',
      desc: 'Consulte materiais e acompanhe comunicados a qualquer hora pelo celular, tablet ou computador.',
    },
    {
      num: '04',
      title: 'Apoio próximo e acolhedor',
      desc: 'Canal direto de dúvidas com o Pr. Alan Brito e com a equipe do Departamento de Missões.',
    },
    {
      num: '05',
      title: 'Avaliação com feedback bíblico',
      desc: 'Correção imediata com explicações fundamentadas nas Escrituras e histórico de desempenho.',
    },
    {
      num: '06',
      title: 'Segurança e privacidade (LGPD)',
      desc: 'Seus dados pessoais são protegidos conforme a Lei nº 13.709/2018 e vinculados com segurança à sua conta Google.',
    },
  ],
};

export const GUIDE_PORTAL_SECTIONS: GuidePortalSection[] = [
  {
    id: 'projeto',
    anchor: 'cap-projeto',
    chapter: '01',
    title: 'Projeto',
    subtitle: 'Apresentação oficial, visão e dados gerais',
    summary:
      'É a porta de entrada do portal. Apresenta a identidade da 1ª Jornada de Estudo Bíblico 2027, o logotipo oficial da Secretaria de Missões, os dados principais do ciclo e a visão de formação cristã.',
    steps: [
      'Ao abrir o portal, leia a apresentação inicial para entender a proposta e o período da Jornada.',
      'Consulte a faixa logo abaixo da capa para ver rapidamente previsão de início, duração (6 meses), modalidade (on-line), material (apostilas em PDF) e público.',
      'Role até “Visão do Projeto” para conhecer os quatro pilares da plataforma e a apresentação do ministrante, Pr. Alan Brito.',
      'Use o botão dourado “Inscrever-se na Jornada” para ir direto ao formulário ou “Conhecer os cursos” para explorar as turmas.',
    ],
    tip: 'Você pode voltar ao topo a qualquer momento clicando em “Jornada Bíblica 2027” no canto superior esquerdo da barra de menu.',
    portalSectionId: 'projeto',
  },
  {
    id: 'cursos',
    anchor: 'cap-cursos',
    chapter: '02',
    title: 'Cursos',
    subtitle: 'Catálogo bíblico e teológico por nível',
    summary:
      'Reúne todos os cursos oferecidos na Jornada, organizados com filtros práticos para ajudar você a escolher a trilha ideal para o seu momento de estudo.',
    steps: [
      'Use as abas “Todos”, “Básico”, “Intermediário” ou “Avançado” para filtrar os cursos conforme sua experiência.',
      'Observe o indicador visual no canto superior direito de cada card: “ABERTAS” (turma disponível), “ÚLTIMAS VAGAS” (poucos lugares restantes), “LOTADA” (sem vagas), “ENCERRADA” (prazo finalizado) ou “ATIVA” (você já está inscrito).',
      'Confira na barra de ocupação quantas vagas ainda existem, o ministrante, a duração e a previsão de início.',
      'Clique em “Ver objetivos e módulos” para abrir a ementa completa do curso antes de decidir.',
      'Quando escolher sua turma disponível, clique no botão verde “Inscrever-se” — o portal levará você ao formulário já com o curso selecionado.',
    ],
    tip: 'O indicador no topo do card serve apenas para informar a situação das vagas; a inscrição é iniciada exclusivamente no botão verde “Inscrever-se” na base do card.',
    portalSectionId: 'cursos',
  },
  {
    id: 'calendario',
    anchor: 'cap-calendario',
    chapter: '03',
    title: 'Calendário',
    subtitle: 'Planejamento dos seis meses de caminhada bíblica',
    summary:
      'Mostra a organização mês a mês da Jornada (de janeiro a junho de 2027), permitindo que você se planeje com tranquilidade e não perca nenhuma entrega ou avaliação.',
    steps: [
      'Clique em “Calendário” no menu superior para rolar diretamente até o cronograma semestral.',
      'Leia os seis cartões mensais (01 a 06) para saber qual módulo e qual material estarão disponíveis em cada período.',
      'Observe a linha final de cada cartão para identificar a entrega prevista (apostila do módulo, autoavaliação ou avaliação final).',
      'Separe um dia fixo da semana para leitura e anotações com base nesse calendário.',
    ],
    tip: 'Em caso de atualizações de datas ou encontros especiais, a coordenação comunica tudo primeiro no Mural Virtual.',
    portalSectionId: 'calendario',
  },
  {
    id: 'mural',
    anchor: 'cap-mural',
    chapter: '04',
    title: 'Mural',
    subtitle: 'Avisos, comunicados e atualizações oficiais',
    summary:
      'Centraliza todos os recados importantes da coordenação em um só lugar, evitando que informações se percam em conversas ou grupos de mensagens.',
    steps: [
      'Acesse a seção “Mural” pelo menu superior para ver o aviso em destaque e os comunicados recentes.',
      'Identifique o assunto pela categoria: Aviso Geral, Calendário, Material Novo ou Avaliação.',
      'Clique em qualquer aviso para abrir a janela de leitura completa, com todo o texto e a data de publicação.',
      'Ao terminar a leitura, clique em “Fechar” ou no botão “X” no canto superior da janela.',
    ],
    tip: 'Na página principal também há uma prévia da Biblioteca PDF e do Canal de Dúvidas, além da seção “Perguntas frequentes” no final da página.',
    portalSectionId: 'mural',
  },
  {
    id: 'inscricao',
    anchor: 'cap-inscricao',
    chapter: '05',
    title: 'Inscrição',
    subtitle: 'Cadastro rápido e seguro em duas etapas',
    summary:
      'Permite confirmar sua vaga em poucos minutos com segurança total. Ao finalizar, seu acesso à Área do Aluno é liberado imediatamente.',
    steps: [
      'Passo 1 — Identificação: clique em “Entrar com o Google” e escolha a conta que você usará para acessar seus estudos.',
      'Passo 2 — Dados e curso: confirme o curso desejado na lista (cursos lotados ou encerrados ficam sinalizados e desabilitados).',
      'Preencha seu nome completo, um telefone ou WhatsApp válido para contato e, se desejar, o nome da sua igreja ou congregação.',
      'Leia a Política de Privacidade (LGPD) e marque a caixa de concordância para autorizar o uso exclusivamente acadêmico dos seus dados.',
      'Clique em “Confirmar inscrição”. Guarde ou clique em “Copiar” no número de protocolo gerado e toque em “Ir para a Área do Aluno”.',
    ],
    tip: 'Você pode usar sempre o mesmo e-mail Google para consultar suas inscrições e se inscrever em mais de um curso disponível.',
    portalSectionId: 'inscricao',
  },
];

export const GUIDE_STUDENT_FIELDS: GuideStudentField[] = [
  {
    id: 'visao-geral',
    chapter: 'A',
    title: 'Visão Geral',
    group: 'Aba',
    purpose:
      'É a página inicial da Área do Aluno. Ela reúne, em uma única tela organizada, o resumo de toda a sua caminhada de estudos e os principais atalhos do dia a dia.',
    howToUse: [
      'Ao entrar com sua conta Google na Área do Aluno, esta é a primeira aba exibida.',
      'Acompanhe nos indicadores do topo o número de cursos inscritos, dúvidas respondidas, apostilas disponíveis e média nas avaliações.',
      'Logo abaixo, consulte os painéis rápidos de Meus Cursos Inscritos, Últimos Avisos e Progresso nas Avaliações.',
    ],
    highlight: 'Ideal para conferir tudo em poucos segundos sempre que acessar o portal.',
  },
  {
    id: 'meus-cursos',
    chapter: 'B',
    title: 'Meus Cursos Inscritos',
    group: 'Painel da Visão Geral',
    purpose:
      'Lista todos os cursos em que sua conta Google possui inscrição ativa ou registrada, servindo como seu comprovante acadêmico dentro do portal.',
    howToUse: [
      'Confira o nome do curso, o nível, a data/situação da inscrição e o número de protocolo.',
      'Use o botão “Ver apostilas” ou “Biblioteca PDF” para abrir imediatamente os materiais do curso.',
      'Se ainda não tiver inscrição ou quiser entrar em outra turma, clique no atalho “Inscrever-se em um curso”.',
    ],
    highlight: 'Guarde sempre o protocolo exibido no cartão do curso para eventual atendimento.',
  },
  {
    id: 'ultimos-avisos',
    chapter: 'C',
    title: 'Últimos Avisos',
    group: 'Painel da Visão Geral',
    purpose:
      'Exibe os comunicados mais recentes publicados pela coordenação, garantindo que você veja novidades sobre prazos, materiais e avaliações logo ao entrar.',
    howToUse: [
      'Leia o título, a categoria e a data de cada aviso listado no resumo.',
      'Clique no aviso para ler o comunicado completo imediatamente.',
      'Para ver todo o histórico de comunicados e filtrar por tema, clique em “Ver mural completo”.',
    ],
    highlight: 'Confira este quadro toda semana para acompanhar lançamentos de novos PDFs.',
  },
  {
    id: 'progresso-avaliacoes',
    chapter: 'D',
    title: 'Progresso nas Avaliações',
    group: 'Painel da Visão Geral',
    purpose:
      'Mostra de maneira clara como está seu desempenho nos questionários bíblicos concluídos, incentivando a constância nos estudos.',
    howToUse: [
      'Acompanhe a lista das suas tentativas mais recentes com o nome da avaliação, nota obtida e indicação de aprovação.',
      'Observe as barras visuais de aproveitamento para identificar temas que merecem uma breve revisão na apostila.',
      'Clique em “Ir para Avaliações” para responder a um novo questionário ou refazer um estudo.',
    ],
    highlight: 'Cada tentativa fica salva no seu histórico pessoal para acompanhar sua evolução.',
  },
  {
    id: 'biblioteca-pdf',
    chapter: 'E',
    title: 'Biblioteca PDF',
    group: 'Aba',
    purpose:
      'Reúne todas as apostilas e materiais de apoio organizados por curso e módulo, com leitura na tela e download gratuito.',
    howToUse: [
      'Use o seletor de curso ou o campo de busca para localizar rapidamente a apostila desejada.',
      'Veja o número do módulo, quantidade de páginas, tamanho do arquivo e referência bíblica de base.',
      'Clique em “Visualizar” para ler o PDF diretamente dentro do portal, ou em “Baixar PDF” para salvar no celular ou computador e estudar até sem internet.',
    ],
    highlight: 'Você pode baixar os materiais quantas vezes precisar durante toda a Jornada.',
  },
  {
    id: 'mural-aluno',
    chapter: 'F',
    title: 'Mural',
    group: 'Aba',
    purpose:
      'Reúne todos os comunicados oficiais dentro da Área do Aluno, com filtros por assunto para facilitar a consulta a recados antigos e novos.',
    howToUse: [
      'Alterne entre as categorias (Todos, Aviso Geral, Calendário, Material Novo e Avaliação) para encontrar informações específicas.',
      'Dê atenção especial aos comunicados marcados como “Destaque”.',
      'Clique em qualquer item para abrir o texto completo e confirmar os detalhes.',
    ],
    highlight: 'Os avisos lidos ajudam você a acompanhar cada etapa no prazo certo.',
  },
  {
    id: 'duvidas',
    chapter: 'G',
    title: 'Dúvidas',
    group: 'Aba',
    purpose:
      'É o canal direto para conversar com o Pr. Alan Brito e com a coordenação sobre passagens bíblicas, conteúdo das apostilas ou orientações da Jornada.',
    howToUse: [
      'Escolha o curso, informe o módulo (opcional), escreva um assunto breve e descreva sua pergunta com clareza.',
      'Clique em “Enviar dúvida” e acompanhe o andamento na lista logo abaixo: “Pendente”, “Em análise” ou “Respondida”.',
      'Quando estiver “Respondida”, leia a orientação completa logo abaixo da sua pergunta.',
      'Caso precise desistir de uma pergunta ainda “Pendente”, você pode removê-la antes de ser respondida.',
    ],
    highlight: 'O prazo médio de retorno da equipe pedagógica é de até 48 horas.',
  },
  {
    id: 'avaliacoes',
    chapter: 'H',
    title: 'Avaliações',
    group: 'Aba',
    purpose:
      'Permite testar o aprendizado de cada módulo por meio de questionários bíblicos objetivos com correção automática e comentários explicativos.',
    howToUse: [
      'Escolha um questionário ativo da lista e clique para iniciá-lo.',
      'Leia cada pergunta com atenção, selecione a alternativa que considerar correta e revise antes de finalizar.',
      'Clique em “Enviar respostas” para ver imediatamente sua nota, se atingiu a pontuação mínima de aprovação e a explicação bíblica de cada questão.',
      'Consulte a seção de histórico para acompanhar todas as suas tentativas anteriores.',
    ],
    highlight: 'Use os comentários das respostas como revisão extra junto à apostila em PDF.',
  },
];

export const GUIDE_CHECKLIST = [
  'Acesse o portal e conheça a proposta na seção Projeto.',
  'Explore os Cursos, verifique o indicador no topo do card e escolha sua turma.',
  'Consulte o Calendário semestral para planejar seu ritmo de leitura.',
  'Faça sua Inscrição com a conta Google, aceite a LGPD e guarde seu protocolo.',
  'Entre na Área do Aluno para ler e baixar as apostilas na Biblioteca PDF.',
  'Acompanhe o Mural, envie Dúvidas quando precisar e realize as Avaliações.',
];

export const GUIDE_TIPS = [
  {
    title: 'No celular, tablet ou computador',
    text: 'O portal funciona diretamente no navegador, sem precisar instalar aplicativos. Basta abrir o endereço oficial em qualquer aparelho com internet.',
  },
  {
    title: 'Sempre use a mesma conta Google',
    text: 'Suas inscrições, dúvidas e notas ficam vinculadas ao e-mail Google usado no cadastro. Entrar com a mesma conta garante acesso imediato ao seu histórico.',
  },
  {
    title: 'Privacidade garantida (LGPD)',
    text: 'Seus dados pessoais são tratados exclusivamente para fins acadêmicos da Jornada, conforme a Lei nº 13.709/2018. Você pode revisar o termo no rodapé em “Privacidade e LGPD”.',
  },
];

export const GUIDE_INSTRUCTOR_CITATION = {
  eyebrow: 'Citação Especial · Idealização e Ministração',
  title: 'Sobre o Idealizador e Instrutor',
  name: 'Pr. Alan Brito',
  role: 'Idealizador e Instrutor · 1ª Jornada de Estudo Bíblico 2027',
  department: 'Departamento de Missões · Secretaria de Missões',
  epigraph:
    '“Procura apresentar-te a Deus aprovado, como obreiro que não tem de que se envergonhar, que maneja bem a palavra da verdade.”',
  epigraphRef: '2 Timóteo 2.15',
  paragraphs: [
    'A 1ª Jornada de Estudo Bíblico 2027 nasce da visão ministerial e da dedicação constante do Pr. Alan Brito ao ensino evangélico fiel, acessível e centrado nas Escrituras Sagradas. Como idealizador e instrutor do projeto, estruturou cada etapa desta caminhada para servir à Igreja e aproximar alunos, membros e interessados da Palavra de Deus de forma organizada, clara e acolhedora.',
    'Ao longo de sua atuação no ensino cristão, seu ministério tem sido marcado pela fidelidade bíblica, pela didática objetiva e pelo cuidado genuíno com a edificação espiritual de cada participante. Essa dedicação se reflete no preparo cuidadoso das apostilas em PDF, na organização semestral dos módulos e no acompanhamento próximo às dúvidas e ao progresso de cada aluno.',
    'Que a 1ª Jornada de Estudo Bíblico 2027 permaneça sendo instrumento de fé, conhecimento bíblico e serviço cristão — fortalecendo vidas e contribuindo para o avanço da obra missionária com responsabilidade, amor e verdade.',
  ],
  pillars: [
    {
      num: '01',
      title: 'Fidelidade às Escrituras',
      desc: 'Ensino bíblico e teológico comprometido com a autoridade e a pureza da Palavra de Deus.',
    },
    {
      num: '02',
      title: 'Didática clara e acolhedora',
      desc: 'Conteúdos organizados com linguagem acessível para alunos de diferentes níveis e trajetórias.',
    },
    {
      num: '03',
      title: 'Dedicação ao ensino evangélico',
      desc: 'Formação voltada à vida diária, à maturidade espiritual, à edificação da Igreja e à missão.',
    },
  ],
  closingNote:
    'Com gratidão e reconhecimento pela dedicação contínua ao ensino evangélico e à edificação da Igreja de Cristo.',
  signatureTitle: 'Pr. Alan Brito',
  signatureSubtitle: 'Idealizador e Instrutor · 1ª Jornada de Estudo Bíblico 2027',
  signatureFooter: 'Departamento de Missões · Edição Oficial 2027',
};


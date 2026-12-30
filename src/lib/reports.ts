import { jsPDF } from 'jspdf';
import { OFFICIAL_HD_LOGO_PATH } from './siteConfig';
import type {
  Course,
  Doubt,
  QuizAttempt,
  Registration,
  SiteConfig,
  StudyMaterial,
  Announcement,
} from '../types';

export type ReportKind =
  | 'geral'
  | 'inscricoes'
  | 'cursos_calendario'
  | 'duvidas_avaliacoes';

export interface CustomPdfOptions {
  reportKind: ReportKind;
  title: string;
  subtitle: string;
  authorName: string;
  orientation: 'portrait' | 'landscape';
  includeMetrics: boolean;
  includeCourses: boolean;
  includeCalendar: boolean;
  includeRegistrations: boolean;
  includeDoubts: boolean;
  includeQuizzes: boolean;
}

export interface ReportDataset {
  siteConfig: SiteConfig;
  courses: Course[];
  registrations: Registration[];
  announcements: Announcement[];
  materials: StudyMaterial[];
  doubts: Doubt[];
  attempts: QuizAttempt[];
}

function escapeXml(raw: string): string {
  return String(raw)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

// Neutralize spreadsheet formula injection (=, +, -, @, tab, cr)
function sanitizeExcelCell(raw: string): string {
  const s = String(raw ?? '');
  if (/^[=+\-@\t\r]/.test(s)) {
    return `'${s}`;
  }
  return s;
}

function buildWorksheetXml(
  sheetName: string,
  title: string,
  subtitle: string,
  headers: string[],
  rows: string[][],
  colWidths: number[]
): string {
  const safeName = escapeXml(sheetName.slice(0, 31).replace(/[\\/?*[\]:]/g, ' '));
  const colDefs = colWidths
    .map((w) => `<Column ss:Width="${Math.max(70, Math.min(380, w))}"/>`)
    .join('');

  const headerCells = headers
    .map(
      (h) =>
        `<Cell ss:StyleID="Header"><Data ss:Type="String">${escapeXml(
          sanitizeExcelCell(h)
        )}</Data></Cell>`
    )
    .join('');

  const dataRows = rows
    .map((row, rIdx) => {
      const styleId = rIdx % 2 === 1 ? 'RowAlt' : 'Row';
      const cells = row
        .map(
          (cell) =>
            `<Cell ss:StyleID="${styleId}"><Data ss:Type="String">${escapeXml(
              sanitizeExcelCell(cell)
            )}</Data></Cell>`
        )
        .join('');
      return `<Row ss:AutoFitHeight="1">${cells}</Row>`;
    })
    .join('');

  const mergeSpan = Math.max(0, headers.length - 1);

  return `
  <Worksheet ss:Name="${safeName}">
    <Table>
      ${colDefs}
      <Row ss:Height="24">
        <Cell ss:MergeAcross="${mergeSpan}" ss:StyleID="Title">
          <Data ss:Type="String">${escapeXml(sanitizeExcelCell(title))}</Data>
        </Cell>
      </Row>
      <Row ss:Height="18">
        <Cell ss:MergeAcross="${mergeSpan}" ss:StyleID="Subtitle">
          <Data ss:Type="String">${escapeXml(sanitizeExcelCell(subtitle))}</Data>
        </Cell>
      </Row>
      <Row ss:Height="8"/>
      <Row ss:Height="22">${headerCells}</Row>
      ${dataRows}
    </Table>
  </Worksheet>`;
}

function triggerXlsDownload(worksheetsXml: string, fileName: string): void {
  const workbook = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
  xmlns:o="urn:schemas-microsoft-com:office:office"
  xmlns:x="urn:schemas-microsoft-com:office:excel"
  xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"
  xmlns:html="http://www.w3.org/TR/REC-html40">
  <Styles>
    <Style ss:ID="Default" ss:Name="Normal">
      <Font ss:FontName="Calibri" ss:Size="10" ss:Color="#17201B"/>
      <Alignment ss:Vertical="Center" ss:WrapText="1"/>
    </Style>
    <Style ss:ID="Title">
      <Font ss:FontName="Calibri" ss:Size="14" ss:Bold="1" ss:Color="#0E281C"/>
      <Alignment ss:Vertical="Center"/>
    </Style>
    <Style ss:ID="Subtitle">
      <Font ss:FontName="Calibri" ss:Size="10" ss:Italic="1" ss:Color="#66736C"/>
      <Alignment ss:Vertical="Center"/>
    </Style>
    <Style ss:ID="Header">
      <Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Color="#FFFFFF"/>
      <Interior ss:Color="#1B5E3C" ss:Pattern="Solid"/>
      <Alignment ss:Vertical="Center" ss:WrapText="1"/>
      <Borders>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#0E281C"/>
      </Borders>
    </Style>
    <Style ss:ID="Row">
      <Font ss:FontName="Calibri" ss:Size="10" ss:Color="#17201B"/>
      <Alignment ss:Vertical="Center" ss:WrapText="1"/>
      <Borders>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E3E0D8"/>
      </Borders>
    </Style>
    <Style ss:ID="RowAlt">
      <Font ss:FontName="Calibri" ss:Size="10" ss:Color="#17201B"/>
      <Interior ss:Color="#F6F5F1" ss:Pattern="Solid"/>
      <Alignment ss:Vertical="Center" ss:WrapText="1"/>
      <Borders>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E3E0D8"/>
      </Borders>
    </Style>
  </Styles>
  ${worksheetsXml}
</Workbook>`;

  const blob = new Blob([workbook], {
    type: 'application/vnd.ms-excel;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName.endsWith('.xls') ? fileName : `${fileName}.xls`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1200);
}

function formatNowPtBr(): string {
  return new Date().toLocaleString('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  });
}

function dateFileStamp(): string {
  return new Date().toISOString().slice(0, 10);
}

export function exportReportToXls(
  kind: ReportKind,
  dataset: ReportDataset,
  customTitle?: string,
  authorName?: string
): void {
  const issued = `Emitido em ${formatNowPtBr()} · Responsável: ${
    authorName?.trim() || 'Coordenação — Pr. Alan Brito'
  }`;
  const mainTitle =
    customTitle?.trim() || '1ª Jornada de Estudo Bíblico 2027 — Relatório';

  const sheets: string[] = [];

  if (kind === 'geral') {
    const confirmed = dataset.registrations.filter(
      (r) => r.status === 'Confirmada'
    ).length;
    const activeStudents = new Set(
      dataset.registrations
        .filter((r) => r.status === 'Confirmada')
        .map((r) => r.userId)
    ).size;
    const answeredDoubts = dataset.doubts.filter(
      (d) => d.status === 'Respondida'
    ).length;
    const totalDownloads = dataset.materials.reduce(
      (acc, m) => acc + (m.downloadsCount || 0),
      0
    );
    const totalViews = dataset.announcements.reduce(
      (acc, a) => acc + (a.viewsCount || 0),
      0
    );
    const avgScore =
      dataset.attempts.length > 0
        ? Math.round(
            dataset.attempts.reduce((acc, a) => acc + a.score, 0) /
              dataset.attempts.length
          )
        : 0;

    sheets.push(
      buildWorksheetXml(
        'Resumo Geral',
        mainTitle,
        issued,
        ['Indicador', 'Valor', 'Observação'],
        [
          ['Projeto', dataset.siteConfig.hero.title, dataset.siteConfig.hero.instructorName],
          ['Inscrições confirmadas', String(confirmed), `Total registradas: ${dataset.registrations.length}`],
          ['Alunos ativos', String(activeStudents), 'Participantes únicos confirmados'],
          ['Cursos cadastrados', String(dataset.courses.length), 'Catálogo ativo na plataforma'],
          ['Etapas no calendário', String(dataset.siteConfig.calendarSection.slots.length), 'Cronograma semestral'],
          ['Downloads de apostilas PDF', String(totalDownloads), `${dataset.materials.length} materiais publicados`],
          ['Visualizações do mural', String(totalViews), `${dataset.announcements.length} comunicados ativos`],
          ['Dúvidas respondidas', `${answeredDoubts}/${dataset.doubts.length}`, 'Canal de dúvidas do aluno'],
          ['Tentativas de avaliações', String(dataset.attempts.length), `Média geral: ${dataset.attempts.length ? `${avgScore}%` : '—'}`],
        ],
        [190, 140, 240]
      )
    );
  }

  if (kind === 'geral' || kind === 'inscricoes') {
    sheets.push(
      buildWorksheetXml(
        'Inscricoes',
        kind === 'inscricoes' ? mainTitle : 'Inscrições e Alunos',
        issued,
        [
          'Protocolo',
          'Nome Completo',
          'E-mail',
          'Telefone / WhatsApp',
          'Congregação / Igreja',
          'Curso',
          'Status',
          'Aceite LGPD',
          'Data',
        ],
        dataset.registrations.map((r) => [
          r.protocol,
          r.fullName,
          r.email,
          r.phone,
          r.church || 'Não informada',
          r.courseTitle,
          r.status,
          r.lgpdAccepted ? 'Sim' : 'Não',
          r.createdAt?.toDate
            ? r.createdAt.toDate().toLocaleDateString('pt-BR')
            : '—',
        ]),
        [110, 180, 180, 120, 150, 200, 95, 80, 95]
      )
    );
  }

  if (kind === 'geral' || kind === 'cursos_calendario') {
    sheets.push(
      buildWorksheetXml(
        'Cursos',
        'Catálogo de Cursos 2027',
        issued,
        ['Curso', 'Nível', 'Ministração', 'Duração (meses)', 'Início', 'Inscritos', 'Vagas', 'Status'],
        dataset.courses.map((c) => [
          c.title,
          c.level,
          c.instructor,
          String(c.durationMonths),
          c.startDate,
          String(c.enrolledCount),
          String(c.capacity),
          c.status,
        ]),
        [240, 95, 130, 95, 100, 75, 75, 90]
      )
    );

    sheets.push(
      buildWorksheetXml(
        'Calendario',
        'Calendário Semestral',
        issued,
        ['Etapa', 'Mês', 'Título', 'Descrição', 'Entrega Prevista'],
        dataset.siteConfig.calendarSection.slots.map((s) => [
          s.num,
          s.month,
          s.title,
          s.desc,
          s.deliverable,
        ]),
        [65, 90, 180, 290, 150]
      )
    );
  }

  if (kind === 'geral' || kind === 'duvidas_avaliacoes') {
    sheets.push(
      buildWorksheetXml(
        'Duvidas',
        'Dúvidas dos Alunos',
        issued,
        ['Aluno', 'Curso', 'Assunto', 'Pergunta', 'Status', 'Resposta', 'Respondido por'],
        dataset.doubts.map((d) => [
          d.studentName,
          d.courseTitle,
          d.subject,
          d.question,
          d.status,
          d.answer || '—',
          d.answeredBy || '—',
        ]),
        [135, 170, 145, 230, 90, 230, 120]
      )
    );

    sheets.push(
      buildWorksheetXml(
        'Avaliacoes',
        'Resultados de Avaliações Bíblicas',
        issued,
        ['Aluno', 'Curso', 'Avaliação', 'Acertos', 'Nota (%)', 'Resultado'],
        dataset.attempts.map((a) => [
          a.studentName,
          a.courseTitle,
          a.quizTitle,
          `${a.correctCount}/${a.totalQuestions}`,
          `${a.score}%`,
          a.passed ? 'Aprovado' : 'Em revisão',
        ]),
        [145, 185, 210, 80, 75, 95]
      )
    );
  }

  triggerXlsDownload(
    sheets.join('\n'),
    `relatorio-${kind}-jornada-2027-${dateFileStamp()}.xls`
  );
}

async function loadTransparentLogoDataUrl(): Promise<string | null> {
  try {
    const res = await fetch(OFFICIAL_HD_LOGO_PATH);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () =>
        resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function buildCustomPdfReport(
  options: CustomPdfOptions,
  dataset: ReportDataset
): Promise<jsPDF> {
  const pdf = new jsPDF({
    orientation: options.orientation,
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  let y = 0;

  // Header band
  pdf.setFillColor(14, 40, 28);
  pdf.rect(0, 0, pageWidth, 28, 'F');
  pdf.setFillColor(212, 169, 78);
  pdf.rect(0, 28, pageWidth, 1.4, 'F');

  const logoData = await loadTransparentLogoDataUrl();
  let textStartX = margin;
  if (logoData) {
    try {
      pdf.addImage(logoData, 'PNG', margin, 4, 20, 20);
      textStartX = margin + 25;
    } catch {
      textStartX = margin;
    }
  }

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8);
  pdf.setTextColor(229, 193, 112);
  pdf.text(
    'DEPARTAMENTO DE MISSÕES  •  1ª JORNADA DE ESTUDO BÍBLICO 2027',
    textStartX,
    10
  );

  pdf.setFont('times', 'bold');
  pdf.setFontSize(16);
  pdf.setTextColor(255, 255, 255);
  const titleLines = pdf.splitTextToSize(
    options.title.trim() || 'Relatório Oficial da Jornada 2027',
    pageWidth - textStartX - margin
  );
  pdf.text(titleLines[0] || 'Relatório Oficial', textStartX, 17.5);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);
  pdf.setTextColor(216, 227, 220);
  pdf.text(
    `Emitido em ${formatNowPtBr()}  •  Responsável: ${
      options.authorName.trim() || 'Pr. Alan Brito'
    }`,
    textStartX,
    23.5
  );

  y = 36;

  if (options.subtitle.trim()) {
    pdf.setFont('helvetica', 'italic');
    pdf.setFontSize(9.5);
    pdf.setTextColor(70, 83, 76);
    const subLines = pdf.splitTextToSize(options.subtitle.trim(), contentWidth);
    pdf.text(subLines, margin, y);
    y += subLines.length * 4.6 + 5;
  }

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 16) {
      pdf.addPage();
      pdf.setFillColor(14, 40, 28);
      pdf.rect(0, 0, pageWidth, 4, 'F');
      y = 14;
    }
  };

  const drawSectionHeading = (heading: string) => {
    ensureSpace(14);
    pdf.setFont('times', 'bold');
    pdf.setFontSize(12.5);
    pdf.setTextColor(27, 94, 60);
    pdf.text(heading, margin, y);
    y += 1.5;
    pdf.setDrawColor(212, 169, 78);
    pdf.setLineWidth(0.5);
    pdf.line(margin, y, margin + 28, y);
    y += 6;
  };

  const drawTable = (headers: string[], rows: string[][], ratios: number[]) => {
    const colWidths = ratios.map((r) => r * contentWidth);
    const drawHeaderRow = () => {
      pdf.setFillColor(27, 94, 60);
      pdf.rect(margin, y, contentWidth, 7, 'F');
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(7.5);
      pdf.setTextColor(255, 255, 255);
      let x = margin;
      headers.forEach((h, i) => {
        pdf.text(h, x + 2, y + 4.6, { maxWidth: colWidths[i] - 3 });
        x += colWidths[i];
      });
      y += 7;
    };

    ensureSpace(16);
    drawHeaderRow();

    if (rows.length === 0) {
      pdf.setFont('helvetica', 'italic');
      pdf.setFontSize(8);
      pdf.setTextColor(102, 115, 108);
      pdf.text('Nenhum registro encontrado nesta seção.', margin + 2, y + 5);
      y += 9;
      return;
    }

    rows.forEach((row, rIdx) => {
      const cellLines = row.map((cell, i) =>
        pdf.splitTextToSize(String(cell || '—'), Math.max(10, colWidths[i] - 3))
      );
      const maxLines = Math.max(1, ...cellLines.map((l) => l.length));
      const rowHeight = Math.max(6.2, maxLines * 3.8 + 2.4);

      if (y + rowHeight > pageHeight - 16) {
        pdf.addPage();
        pdf.setFillColor(14, 40, 28);
        pdf.rect(0, 0, pageWidth, 4, 'F');
        y = 14;
        drawHeaderRow();
      }

      if (rIdx % 2 === 1) {
        pdf.setFillColor(246, 245, 241);
        pdf.rect(margin, y, contentWidth, rowHeight, 'F');
      }

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7.5);
      pdf.setTextColor(23, 32, 27);
      let x = margin;
      cellLines.forEach((lines, i) => {
        pdf.text(lines, x + 2, y + 4);
        x += colWidths[i];
      });

      pdf.setDrawColor(227, 224, 216);
      pdf.setLineWidth(0.2);
      pdf.line(margin, y + rowHeight, pageWidth - margin, y + rowHeight);
      y += rowHeight;
    });

    y += 6;
  };

  if (options.includeMetrics) {
    drawSectionHeading('Indicadores Gerais');
    const confirmed = dataset.registrations.filter(
      (r) => r.status === 'Confirmada'
    ).length;
    const activeStudents = new Set(
      dataset.registrations
        .filter((r) => r.status === 'Confirmada')
        .map((r) => r.userId)
    ).size;
    const answeredDoubts = dataset.doubts.filter(
      (d) => d.status === 'Respondida'
    ).length;
    const totalDownloads = dataset.materials.reduce(
      (acc, m) => acc + (m.downloadsCount || 0),
      0
    );
    const avgScore =
      dataset.attempts.length > 0
        ? `${Math.round(
            dataset.attempts.reduce((acc, a) => acc + a.score, 0) /
              dataset.attempts.length
          )}%`
        : '—';

    const kpis = [
      { label: 'Inscrições confirmadas', value: String(confirmed) },
      { label: 'Alunos ativos', value: String(activeStudents) },
      { label: 'Cursos no catálogo', value: String(dataset.courses.length) },
      { label: 'Downloads de PDFs', value: String(totalDownloads) },
      {
        label: 'Dúvidas respondidas',
        value: `${answeredDoubts}/${dataset.doubts.length}`,
      },
      { label: 'Média nas avaliações', value: avgScore },
    ];

    const cols = options.orientation === 'landscape' ? 6 : 3;
    const gap = 3;
    const boxW = (contentWidth - gap * (cols - 1)) / cols;
    const boxH = 16;

    kpis.forEach((k, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      if (col === 0 && row > 0) y += boxH + gap;
      ensureSpace(boxH + 4);
      const bx = margin + col * (boxW + gap);
      pdf.setFillColor(246, 245, 241);
      pdf.setDrawColor(227, 224, 216);
      pdf.roundedRect(bx, y, boxW, boxH, 1.5, 1.5, 'FD');
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7);
      pdf.setTextColor(102, 115, 108);
      pdf.text(k.label, bx + 3, y + 5.2, { maxWidth: boxW - 5 });
      pdf.setFont('times', 'bold');
      pdf.setFontSize(13);
      pdf.setTextColor(27, 94, 60);
      pdf.text(k.value, bx + 3, y + 12.2);
    });
    y += boxH + 8;
  }

  if (options.includeCourses) {
    drawSectionHeading('Catálogo de Cursos');
    drawTable(
      ['Curso', 'Nível', 'Ministração', 'Início', 'Inscritos', 'Status'],
      dataset.courses.map((c) => [
        c.title,
        c.level,
        c.instructor,
        c.startDate,
        `${c.enrolledCount}/${c.capacity}`,
        c.status,
      ]),
      [0.34, 0.13, 0.17, 0.13, 0.11, 0.12]
    );
  }

  if (options.includeCalendar) {
    drawSectionHeading('Calendário Semestral');
    drawTable(
      ['Etapa', 'Mês', 'Título', 'Descrição', 'Entrega Prevista'],
      dataset.siteConfig.calendarSection.slots.map((s) => [
        s.num,
        s.month,
        s.title,
        s.desc,
        s.deliverable,
      ]),
      [0.08, 0.12, 0.24, 0.38, 0.18]
    );
  }

  if (options.includeRegistrations) {
    drawSectionHeading('Inscrições e Alunos');
    drawTable(
      ['Protocolo', 'Aluno', 'Contato', 'Curso', 'Status'],
      dataset.registrations.map((r) => [
        r.protocol,
        `${r.fullName}${r.church ? `\n(${r.church})` : ''}`,
        `${r.email}\n${r.phone}`,
        r.courseTitle,
        r.status,
      ]),
      [0.15, 0.24, 0.24, 0.26, 0.11]
    );
  }

  if (options.includeDoubts) {
    drawSectionHeading('Dúvidas dos Alunos');
    drawTable(
      ['Aluno', 'Assunto', 'Pergunta', 'Status', 'Resposta'],
      dataset.doubts.map((d) => [
        d.studentName,
        d.subject,
        d.question,
        d.status,
        d.answer || 'Pendente',
      ]),
      [0.16, 0.17, 0.28, 0.11, 0.28]
    );
  }

  if (options.includeQuizzes) {
    drawSectionHeading('Desempenho nas Avaliações Bíblicas');
    drawTable(
      ['Aluno', 'Avaliação', 'Acertos', 'Nota', 'Situação'],
      dataset.attempts.map((a) => [
        a.studentName,
        a.quizTitle,
        `${a.correctCount}/${a.totalQuestions}`,
        `${a.score}%`,
        a.passed ? 'Aprovado' : 'Em revisão',
      ]),
      [0.2, 0.42, 0.12, 0.1, 0.16]
    );
  }

  // Footer with page numbers
  const totalPages = pdf.getNumberOfPages();
  for (let i = 1; i <= totalPages; i += 1) {
    pdf.setPage(i);
    pdf.setDrawColor(227, 224, 216);
    pdf.setLineWidth(0.25);
    pdf.line(margin, pageHeight - 10, pageWidth - margin, pageHeight - 10);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.5);
    pdf.setTextColor(102, 115, 108);
    pdf.text(
      'Secretaria de Missões (Rm 10.15)  •  1ª Jornada de Estudo Bíblico 2027',
      margin,
      pageHeight - 6
    );
    pdf.text(`Página ${i} de ${totalPages}`, pageWidth - margin, pageHeight - 6, {
      align: 'right',
    });
  }

  return pdf;
}

export async function downloadCustomPdfReport(
  options: CustomPdfOptions,
  dataset: ReportDataset
): Promise<void> {
  const pdf = await buildCustomPdfReport(options, dataset);
  pdf.save(
    `relatorio-${options.reportKind}-jornada-2027-${dateFileStamp()}.pdf`
  );
}

export async function createCustomPdfPreviewUrl(
  options: CustomPdfOptions,
  dataset: ReportDataset
): Promise<string> {
  const pdf = await buildCustomPdfReport(options, dataset);
  const blob = pdf.output('blob');
  return URL.createObjectURL(blob);
}

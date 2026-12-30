import { jsPDF } from 'jspdf';
import manualCover3d from '../assets/images/manual_cover_3d_1798608341693.jpg';
import {
  GUIDE_CHECKLIST,
  GUIDE_INSTRUCTOR_CITATION,
  GUIDE_META,
  GUIDE_PORTAL_SECTIONS,
  GUIDE_PURPOSE,
  GUIDE_STUDENT_FIELDS,
  GUIDE_TIPS,
} from './guideContent';
import {
  isSafeManualPdfUrl,
  OFFICIAL_HD_LOGO_PATH,
  resolveAssetUrl,
} from './siteConfig';

export interface GuidePdfOptions {
  instructorName?: string;
  instructorDept?: string;
  logoUrl?: string;
  customPdfUrl?: string;
  customPdfFileName?: string;
}

function triggerAnchorDownload(href: string, filename: string, external = false): void {
  const anchor = document.createElement('a');
  anchor.href = href;
  if (external) {
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
  } else {
    anchor.download = filename;
  }
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}

/**
 * Downloads the custom PDF uploaded/configured by the administrator in
 * "Como Funciona". If none is set, generates and downloads the built-in
 * illustrated Manual PDF automatically.
 */
export async function downloadCustomOrDefaultGuidePdf(
  options?: GuidePdfOptions
): Promise<'custom' | 'default'> {
  const safeUrl = isSafeManualPdfUrl(options?.customPdfUrl);
  const safeName =
    (options?.customPdfFileName || '').trim() ||
    'manual-de-uso-jornada-biblica-2027.pdf';

  if (safeUrl) {
    if (safeUrl.startsWith('data:application/pdf;base64,')) {
      const base64 = safeUrl.slice('data:application/pdf;base64,'.length);
      const binary = atob(base64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: 'application/pdf' });
      const blobUrl = URL.createObjectURL(blob);
      triggerAnchorDownload(blobUrl, safeName);
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 2000);
      return 'custom';
    }

    try {
      const res = await fetch(safeUrl);
      if (res.ok) {
        const blob = await res.blob();
        const blobUrl = URL.createObjectURL(blob);
        triggerAnchorDownload(blobUrl, safeName);
        window.setTimeout(() => URL.revokeObjectURL(blobUrl), 2000);
        return 'custom';
      }
    } catch {
      // External host may block CORS fetch — open via safe anchor
    }
    triggerAnchorDownload(safeUrl, safeName, true);
    return 'custom';
  }

  await downloadPortalGuidePdf(options);
  return 'default';
}

const COLOR_DARK: [number, number, number] = [14, 40, 28]; // #0E281C
const COLOR_MISSION: [number, number, number] = [27, 94, 60]; // #1B5E3C
const COLOR_GOLD: [number, number, number] = [212, 169, 78]; // #D4A94E
const COLOR_GOLD_DARK: [number, number, number] = [154, 111, 28]; // #9A6F1C
const COLOR_INK: [number, number, number] = [23, 32, 27]; // #17201B
const COLOR_MUTED: [number, number, number] = [70, 83, 76]; // #46534C
const COLOR_LINE: [number, number, number] = [227, 224, 216]; // #E3E0D8
const COLOR_CREAM: [number, number, number] = [250, 249, 246]; // #FAF9F6

async function fetchAsDataUrl(src: string): Promise<string | null> {
  try {
    const res = await fetch(src);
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

export async function downloadPortalGuidePdf(
  options?: GuidePdfOptions
): Promise<void> {
  const instructorName =
    options?.instructorName?.trim() || GUIDE_INSTRUCTOR_CITATION.name;
  const instructorDept =
    options?.instructorDept?.trim() || GUIDE_INSTRUCTOR_CITATION.department;
  const logoSource = options?.logoUrl
    ? resolveAssetUrl(options.logoUrl)
    : OFFICIAL_HD_LOGO_PATH;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = 210;
  const pageH = 297;
  const margin = 16;
  const contentW = pageW - margin * 2;

  const [coverDataUrl, logoDataUrl] = await Promise.all([
    fetchAsDataUrl(manualCover3d),
    fetchAsDataUrl(logoSource),
  ]);

  // ─── Page 1: Luxury Editorial 3D Cover ───
  doc.setFillColor(...COLOR_DARK);
  doc.rect(0, 0, pageW, pageH, 'F');

  // Subtle gold outer framing rule
  doc.setDrawColor(...COLOR_GOLD);
  doc.setLineWidth(0.45);
  doc.rect(10, 10, pageW - 20, pageH - 20);
  doc.setLineWidth(0.2);
  doc.rect(12, 12, pageW - 24, pageH - 24);

  if (logoDataUrl) {
    try {
      doc.addImage(logoDataUrl, 'PNG', pageW / 2 - 15, 22, 30, 30);
    } catch {
      // Ignore logo decode error
    }
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLOR_GOLD);
  doc.text('DEPARTAMENTO DE MISSÕES  ·  GUIA OFICIAL DO PARTICIPANTE', pageW / 2, 60, {
    align: 'center',
  });

  doc.setFont('times', 'bold');
  doc.setFontSize(26);
  doc.setTextColor(250, 249, 246);
  doc.text('MANUAL DE INSTRUÇÃO', pageW / 2, 74, { align: 'center' });
  doc.text('DE USO DO PORTAL', pageW / 2, 84, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(216, 227, 220);
  doc.text('1ª Jornada de Estudo Bíblico 2027', pageW / 2, 95, {
    align: 'center',
  });

  if (coverDataUrl) {
    try {
      doc.addImage(coverDataUrl, 'JPEG', pageW / 2 - 52, 106, 104, 138);
      doc.setDrawColor(...COLOR_GOLD);
      doc.setLineWidth(0.35);
      doc.rect(pageW / 2 - 52, 106, 104, 138);
    } catch {
      // Continue gracefully without cover image
    }
  }

  doc.setFont('times', 'italic');
  doc.setFontSize(10.5);
  doc.setTextColor(250, 249, 246);
  doc.text(GUIDE_META.quote, pageW / 2, 256, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLOR_GOLD);
  doc.text(`${GUIDE_META.quoteRef}  ·  Idealização e ministração: ${instructorName}`, pageW / 2, 263, {
    align: 'center',
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(199, 212, 204);
  doc.text('Portal On-line  ·  Edição 2027', pageW / 2, 274, { align: 'center' });

  // ─── Interior Page Helper ───
  let y = 26;

  const paintHeader = (sectionLabel: string) => {
    doc.setFillColor(...COLOR_CREAM);
    doc.rect(0, 0, pageW, pageH, 'F');
    doc.setFillColor(...COLOR_DARK);
    doc.rect(0, 0, pageW, 14, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...COLOR_GOLD);
    doc.text('1ª JORNADA DE ESTUDO BÍBLICO 2027  ·  MANUAL DE INSTRUÇÃO DE USO', margin, 9);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(216, 227, 220);
    doc.text(sectionLabel, pageW - margin, 9, { align: 'right' });
    y = 26;
  };

  const startNewPage = (label: string) => {
    doc.addPage();
    paintHeader(label);
  };

  const ensureSpace = (neededMm: number, label: string) => {
    if (y + neededMm > pageH - 20) {
      startNewPage(label);
    }
  };

  const drawTitle = (kicker: string, title: string) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...COLOR_GOLD_DARK);
    doc.text(kicker.toUpperCase(), margin, y);
    y += 6.5;
    doc.setFont('times', 'bold');
    doc.setFontSize(17);
    doc.setTextColor(...COLOR_INK);
    doc.text(title, margin, y);
    y += 4;
    doc.setDrawColor(...COLOR_LINE);
    doc.setLineWidth(0.35);
    doc.line(margin, y, pageW - margin, y);
    y += 7;
  };

  const drawParagraph = (text: string, size = 9.8, color: [number, number, number] = COLOR_MUTED, gapAfter = 4) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(size);
    doc.setTextColor(...color);
    const lines = doc.splitTextToSize(text, contentW) as string[];
    doc.text(lines, margin, y);
    y += lines.length * (size * 0.45) + gapAfter;
  };

  // ─── Page 2: Objetivo, Finalidade e Benefícios ───
  startNewPage('Apresentação');
  drawTitle('Apresentação do Portal', 'Objetivo, finalidade e benefícios');

  doc.setFont('times', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...COLOR_MISSION);
  doc.text(GUIDE_PURPOSE.objectiveTitle, margin, y);
  y += 5;
  drawParagraph(GUIDE_PURPOSE.objectiveText, 10, COLOR_INK, 6);

  doc.setFont('times', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...COLOR_MISSION);
  doc.text(GUIDE_PURPOSE.purposeTitle, margin, y);
  y += 5;
  drawParagraph(GUIDE_PURPOSE.purposeText, 10, COLOR_INK, 8);

  doc.setFont('times', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...COLOR_INK);
  doc.text('Principais benefícios para o aluno', margin, y);
  y += 6;

  for (const b of GUIDE_PURPOSE.benefits) {
    ensureSpace(16, 'Apresentação');
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(...COLOR_LINE);
    doc.setLineWidth(0.25);
    doc.roundedRect(margin, y - 3.5, contentW, 14, 1.8, 1.8, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...COLOR_GOLD_DARK);
    doc.text(b.num, margin + 4, y + 2);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...COLOR_INK);
    doc.text(b.title, margin + 12, y + 2);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(...COLOR_MUTED);
    const descLines = doc.splitTextToSize(b.desc, contentW - 16) as string[];
    doc.text(descLines[0] || '', margin + 12, y + 7);
    y += 17;
  }

  // Checklist summary box
  ensureSpace(50, 'Apresentação');
  y += 4;
  doc.setFont('times', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...COLOR_INK);
  doc.text('Roteiro rápido para começar (6 passos)', margin, y);
  y += 6;
  GUIDE_CHECKLIST.forEach((item, idx) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...COLOR_MISSION);
    doc.text(`${idx + 1}.`, margin + 1, y);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.2);
    doc.setTextColor(...COLOR_INK);
    const lines = doc.splitTextToSize(item, contentW - 8) as string[];
    doc.text(lines, margin + 7, y);
    y += lines.length * 4.4 + 2.2;
  });

  // ─── Chapters 01–05: Seções da Página Principal (ONE PAGE) ───
  startNewPage('Seções do Portal');
  drawTitle('Parte 1 · Página Principal (ONE PAGE)', 'Como usar cada seção do portal');

  for (const sec of GUIDE_PORTAL_SECTIONS) {
    ensureSpace(58, 'Seções do Portal');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...COLOR_GOLD_DARK);
    doc.text(`${sec.chapter}  ·  ${sec.subtitle.toUpperCase()}`, margin, y);
    y += 5.5;

    doc.setFont('times', 'bold');
    doc.setFontSize(13.5);
    doc.setTextColor(...COLOR_MISSION);
    doc.text(sec.title, margin, y);
    y += 5.5;

    drawParagraph(sec.summary, 9.4, COLOR_INK, 3);

    for (const st of sec.steps) {
      const lines = doc.splitTextToSize(`•  ${st}`, contentW - 4) as string[];
      ensureSpace(lines.length * 4.3 + 2, 'Seções do Portal');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(...COLOR_MUTED);
      doc.text(lines, margin + 2, y);
      y += lines.length * 4.15 + 1.2;
    }

    const tipLines = doc.splitTextToSize(`Dica: ${sec.tip}`, contentW - 8) as string[];
    ensureSpace(tipLines.length * 4 + 8, 'Seções do Portal');
    doc.setFillColor(236, 244, 239);
    doc.roundedRect(margin, y + 1, contentW, tipLines.length * 4.1 + 5, 1.5, 1.5, 'F');
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.6);
    doc.setTextColor(...COLOR_MISSION);
    doc.text(tipLines, margin + 4, y + 5.2);
    y += tipLines.length * 4.1 + 10;

    doc.setDrawColor(...COLOR_LINE);
    doc.setLineWidth(0.2);
    doc.line(margin, y - 3, pageW - margin, y - 3);
    y += 3;
  }

  // ─── Part 2: Área do Aluno (todos os 8 campos) ───
  startNewPage('Área do Aluno');
  drawTitle('Parte 2 · Ambiente Exclusivo do Participante', 'Como usar cada campo da Área do Aluno');
  drawParagraph(
    'Para acessar a Área do Aluno, clique no botão “Área do Aluno” no canto superior direito do portal e entre com a mesma conta Google usada na sua inscrição.',
    9.5,
    COLOR_INK,
    5
  );

  for (const field of GUIDE_STUDENT_FIELDS) {
    ensureSpace(46, 'Área do Aluno');
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(...COLOR_LINE);
    doc.setLineWidth(0.25);

    const purposeLines = doc.splitTextToSize(field.purpose, contentW - 10) as string[];
    const stepLineArrays = field.howToUse.map(
      (s) => doc.splitTextToSize(`•  ${s}`, contentW - 12) as string[]
    );
    const totalStepLines = stepLineArrays.reduce((acc, arr) => acc + arr.length, 0);
    const cardH = 16 + purposeLines.length * 4 + totalStepLines * 4 + 8;
    ensureSpace(cardH + 4, 'Área do Aluno');

    doc.roundedRect(margin, y, contentW, cardH, 2, 2, 'FD');
    let cy = y + 6.5;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...COLOR_GOLD_DARK);
    doc.text(`${field.group.toUpperCase()}`, margin + 5, cy);
    cy += 5;

    doc.setFont('times', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...COLOR_MISSION);
    doc.text(field.title, margin + 5, cy);
    cy += 5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...COLOR_INK);
    doc.text(purposeLines, margin + 5, cy);
    cy += purposeLines.length * 4 + 2;

    doc.setFontSize(8.8);
    doc.setTextColor(...COLOR_MUTED);
    for (const lines of stepLineArrays) {
      doc.text(lines, margin + 6, cy);
      cy += lines.length * 3.95 + 0.8;
    }

    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.3);
    doc.setTextColor(...COLOR_GOLD_DARK);
    doc.text(`Destaque: ${field.highlight}`, margin + 5, cy + 2.2);

    y += cardH + 5;
  }

  // ─── Tips & Privacy ───
  ensureSpace(58, 'Dicas e Privacidade');
  y += 3;
  doc.setFont('times', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(...COLOR_INK);
  doc.text('Dicas práticas e proteção de dados (LGPD)', margin, y);
  y += 6;
  for (const t of GUIDE_TIPS) {
    ensureSpace(18, 'Dicas e Privacidade');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...COLOR_MISSION);
    doc.text(t.title, margin, y);
    y += 4.5;
    drawParagraph(t.text, 9, COLOR_MUTED, 4);
  }

  // ─── Final Dedicated Page: Citação sobre o Idealizador e Instrutor ───
  doc.addPage();
  doc.setFillColor(...COLOR_CREAM);
  doc.rect(0, 0, pageW, pageH, 'F');

  // Double ceremonial framing rule
  doc.setDrawColor(...COLOR_DARK);
  doc.setLineWidth(0.75);
  doc.rect(10, 10, pageW - 20, pageH - 20);
  doc.setDrawColor(...COLOR_GOLD);
  doc.setLineWidth(0.35);
  doc.rect(12.5, 12.5, pageW - 25, pageH - 25);

  // Deep emerald header banner inside the frame
  doc.setFillColor(...COLOR_DARK);
  doc.rect(12.5, 12.5, pageW - 25, 58, 'F');
  doc.setDrawColor(...COLOR_GOLD);
  doc.setLineWidth(0.9);
  doc.line(12.5, 70.5, pageW - 12.5, 70.5);

  if (logoDataUrl) {
    try {
      doc.addImage(logoDataUrl, 'PNG', pageW / 2 - 11, 18, 22, 22);
    } catch {
      // Continue gracefully without logo
    }
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(...COLOR_GOLD);
  doc.text(GUIDE_INSTRUCTOR_CITATION.eyebrow.toUpperCase(), pageW / 2, 47, {
    align: 'center',
  });

  doc.setFont('times', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(250, 249, 246);
  doc.text(GUIDE_INSTRUCTOR_CITATION.title, pageW / 2, 56, {
    align: 'center',
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.8);
  doc.setTextColor(216, 227, 220);
  doc.text(`${instructorName}  ·  ${instructorDept}`, pageW / 2, 64, {
    align: 'center',
  });

  let ty = 84;
  const innerX = 22;
  const innerW = pageW - innerX * 2;

  // Epigraph quote card
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(...COLOR_LINE);
  doc.setLineWidth(0.3);
  doc.roundedRect(innerX, ty, innerW, 25, 2, 2, 'FD');
  doc.setFillColor(...COLOR_GOLD);
  doc.rect(innerX, ty, 2.2, 25, 'F');

  doc.setFont('times', 'italic');
  doc.setFontSize(10.5);
  doc.setTextColor(...COLOR_DARK);
  const epiLines = doc.splitTextToSize(
    GUIDE_INSTRUCTOR_CITATION.epigraph,
    innerW - 14
  ) as string[];
  doc.text(epiLines, pageW / 2, ty + 8.5, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...COLOR_GOLD_DARK);
  doc.text(GUIDE_INSTRUCTOR_CITATION.epigraphRef.toUpperCase(), pageW / 2, ty + 20, {
    align: 'center',
  });

  ty += 37;

  // Tribute paragraphs
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.1);
  doc.setTextColor(...COLOR_INK);
  for (const para of GUIDE_INSTRUCTOR_CITATION.paragraphs) {
    const resolvedPara = para.replaceAll(GUIDE_INSTRUCTOR_CITATION.name, instructorName);
    const pLines = doc.splitTextToSize(resolvedPara, innerW) as string[];
    doc.text(pLines, innerX, ty);
    ty += pLines.length * 5.15 + 5.5;
  }

  ty += 5;

  // Three pillars of dedication
  const colGap = 4;
  const colW = (innerW - colGap * 2) / 3;
  const pillarH = 34;
  GUIDE_INSTRUCTOR_CITATION.pillars.forEach((pil, idx) => {
    const px = innerX + idx * (colW + colGap);
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(...COLOR_GOLD);
    doc.setLineWidth(0.3);
    doc.roundedRect(px, ty, colW, pillarH, 1.8, 1.8, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...COLOR_GOLD_DARK);
    doc.text(pil.num, px + 4, ty + 6.5);

    doc.setFont('times', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...COLOR_DARK);
    const titleLines = doc.splitTextToSize(pil.title, colW - 8) as string[];
    doc.text(titleLines, px + 4, ty + 12);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.9);
    doc.setTextColor(...COLOR_MUTED);
    const descStart = ty + 12 + titleLines.length * 4 + 1;
    const descLines = doc.splitTextToSize(pil.desc, colW - 8) as string[];
    doc.text(descLines, px + 4, descStart);
  });

  // Closing gratitude & signature block
  const sigY = 232;
  doc.setDrawColor(...COLOR_GOLD);
  doc.setLineWidth(0.4);
  doc.line(innerX + 18, sigY, pageW - innerX - 18, sigY);

  doc.setFont('times', 'italic');
  doc.setFontSize(9.5);
  doc.setTextColor(...COLOR_MUTED);
  const noteLines = doc.splitTextToSize(
    GUIDE_INSTRUCTOR_CITATION.closingNote,
    innerW - 16
  ) as string[];
  doc.text(noteLines, pageW / 2, sigY + 7, { align: 'center' });

  doc.setDrawColor(...COLOR_DARK);
  doc.setLineWidth(0.35);
  doc.line(pageW / 2 - 34, sigY + 23, pageW / 2 + 34, sigY + 23);

  doc.setFont('times', 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(...COLOR_DARK);
  doc.text(instructorName, pageW / 2, sigY + 30, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.setTextColor(...COLOR_MISSION);
  doc.text(GUIDE_INSTRUCTOR_CITATION.signatureSubtitle, pageW / 2, sigY + 35.5, {
    align: 'center',
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(...COLOR_MUTED);
  doc.text(`${instructorDept}  ·  Edição Oficial 2027`, pageW / 2, sigY + 41, {
    align: 'center',
  });

  // Footer page numbering on interior pages (except cover & ceremonial closing page)
  const totalPages = doc.getNumberOfPages();
  for (let p = 2; p <= totalPages - 1; p += 1) {
    doc.setPage(p);
    doc.setDrawColor(...COLOR_LINE);
    doc.setLineWidth(0.25);
    doc.line(margin, pageH - 13, pageW - margin, pageH - 13);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...COLOR_MUTED);
    doc.text(
      `Departamento de Missões  ·  Idealização e ministração: ${instructorName}`,
      margin,
      pageH - 8.5
    );
    doc.text(`Página ${p} de ${totalPages}`, pageW - margin, pageH - 8.5, {
      align: 'right',
    });
  }

  doc.save('manual-de-uso-jornada-biblica-2027.pdf');
}

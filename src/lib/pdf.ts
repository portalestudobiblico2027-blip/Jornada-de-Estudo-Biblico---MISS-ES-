import { jsPDF } from 'jspdf';
import type { StudyMaterial } from '../types';

function slugifyFileName(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

export function buildMaterialPdfDocument(material: StudyMaterial): jsPDF {
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 20;
  const contentWidth = pageWidth - margin * 2;
  let y = 22;

  // Institutional top band
  pdf.setFillColor(27, 94, 60);
  pdf.rect(0, 0, pageWidth, 12, 'F');
  pdf.setFillColor(154, 111, 28);
  pdf.rect(0, 12, pageWidth, 1.2, 'F');

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9);
  pdf.setTextColor(255, 255, 255);
  pdf.text(
    '1ª JORNADA DE ESTUDO BÍBLICO 2027  •  DEPARTAMENTO DE MISSÕES',
    margin,
    7.8
  );

  // Meta eyebrow
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);
  pdf.setTextColor(102, 115, 108);
  pdf.text(
    `${material.courseTitle}  •  Módulo ${material.moduleNumber}: ${material.moduleTitle}`,
    margin,
    y + 4
  );
  y += 12;

  // Title
  pdf.setFont('times', 'bold');
  pdf.setFontSize(22);
  pdf.setTextColor(23, 32, 27);
  const titleLines = pdf.splitTextToSize(material.title, contentWidth);
  pdf.text(titleLines, margin, y);
  y += titleLines.length * 8.5 + 3;

  // Scripture reference line
  if (material.scriptureRef) {
    pdf.setFont('times', 'italic');
    pdf.setFontSize(11);
    pdf.setTextColor(27, 94, 60);
    pdf.text(`Texto-base: ${material.scriptureRef}`, margin, y);
    y += 7;
  }

  // Hairline rule
  pdf.setDrawColor(205, 200, 188);
  pdf.setLineWidth(0.35);
  pdf.line(margin, y, pageWidth - margin, y);
  y += 8;

  // Description summary
  if (material.description) {
    pdf.setFont('helvetica', 'italic');
    pdf.setFontSize(10.5);
    pdf.setTextColor(70, 83, 76);
    const descLines = pdf.splitTextToSize(material.description, contentWidth);
    pdf.text(descLines, margin, y);
    y += descLines.length * 5.2 + 6;
  }

  // Body content
  const rawContent =
    material.studyContent && material.studyContent.trim().length > 0
      ? material.studyContent
      : 'Material oficial de estudo da 1ª Jornada de Estudo Bíblico 2027. Utilize este guia durante suas leituras devocionais e responda ao questionário do módulo na Área do Aluno.';

  const paragraphs = rawContent.split(/\n{2,}/);

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 22) {
      pdf.addPage();
      pdf.setFillColor(27, 94, 60);
      pdf.rect(0, 0, pageWidth, 4, 'F');
      y = 20;
    }
  };

  paragraphs.forEach((rawParagraph) => {
    const p = rawParagraph.trim();
    if (!p) return;

    if (p.startsWith('## ') || /^\d+\.\s+[A-ZÁÉÍÓÚÂÊÔÃÕÇ]/.test(p)) {
      const headingText = p.replace(/^##\s+/, '');
      ensureSpace(14);
      y += 3;
      pdf.setFont('times', 'bold');
      pdf.setFontSize(13.5);
      pdf.setTextColor(27, 94, 60);
      const lines = pdf.splitTextToSize(headingText, contentWidth);
      pdf.text(lines, margin, y);
      y += lines.length * 6 + 3;
      return;
    }

    if (p.startsWith('> ')) {
      const quoteText = p.replace(/^>\s+/, '');
      const lines = pdf.splitTextToSize(quoteText, contentWidth - 10);
      const boxHeight = lines.length * 5.2 + 6;
      ensureSpace(boxHeight + 4);
      pdf.setFillColor(242, 240, 234);
      pdf.rect(margin, y - 3.5, contentWidth, boxHeight, 'F');
      pdf.setFont('times', 'italic');
      pdf.setFontSize(10.5);
      pdf.setTextColor(23, 32, 27);
      pdf.text(lines, margin + 5, y + 1.5);
      y += boxHeight + 4;
      return;
    }

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(10.5);
    pdf.setTextColor(40, 50, 44);
    const lines = pdf.splitTextToSize(p, contentWidth);
    ensureSpace(lines.length * 5.2 + 4);
    pdf.text(lines, margin, y);
    y += lines.length * 5.2 + 4;
  });

  // Footer on every page
  const totalPages = pdf.getNumberOfPages();
  for (let i = 1; i <= totalPages; i += 1) {
    pdf.setPage(i);
    pdf.setDrawColor(227, 224, 216);
    pdf.setLineWidth(0.3);
    pdf.line(margin, pageHeight - 14, pageWidth - margin, pageHeight - 14);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.5);
    pdf.setTextColor(102, 115, 108);
    pdf.text(
      'Idealização e ministração: Pr. Alan Brito  •  Secretaria de Missões (Rm 10.15)',
      margin,
      pageHeight - 9
    );
    pdf.text(`Página ${i} de ${totalPages}`, pageWidth - margin, pageHeight - 9, {
      align: 'right',
    });
  }

  return pdf;
}

export function downloadMaterialPdf(material: StudyMaterial): void {
  if (material.pdfUrl && material.pdfUrl.trim().startsWith('http')) {
    const link = document.createElement('a');
    link.href = material.pdfUrl.trim();
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.download = `${slugifyFileName(material.title) || 'apostila-jornada-2027'}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    return;
  }

  const pdf = buildMaterialPdfDocument(material);
  pdf.save(`${slugifyFileName(material.title) || 'apostila-jornada-2027'}.pdf`);
}

export function createMaterialPdfBlobUrl(material: StudyMaterial): string {
  const pdf = buildMaterialPdfDocument(material);
  const blob = pdf.output('blob');
  return URL.createObjectURL(blob);
}

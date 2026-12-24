import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import { jsPDF } from 'jspdf';
import type { ParsedResumeData } from '../db/schema.ts';

function triggerDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function safeFileSlug(name: string): string {
  return (name || 'resume')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'resume';
}

export async function downloadResumeAsDocx(
  resume: ParsedResumeData,
  template: 'classic' | 'modern',
): Promise<void> {
  const accentHex = template === 'modern' ? '0F766E' : '0F172A';
  const children: Paragraph[] = [
    new Paragraph({
      children: [
        new TextRun({
          text: resume.fullName,
          bold: true,
          size: 36,
          color: accentHex,
        }),
      ],
      spacing: { after: 60 },
    }),
  ];

  if (resume.headline) {
    children.push(
      new Paragraph({
        children: [new TextRun({ text: resume.headline, size: 22, color: '475569' })],
        spacing: { after: 80 },
      }),
    );
  }

  const contactParts = [resume.email, resume.phone, resume.location, resume.linkedin, resume.portfolio].filter(Boolean);
  if (contactParts.length) {
    children.push(
      new Paragraph({
        children: [new TextRun({ text: contactParts.join('  |  '), size: 18, color: '475569' })],
        spacing: { after: 200 },
      }),
    );
  }

  const addSectionTitle = (title: string) => {
    children.push(
      new Paragraph({
        text: title.toUpperCase(),
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 200, after: 80 },
      }),
    );
  };

  if (resume.summary.trim()) {
    addSectionTitle('Summary');
    children.push(
      new Paragraph({
        children: [new TextRun({ text: resume.summary, size: 20 })],
        spacing: { after: 120 },
      }),
    );
  }

  if (resume.skills.length) {
    addSectionTitle('Skills');
    children.push(
      new Paragraph({
        children: [new TextRun({ text: resume.skills.join(' · '), size: 20 })],
        spacing: { after: 120 },
      }),
    );
  }

  if (resume.experience.length) {
    addSectionTitle('Experience');
    for (const exp of resume.experience) {
      children.push(
        new Paragraph({
          children: [
            new TextRun({ text: `${exp.role} — ${exp.company}`, bold: true, size: 21 }),
            new TextRun({
              text: `   ${[exp.location, exp.dates].filter(Boolean).join(' · ')}`,
              size: 18,
              color: '64748B',
            }),
          ],
          spacing: { before: 100, after: 40 },
        }),
      );
      for (const bullet of exp.bullets) {
        children.push(
          new Paragraph({
            bullet: { level: 0 },
            children: [new TextRun({ text: bullet, size: 20 })],
            spacing: { after: 40 },
          }),
        );
      }
    }
  }

  if (resume.projects.length) {
    addSectionTitle('Projects');
    for (const proj of resume.projects) {
      children.push(
        new Paragraph({
          children: [
            new TextRun({ text: proj.name, bold: true, size: 21 }),
            ...(proj.stack ? [new TextRun({ text: `  [${proj.stack}]`, size: 18, color: '0F766E' })] : []),
          ],
          spacing: { before: 80, after: 30 },
        }),
      );
      if (proj.description) {
        children.push(
          new Paragraph({
            children: [new TextRun({ text: proj.description, size: 20 })],
            spacing: { after: 60 },
          }),
        );
      }
    }
  }

  if (resume.education.length) {
    addSectionTitle('Education');
    for (const edu of resume.education) {
      children.push(
        new Paragraph({
          children: [
            new TextRun({ text: edu.degree, bold: true, size: 20 }),
            new TextRun({
              text: ` — ${[edu.institution, edu.year, edu.details].filter(Boolean).join(' · ')}`,
              size: 20,
              color: '475569',
            }),
          ],
          spacing: { after: 60 },
        }),
      );
    }
  }

  const doc = new Document({
    sections: [{ properties: {}, children }],
  });
  const blob = await Packer.toBlob(doc);
  triggerDownload(blob, `${safeFileSlug(resume.fullName)}-hiresmart-${template}.docx`);
}

export function downloadResumeAsPdf(
  resume: ParsedResumeData,
  template: 'classic' | 'modern',
): void {
  const pdf = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 48;
  const maxWidth = pageWidth - margin * 2;
  let y = 56;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - margin) {
      pdf.addPage();
      y = 52;
    }
  };

  const accent = template === 'modern' ? [15, 118, 110] : [15, 23, 42];

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(22);
  pdf.setTextColor(accent[0], accent[1], accent[2]);
  pdf.text(resume.fullName, margin, y);
  y += 18;

  if (resume.headline) {
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(11);
    pdf.setTextColor(71, 85, 105);
    pdf.text(resume.headline, margin, y);
    y += 15;
  }

  const contact = [resume.email, resume.phone, resume.location, resume.linkedin, resume.portfolio]
    .filter(Boolean)
    .join('  |  ');
  if (contact) {
    pdf.setFontSize(9);
    pdf.setTextColor(100, 116, 139);
    const contactLines = pdf.splitTextToSize(contact, maxWidth);
    pdf.text(contactLines, margin, y);
    y += contactLines.length * 12 + 8;
  }

  pdf.setDrawColor(accent[0], accent[1], accent[2]);
  pdf.setLineWidth(template === 'modern' ? 1.5 : 0.75);
  pdf.line(margin, y, pageWidth - margin, y);
  y += 18;

  const writeHeading = (text: string) => {
    ensureSpace(32);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    pdf.setTextColor(accent[0], accent[1], accent[2]);
    pdf.text(text.toUpperCase(), margin, y);
    y += 5;
    pdf.setDrawColor(226, 232, 240);
    pdf.setLineWidth(0.5);
    pdf.line(margin, y, pageWidth - margin, y);
    y += 13;
  };

  if (resume.summary.trim()) {
    writeHeading('Summary');
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(10);
    pdf.setTextColor(15, 23, 42);
    const lines = pdf.splitTextToSize(resume.summary, maxWidth);
    ensureSpace(lines.length * 14);
    pdf.text(lines, margin, y);
    y += lines.length * 14 + 12;
  }

  if (resume.skills.length) {
    writeHeading('Skills');
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9.5);
    pdf.setTextColor(30, 41, 59);
    const lines = pdf.splitTextToSize(resume.skills.join('  ·  '), maxWidth);
    ensureSpace(lines.length * 14);
    pdf.text(lines, margin, y);
    y += lines.length * 14 + 12;
  }

  if (resume.experience.length) {
    writeHeading('Experience');
    for (const exp of resume.experience) {
      ensureSpace(36);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(10.5);
      pdf.setTextColor(15, 23, 42);
      pdf.text(`${exp.role} — ${exp.company}`, margin, y);
      const rightText = [exp.location, exp.dates].filter(Boolean).join(' · ');
      if (rightText) {
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(9);
        pdf.setTextColor(100, 116, 139);
        pdf.text(rightText, pageWidth - margin, y, { align: 'right' });
      }
      y += 14;
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9.5);
      pdf.setTextColor(30, 41, 59);
      for (const bullet of exp.bullets) {
        const lines = pdf.splitTextToSize(`•  ${bullet}`, maxWidth - 10);
        ensureSpace(lines.length * 13 + 4);
        pdf.text(lines, margin + 8, y);
        y += lines.length * 13 + 2;
      }
      y += 8;
    }
  }

  if (resume.projects.length) {
    writeHeading('Projects');
    for (const proj of resume.projects) {
      ensureSpace(32);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(10);
      pdf.setTextColor(15, 23, 42);
      pdf.text(proj.stack ? `${proj.name}  [${proj.stack}]` : proj.name, margin, y);
      y += 13;
      if (proj.description) {
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(9.5);
        pdf.setTextColor(51, 65, 85);
        const lines = pdf.splitTextToSize(proj.description, maxWidth);
        ensureSpace(lines.length * 13);
        pdf.text(lines, margin, y);
        y += lines.length * 13 + 8;
      }
    }
  }

  if (resume.education.length) {
    writeHeading('Education');
    for (const edu of resume.education) {
      ensureSpace(24);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(10);
      pdf.setTextColor(15, 23, 42);
      pdf.text(edu.degree, margin, y);
      y += 13;
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9.5);
      pdf.setTextColor(71, 85, 105);
      pdf.text([edu.institution, edu.year, edu.details].filter(Boolean).join(' · '), margin, y);
      y += 16;
    }
  }

  pdf.save(`${safeFileSlug(resume.fullName)}-hiresmart-${template}.pdf`);
}

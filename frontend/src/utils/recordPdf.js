// Builds the practical record as a real PDF with jsPDF (selectable text, small file).
// jsPDF's built-in fonts cannot draw Kannada or Devanagari (they need a text-shaping engine), so this is used for ENGLISH
// records. For Kannada and Hindi the Records page uses the browser's Print / Save as PDF, which draws those scripts correctly.

// Characters outside the PDF standard font (WinAnsi) are replaced by readable text.
const MAP = {
  '\u03A9': 'ohm', '\u2126': 'ohm', '∠': 'angle ', 'π': 'pi', '⁺': '+', '⁻': '-', '₂': '2', '₃': '3', '→': '->', '←': '<-', '≈': '~', '−': '-', '–': '-', '—': '-',
  '‘': "'", '’': "'", '“': '"', '”': '"', '…': '...', '≤': '<=', '≥': '>=', '√': 'sqrt', '∝': '~', '✓': 'yes', 'θ': 'theta', 'λ': 'lambda', 'Δ': 'delta ', '⁰': '0', '¹': '1',
};
export function pdfSafe(text) {
  return String(text ?? '').replace(/[^\x00-\xff]/g, (ch) => (ch in MAP ? MAP[ch] : '?'));
}

const L = { objective: 'Objective', introduction: 'Introduction', equipment: 'Required equipment', procedure: 'Procedure', observations: 'Observations', calculations: 'Calculations', result: 'Result', conclusion: 'Conclusion' };

export async function buildRecordPdf(record) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const W = 210; const H = 297; const M = 18; const CW = W - 2 * M;
  const LH = 5; // line height
  let y = M;

  const ensure = (h) => { if (y + h > H - M - 8) { doc.addPage(); y = M; } };
  const lines = (text, width = CW, size = 10) => { doc.setFontSize(size); return doc.splitTextToSize(pdfSafe(text), width); };
  const para = (text, { size = 10, bold = false, indent = 0, gap = 2 } = {}) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    for (const ln of lines(text, CW - indent, size)) { ensure(LH); doc.text(ln, M + indent, y); y += LH; }
    y += gap;
  };
  const heading = (n, text) => {
    ensure(14);
    y += 2;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(29, 78, 216);
    doc.text(`${n}. ${text}`, M, y);
    doc.setDrawColor(191, 219, 254); doc.line(M, y + 1.5, W - M, y + 1.5);
    doc.setTextColor(30, 41, 59);
    y += 7;
  };

  const s = record.sections || {};
  const info = record.studentInfo || {};

  // ---- title block ----
  doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(100, 116, 139);
  doc.text('PRACTICAL RECORD', M, y); y += 6;
  doc.setTextColor(15, 23, 42); doc.setFontSize(18);
  for (const ln of lines(record.title, CW, 18)) { doc.text(ln, M, y); y += 8; }
  doc.setTextColor(30, 41, 59);
  y += 1;

  // ---- student details ----
  const when = record.performedOn ? new Date(record.performedOn).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '-';
  const details = [
    ['Name', info.name || '-'], ['Class', info.grade ? `${info.grade}${info.section || ''}` : '-'],
    ['School', info.school || '-'], ['Date performed', when],
  ];
  doc.setFontSize(10);
  details.forEach(([k, v], i) => {
    const col = i % 2; const row = Math.floor(i / 2);
    const x = M + col * (CW / 2);
    doc.setFont('helvetica', 'bold'); doc.text(`${k}:`, x, y + row * 6);
    doc.setFont('helvetica', 'normal'); doc.text(lines(v, CW / 2 - 30)[0] || '-', x + 28, y + row * 6);
  });
  y += 12 + 2;
  doc.setDrawColor(203, 213, 225); doc.line(M, y, W - M, y); y += 3;

  // ---- sections ----
  heading(1, L.objective); para(s.objective || '-');
  heading(2, L.introduction); para(s.introduction || '-');
  heading(3, L.equipment);
  (s.equipment || []).forEach((e) => para(`-  ${e}`, { indent: 2, gap: 0.5 }));
  if (!(s.equipment || []).length) para('-');
  y += 1.5;
  heading(4, L.procedure);
  (s.procedure || []).forEach((p, i) => para(`${i + 1}.  ${p}`, { indent: 2, gap: 1 }));
  if (!(s.procedure || []).length) para('-');

  heading(5, L.observations);
  const cols = [{ t: 'No.', w: 12 }, { t: 'Observation', w: 92 }, { t: 'Value', w: 44 }, { t: 'Unit', w: CW - 148 }];
  const drawRow = (cells, header) => {
    const wrapped = cells.map((c, i) => lines(c, cols[i].w - 4, 9));
    const h = Math.max(...wrapped.map((w) => w.length)) * 4.4 + 3.2;
    ensure(h);
    let x = M;
    if (header) { doc.setFillColor(241, 245, 249); doc.rect(M, y, CW, h, 'F'); }
    doc.setFont('helvetica', header ? 'bold' : 'normal'); doc.setFontSize(9);
    cols.forEach((c, i) => {
      doc.setDrawColor(203, 213, 225); doc.rect(x, y, c.w, h);
      wrapped[i].forEach((ln, j) => doc.text(ln, x + 2, y + 4.6 + j * 4.4));
      x += c.w;
    });
    y += h;
  };
  drawRow(cols.map((c) => c.t), true);
  (s.observations || []).forEach((o, i) => drawRow([String(i + 1), o.label, o.value, o.unit || ''], false));
  if (!(s.observations || []).length) para('No observations recorded.');
  y += 3;

  heading(6, L.calculations); para(s.calculations || '-');
  heading(7, L.result); para(s.result || '-');
  heading(8, L.conclusion); para(s.conclusion || '-');

  if (record.teacherReview && (record.teacherReview.comment || record.teacherReview.marks != null)) {
    heading(9, 'Teacher feedback');
    if (record.teacherReview.marks != null) para(`Marks: ${record.teacherReview.marks}`, { bold: true });
    if (record.teacherReview.comment) para(record.teacherReview.comment);
  }

  // ---- signatures and page numbers ----
  ensure(26);
  y += 12;
  doc.setDrawColor(100, 116, 139);
  doc.line(M, y, M + 60, y); doc.line(W - M - 60, y, W - M, y);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9);
  doc.text('Student signature', M, y + 5); doc.text('Teacher signature', W - M - 60, y + 5);

  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    doc.setFontSize(8); doc.setTextColor(148, 163, 184);
    doc.text('Generated by Virtual Lab for Learning Science', M, H - 9);
    doc.text(`Page ${p} of ${pages}`, W - M, H - 9, { align: 'right' });
  }
  return doc;
}

export const recordFileName = (record) => `${(record.title || 'practical-record').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'practical-record'}.pdf`;

export async function downloadRecordPdf(record) {
  const doc = await buildRecordPdf(record);
  doc.save(recordFileName(record));
  return doc;
}

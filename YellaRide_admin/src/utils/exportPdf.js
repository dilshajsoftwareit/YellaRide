// Pure zero-dependency PDF 1.4 Report Generator for YellaRide Dashboard
// Produces standards-compliant, multi-page, styled .pdf files downloaded directly in the browser.

const PAGE_PORTRAIT = { width: 595, height: 842 };
const PAGE_LANDSCAPE = { width: 842, height: 595 };

// Sanitize Unicode characters to clean PDF WinAnsi/ASCII so built-in Helvetica renders crisply everywhere
function sanitizePdfText(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/₹/g, 'Rs. ')
    .replace(/→/g, ' -> ')
    .replace(/←/g, ' <- ')
    .replace(/[–—]/g, '-')
    .replace(/·/g, ' | ')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/…/g, '...')
    .replace(/✓|✔/g, 'Yes')
    .replace(/✕|✖/g, 'No')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function pdfEscape(text) {
  return sanitizePdfText(text)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

// Approximate Helvetica text width in points for clean fitting & truncation
function estimateWidth(text, fontSize, isBold = false) {
  const factor = isBold ? 0.56 : 0.52;
  return sanitizePdfText(text).length * fontSize * factor;
}

function fitText(text, maxWidth, fontSize, isBold = false) {
  const clean = sanitizePdfText(text);
  if (!clean) return '';
  if (estimateWidth(clean, fontSize, isBold) <= maxWidth) return clean;
  const avgChar = fontSize * (isBold ? 0.56 : 0.52);
  const maxChars = Math.max(3, Math.floor((maxWidth - avgChar * 3) / avgChar));
  return `${clean.slice(0, maxChars).trimEnd()}...`;
}

function rgb(r, g, b) {
  return `${(r / 255).toFixed(3)} ${(g / 255).toFixed(3)} ${(b / 255).toFixed(3)}`;
}

class PdfDocBuilder {
  constructor(landscape = false) {
    const dims = landscape ? PAGE_LANDSCAPE : PAGE_PORTRAIT;
    this.width = dims.width;
    this.height = dims.height;
    this.margin = 36;
    this.contentWidth = this.width - this.margin * 2;
    this.pages = [];
    this.current = [];
    this.y = this.height - this.margin;
    this.newPage();
  }

  newPage() {
    this.current = [];
    this.pages.push(this.current);
    this.y = this.height - this.margin;
  }

  rect(x, yTop, w, h, fillColor, strokeColor = null, lineWidth = 0.6) {
    const yBottom = yTop - h;
    if (fillColor) {
      this.current.push(`${rgb(...fillColor)} rg`);
      this.current.push(`${x.toFixed(2)} ${yBottom.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
    }
    if (strokeColor) {
      this.current.push(`${lineWidth.toFixed(2)} w ${rgb(...strokeColor)} RG`);
      this.current.push(`${x.toFixed(2)} ${yBottom.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`);
    }
  }

  line(x1, y1, x2, y2, strokeColor, lineWidth = 0.6) {
    this.current.push(
      `${lineWidth.toFixed(2)} w ${rgb(...strokeColor)} RG ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`
    );
  }

  text(str, x, y, fontSize = 9, color = [20, 36, 61], bold = false) {
    const escaped = pdfEscape(str);
    if (!escaped) return;
    const fontKey = bold ? '/F2' : '/F1';
    this.current.push(
      `BT ${fontKey} ${fontSize.toFixed(1)} Tf ${rgb(...color)} rg 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm (${escaped}) Tj ET`
    );
  }

  textRight(str, rightX, y, fontSize = 9, color = [20, 36, 61], bold = false) {
    const w = estimateWidth(str, fontSize, bold);
    this.text(str, Math.max(this.margin, rightX - w), y, fontSize, color, bold);
  }

  drawBanner(title, subtitle, metaRight) {
    const bannerH = 56;
    this.rect(this.margin, this.y, this.contentWidth, bannerH, [20, 43, 79]);
    // Brand square
    this.rect(this.margin + 14, this.y - 12, 30, 30, [255, 255, 255]);
    this.text('Y', this.margin + 23.5, this.y - 34, 18, [20, 43, 79], true);

    this.text(`YellaRide  |  ${title}`, this.margin + 54, this.y - 24, 14, [255, 255, 255], true);
    if (subtitle) {
      this.text(
        fitText(subtitle, this.contentWidth - 220, 8.5, false),
        this.margin + 54,
        this.y - 41,
        8.5,
        [203, 219, 245],
        false
      );
    }
    if (metaRight) {
      this.textRight(metaRight, this.width - this.margin - 14, this.y - 25, 8.5, [226, 238, 255], true);
      this.textRight(
        `Generated: ${new Date().toLocaleString('en-IN')}`,
        this.width - this.margin - 14,
        this.y - 40,
        8,
        [186, 208, 240],
        false
      );
    }
    this.y -= bannerH + 14;
  }

  drawSummaryCards(summary = []) {
    if (!summary || !summary.length) return;
    const items = summary.slice(0, 5);
    const gap = 8;
    const cardW = (this.contentWidth - gap * (items.length - 1)) / items.length;
    const cardH = 42;
    if (this.y - cardH < this.margin + 36) this.newPage();

    items.forEach((item, idx) => {
      const x = this.margin + idx * (cardW + gap);
      this.rect(x, this.y, cardW, cardH, [242, 247, 255], [210, 224, 242], 0.7);
      this.text(fitText(item.label, cardW - 14, 7.5, true), x + 8, this.y - 15, 7.5, [82, 102, 130], true);
      this.text(fitText(String(item.value ?? '-'), cardW - 14, 11.5, true), x + 8, this.y - 32, 11.5, [16, 40, 78], true);
    });

    this.y -= cardH + 14;
  }

  drawSectionTitle(heading) {
    if (this.y < this.margin + 65) this.newPage();
    this.text(heading, this.margin, this.y - 11, 11, [20, 43, 79], true);
    this.line(this.margin, this.y - 16, this.width - this.margin, this.y - 16, [205, 219, 238], 0.8);
    this.y -= 24;
  }

  computeColumnWidths(headers, rows) {
    const colCount = headers.length;
    const weights = headers.map((h, i) => {
      let maxLen = sanitizePdfText(h).length;
      const sampleCount = Math.min(rows.length, 40);
      for (let r = 0; r < sampleCount; r += 1) {
        const len = sanitizePdfText(rows[r]?.[i] ?? '').length;
        if (len > maxLen) maxLen = len;
      }
      return Math.min(Math.max(maxLen, 6), 34);
    });
    const totalWeight = weights.reduce((sum, w) => sum + w, 0) || colCount;
    return weights.map(w => (w / totalWeight) * this.contentWidth);
  }

  drawTable(headers, rows) {
    if (!headers || !headers.length) return;
    const colWidths = this.computeColumnWidths(headers, rows);
    const colCount = headers.length;
    const fontSize = colCount >= 9 ? 7.2 : colCount >= 7 ? 7.8 : 8.5;
    const headFontSize = Math.min(fontSize + 0.3, 8.8);
    const headerH = 22;
    const rowH = 19;
    const bottomLimit = this.margin + 28;

    const drawHeaderRow = () => {
      this.rect(this.margin, this.y, this.contentWidth, headerH, [234, 242, 255], [205, 220, 242], 0.6);
      let cx = this.margin;
      headers.forEach((h, i) => {
        this.text(
          fitText(h, colWidths[i] - 8, headFontSize, true),
          cx + 4,
          this.y - 14,
          headFontSize,
          [20, 43, 79],
          true
        );
        cx += colWidths[i];
      });
      this.y -= headerH;
    };

    if (this.y - headerH - rowH < bottomLimit) this.newPage();
    drawHeaderRow();

    if (!rows.length) {
      this.rect(this.margin, this.y, this.contentWidth, 24, [252, 253, 255], [220, 229, 240], 0.5);
      this.text('No matching records available for this export.', this.margin + 10, this.y - 15, 8.5, [100, 116, 139], false);
      this.y -= 30;
      return;
    }

    rows.forEach((row, rIdx) => {
      if (this.y - rowH < bottomLimit) {
        this.newPage();
        drawHeaderRow();
      }
      const bg = rIdx % 2 === 1 ? [248, 251, 255] : [255, 255, 255];
      this.rect(this.margin, this.y, this.contentWidth, rowH, bg);
      this.line(this.margin, this.y - rowH, this.width - this.margin, this.y - rowH, [229, 236, 245], 0.5);

      let cx = this.margin;
      for (let i = 0; i < colCount; i += 1) {
        const cellVal = Array.isArray(row) ? row[i] : '';
        this.text(
          fitText(cellVal, colWidths[i] - 8, fontSize, false),
          cx + 4,
          this.y - 13,
          fontSize,
          [30, 45, 70],
          false
        );
        cx += colWidths[i];
      }
      this.y -= rowH;
    });

    this.y -= 12;
  }

  finalizeFooters() {
    const total = this.pages.length;
    this.pages.forEach((ops, idx) => {
      const footerY = 20;
      ops.push(
        `0.50 w ${rgb(212, 222, 236)} RG ${this.margin.toFixed(2)} ${(footerY + 11).toFixed(2)} m ${(this.width - this.margin).toFixed(2)} ${(footerY + 11).toFixed(2)} l S`
      );
      ops.push(
        `BT /F1 7.5 Tf ${rgb(100, 116, 139)} rg 1 0 0 1 ${this.margin.toFixed(2)} ${footerY.toFixed(2)} Tm (${pdfEscape('YellaRide Mobility Platform - Official Dashboard Export')}) Tj ET`
      );
      const pageLabel = `Page ${idx + 1} of ${total}`;
      const labelW = estimateWidth(pageLabel, 7.5, false);
      ops.push(
        `BT /F1 7.5 Tf ${rgb(100, 116, 139)} rg 1 0 0 1 ${(this.width - this.margin - labelW).toFixed(2)} ${footerY.toFixed(2)} Tm (${pdfEscape(pageLabel)}) Tj ET`
      );
    });
  }

  buildBytes() {
    this.finalizeFooters();
    const objects = [];
    const addObj = body => {
      objects.push(body);
      return objects.length;
    };

    // 1: Catalog, 2: Pages, 3: Font Helvetica, 4: Font Helvetica-Bold
    const catalogId = addObj('');
    const pagesId = addObj('');
    const fontRegularId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    const fontBoldId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');

    const pageIds = [];
    this.pages.forEach(ops => {
      const stream = ops.join('\n');
      const contentId = addObj(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
      const pageId = addObj(
        `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${this.width} ${this.height}] /Resources << /Font << /F1 ${fontRegularId} 0 R /F2 ${fontBoldId} 0 R >> >> /Contents ${contentId} 0 R >>`
      );
      pageIds.push(pageId);
    });

    objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
    objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map(id => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;

    let pdf = '%PDF-1.4\n';
    const offsets = [0];
    objects.forEach((body, idx) => {
      offsets.push(pdf.length);
      pdf += `${idx + 1} 0 obj\n${body}\nendobj\n`;
    });

    const xrefStart = pdf.length;
    pdf += `xref\n0 ${objects.length + 1}\n`;
    pdf += '0000000000 65535 f \n';
    for (let i = 1; i <= objects.length; i += 1) {
      pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
    }
    pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

    const bytes = new Uint8Array(pdf.length);
    for (let i = 0; i < pdf.length; i += 1) {
      bytes[i] = pdf.charCodeAt(i) & 0xff;
    }
    return bytes;
  }
}

function triggerPdfDownload(filename, bytes) {
  const safeName = filename.toLowerCase().endsWith('.pdf')
    ? filename
    : `${filename.replace(/\.(csv|json|txt)$/i, '')}.pdf`;
  const blob = new Blob([bytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = safeName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Export a single table report as a clean, multi-page styled PDF.
 */
export function exportTablePdf({
  filename = 'YellaRide_Report.pdf',
  title = 'Dashboard Report',
  subtitle = '',
  headers = [],
  rows = [],
  summary = [],
  landscape
}) {
  const useLandscape = landscape !== undefined ? landscape : headers.length >= 6;
  const doc = new PdfDocBuilder(useLandscape);
  doc.drawBanner(title, subtitle, `${rows.length} Record${rows.length === 1 ? '' : 's'}`);
  doc.drawSummaryCards(summary);
  doc.drawTable(headers, rows);
  triggerPdfDownload(filename, doc.buildBytes());
}

/**
 * Export a multi-section report (tables and/or key-value blocks) as a single PDF.
 */
export function exportSectionsPdf({
  filename = 'YellaRide_Report.pdf',
  title = 'Dashboard Report',
  subtitle = '',
  summary = [],
  sections = [],
  landscape = false
}) {
  const doc = new PdfDocBuilder(landscape);
  doc.drawBanner(title, subtitle, `${sections.length} Section${sections.length === 1 ? '' : 's'}`);
  doc.drawSummaryCards(summary);
  sections.forEach(sec => {
    if (sec.heading) doc.drawSectionTitle(sec.heading);
    doc.drawTable(sec.headers || ['Setting', 'Value'], sec.rows || []);
  });
  triggerPdfDownload(filename, doc.buildBytes());
}

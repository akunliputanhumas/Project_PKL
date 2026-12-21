function toPdfAscii(value) {
  return String(value ?? "")
    .replace(/[\u2013\u2014\u2212]/g, "-")
    .replace(/[\u2018\u2019\u201A]/g, "'")
    .replace(/[\u201C\u201D\u201E]/g, '"')
    .replace(/\u2026/g, "...")
    .replace(/[\u00B7\u2022]/g, " - ")
    .replace(/\u00A0/g, " ")
    .normalize("NFKD")
    .replace(/[^\x20-\x7E]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function pdfEscape(str) {
  return toPdfAscii(str)
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function charWidthRatio(ch) {
  if ("ilI.,;:'!| ".includes(ch)) return 0.28;
  if ("fjrt()[]{}\\/-".includes(ch)) return 0.34;
  if ("MW@#%&".includes(ch)) return 0.86;
  if ("mwGOQDHNU".includes(ch)) return 0.72;
  if (ch >= "A" && ch <= "Z") return 0.65;
  if (ch >= "0" && ch <= "9") return 0.56;
  return 0.52;
}

function measureTextWidth(text, fontSize, isBold = false) {
  const clean = toPdfAscii(text);
  let sum = 0;
  for (let i = 0; i < clean.length; i += 1) {
    sum += charWidthRatio(clean[i]);
  }
  return sum * fontSize * (isBold ? 1.05 : 1.0);
}

function wrapTextLines(text, maxWidth, fontSize, isBold = false, maxLines = 12) {
  const clean = toPdfAscii(text);
  if (!clean) return ["-"];
  const words = clean.split(" ");
  const lines = [];
  let current = "";

  const pushWrappedWord = (word) => {
    let chunk = "";
    for (let i = 0; i < word.length; i += 1) {
      const next = chunk + word[i];
      if (measureTextWidth(next, fontSize, isBold) > maxWidth && chunk) {
        lines.push(chunk);
        chunk = word[i];
      } else {
        chunk = next;
      }
    }
    return chunk;
  };

  for (let i = 0; i < words.length; i += 1) {
    const word = words[i];
    const test = current ? `${current} ${word}` : word;
    if (measureTextWidth(test, fontSize, isBold) <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      if (measureTextWidth(word, fontSize, isBold) > maxWidth) {
        current = pushWrappedWord(word);
      } else {
        current = word;
      }
    }
    if (lines.length >= maxLines) break;
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines.length > 0 ? lines.slice(0, maxLines) : ["-"];
}

function rgb(hex) {
  const h = String(hex || "#111827").replace("#", "");
  const r = parseInt(h.slice(0, 2), 16) / 255;
  const g = parseInt(h.slice(2, 4), 16) / 255;
  const b = parseInt(h.slice(4, 6), 16) / 255;
  return `${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)}`;
}

const INK = {
  black: "#111827",
  body: "#1F2937",
  muted: "#4B5563",
  subtle: "#6B7280",
  ruleDark: "#1F2937",
  border: "#D1D5DB",
  headerBg: "#F3F4F6",
  zebraBg: "#FAFAFA",
  white: "#FFFFFF"
};

class PdfDocumentBuilder {
  constructor({ title = "Laporan DPRD Kabupaten Brebes" } = {}) {
    this.title = toPdfAscii(title);
    this.width = 595.28;
    this.height = 841.89;
    this.marginX = 40;
    this.marginTop = 38;
    this.marginBottom = 46;
    this.contentWidth = this.width - this.marginX * 2;
    this.pages = [];
    this.currentPage = null;
    this.cursorY = this.height - this.marginTop;
    this.addPage();
  }

  addPage() {
    this.currentPage = [];
    this.pages.push(this.currentPage);
    this.cursorY = this.height - this.marginTop;
  }

  ensureSpace(requiredHeight, onNewPage = null) {
    if (this.cursorY - requiredHeight < this.marginBottom) {
      this.addPage();
      if (typeof onNewPage === "function") onNewPage();
      return true;
    }
    return false;
  }

  fillRect(x, yTop, w, h, hexColor) {
    const yBottom = yTop - h;
    this.currentPage.push(`${rgb(hexColor)} rg ${x.toFixed(2)} ${yBottom.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
  }

  strokeRect(x, yTop, w, h, hexColor, lineWidth = 0.5) {
    const yBottom = yTop - h;
    this.currentPage.push(`${lineWidth.toFixed(2)} w ${rgb(hexColor)} RG ${x.toFixed(2)} ${yBottom.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`);
  }

  drawLine(x1, y1, x2, y2, hexColor, lineWidth = 0.6) {
    this.currentPage.push(`${lineWidth.toFixed(2)} w ${rgb(hexColor)} RG ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`);
  }

  drawText(text, x, yBaseline, { size = 9, bold = false, color = INK.black, align = "left", maxWidth = null } = {}) {
    const fontKey = bold ? "F2" : "F1";
    const clean = toPdfAscii(text);
    let drawX = x;
    if (align === "right" && maxWidth !== null) {
      const w = measureTextWidth(clean, size, bold);
      drawX = x + Math.max(0, maxWidth - w);
    } else if (align === "center" && maxWidth !== null) {
      const w = measureTextWidth(clean, size, bold);
      drawX = x + Math.max(0, (maxWidth - w) / 2);
    }
    this.currentPage.push(
      `BT /${fontKey} ${size.toFixed(1)} Tf ${rgb(color)} rg 1 0 0 1 ${drawX.toFixed(2)} ${yBaseline.toFixed(2)} Tm (${pdfEscape(clean)}) Tj ET`
    );
  }

  drawHeader({ orgName, subtitle, docTitle, metaRows = [] }) {
    const x = this.marginX;
    let y = this.cursorY;

    this.drawText(String(orgName || "DEWAN PERWAKILAN RAKYAT DAERAH KABUPATEN BREBES").toUpperCase(), x, y - 12, {
      size: 12,
      bold: true,
      color: INK.black
    });
    this.drawText(subtitle || "Sekretariat DPRD Kabupaten Brebes - Jl. Gajah Mada No. 5, Brebes", x, y - 26, {
      size: 8.5,
      color: INK.muted
    });

    this.drawLine(x, y - 34, x + this.contentWidth, y - 34, INK.ruleDark, 1.4);
    this.drawLine(x, y - 37, x + this.contentWidth, y - 37, INK.subtle, 0.5);

    this.cursorY = y - 54;

    const titleLines = wrapTextLines(docTitle, this.contentWidth, 11.5, true, 2);
    titleLines.forEach((line) => {
      this.drawText(line, x, this.cursorY - 10, { size: 11.5, bold: true, color: INK.black });
      this.cursorY -= 15;
    });
    this.cursorY -= 5;

    if (metaRows.length > 0) {
      const rowH = 14.5;
      metaRows.forEach(([label, val]) => {
        this.drawText(label, x, this.cursorY - 10, { size: 8.5, color: INK.muted });
        this.drawText(":", x + 98, this.cursorY - 10, { size: 8.5, color: INK.muted });
        const wrappedVal = wrapTextLines(val || "-", this.contentWidth - 110, 8.5, false, 2);
        wrappedVal.forEach((vl, i) => {
          this.drawText(vl, x + 108, this.cursorY - 10 - i * 11, { size: 8.5, bold: i === 0, color: INK.black });
        });
        this.cursorY -= wrappedVal.length > 1 ? rowH + 10 : rowH;
      });
      this.cursorY -= 8;
    }
  }

  drawSummaryRow(items = []) {
    if (!items.length) return;
    const boxW = this.contentWidth / items.length;
    const boxH = 38;
    this.ensureSpace(boxH + 12);
    const x0 = this.marginX;
    const y0 = this.cursorY;

    this.fillRect(x0, y0, this.contentWidth, boxH, INK.white);
    this.strokeRect(x0, y0, this.contentWidth, boxH, INK.border, 0.6);

    items.forEach((item, idx) => {
      const bx = x0 + idx * boxW;
      if (idx > 0) {
        this.drawLine(bx, y0, bx, y0 - boxH, INK.border, 0.5);
      }
      this.drawText(item.label || "", bx + 10, y0 - 13, { size: 7.5, bold: true, color: INK.muted });
      this.drawText(item.value || "0", bx + 10, y0 - 29, { size: 12, bold: true, color: INK.black });
    });

    this.cursorY -= boxH + 14;
  }

  drawSectionHeading(text) {
    this.ensureSpace(28);
    this.drawText(text, this.marginX, this.cursorY - 10, { size: 9.5, bold: true, color: INK.black });
    this.drawLine(this.marginX, this.cursorY - 15, this.marginX + this.contentWidth, this.cursorY - 15, INK.border, 0.7);
    this.cursorY -= 21;
  }

  drawTable({ columns, rows, emptyText = "Belum ada data." }) {
    const totalWeight = columns.reduce((acc, col) => acc + (col.width || 1), 0);
    const colWidths = columns.map((col) => ((col.width || 1) / totalWeight) * this.contentWidth);
    const headerH = 21;
    const fontSize = 8;
    const lineH = 10.5;
    const padX = 5;
    const padY = 5;

    const renderHeader = () => {
      const x0 = this.marginX;
      const y0 = this.cursorY;
      this.fillRect(x0, y0, this.contentWidth, headerH, INK.headerBg);
      let cx = x0;
      columns.forEach((col, i) => {
        const w = colWidths[i];
        this.strokeRect(cx, y0, w, headerH, INK.border, 0.5);
        this.drawText(col.label, cx + padX, y0 - 13.5, {
          size: 8,
          bold: true,
          color: INK.black,
          align: col.align || "left",
          maxWidth: w - padX * 2
        });
        cx += w;
      });
      this.drawLine(x0, y0 - headerH, x0 + this.contentWidth, y0 - headerH, INK.ruleDark, 0.8);
      this.cursorY -= headerH;
    };

    this.ensureSpace(headerH + 24);
    renderHeader();

    if (!rows.length) {
      const h = 24;
      this.fillRect(this.marginX, this.cursorY, this.contentWidth, h, INK.white);
      this.strokeRect(this.marginX, this.cursorY, this.contentWidth, h, INK.border, 0.5);
      this.drawText(emptyText, this.marginX + 8, this.cursorY - 15, {
        size: 8.5,
        color: INK.muted,
        align: "center",
        maxWidth: this.contentWidth - 16
      });
      this.cursorY -= h + 14;
      return;
    }

    rows.forEach((row, rowIdx) => {
      const cells = Array.isArray(row.cells) ? row.cells : row;
      const isTotal = Boolean(row.isTotal);
      const wrappedCells = columns.map((col, i) => {
        const rawCell = cells[i];
        const cellText = typeof rawCell === "object" && rawCell !== null ? rawCell.text : rawCell;
        const cellBold = isTotal || Boolean(rawCell && rawCell.bold);
        const lines = wrapTextLines(cellText ?? "-", colWidths[i] - padX * 2, fontSize, cellBold, 6);
        return {
          lines,
          bold: cellBold,
          color: isTotal ? INK.black : (rawCell && rawCell.muted ? INK.muted : INK.body)
        };
      });

      const maxLineCount = Math.max(...wrappedCells.map((c) => c.lines.length), 1);
      const rowH = Math.max(19, maxLineCount * lineH + padY * 2);

      this.ensureSpace(rowH, () => {
        renderHeader();
      });

      const x0 = this.marginX;
      const y0 = this.cursorY;
      const bg = isTotal ? INK.headerBg : (rowIdx % 2 === 1 ? INK.zebraBg : INK.white);
      this.fillRect(x0, y0, this.contentWidth, rowH, bg);

      let cx = x0;
      columns.forEach((col, i) => {
        const w = colWidths[i];
        const cell = wrappedCells[i];
        this.strokeRect(cx, y0, w, rowH, INK.border, 0.5);
        cell.lines.forEach((line, li) => {
          const textY = y0 - padY - 7.5 - li * lineH;
          this.drawText(line, cx + padX, textY, {
            size: fontSize,
            bold: cell.bold,
            color: cell.color,
            align: col.align || "left",
            maxWidth: w - padX * 2
          });
        });
        cx += w;
      });

      this.cursorY -= rowH;
    });

    this.cursorY -= 14;
  }

  drawSignature({ city = "Brebes", dateLabel = "", roleLabel = "Admin Sekretariat", orgName = "Sekretariat DPRD Kabupaten Brebes" }) {
    const blockH = 82;
    this.ensureSpace(blockH + 10);
    const colW = 210;
    const x = this.marginX + this.contentWidth - colW;
    let y = this.cursorY - 8;

    this.drawText(`${city}, ${dateLabel || "-"}`, x, y, { size: 8.5, color: INK.body, align: "center", maxWidth: colW });
    y -= 13;
    this.drawText("Mengetahui,", x, y, { size: 8.5, color: INK.body, align: "center", maxWidth: colW });
    y -= 12;
    this.drawText(orgName, x, y, { size: 8.5, bold: true, color: INK.black, align: "center", maxWidth: colW });
    y -= 38;
    this.drawLine(x + 25, y + 8, x + colW - 25, y + 8, INK.subtle, 0.6);
    this.drawText(roleLabel, x, y - 4, { size: 8.5, bold: true, color: INK.black, align: "center", maxWidth: colW });
    this.cursorY -= blockH;
  }

  buildBytes() {
    const totalPages = this.pages.length;
    this.pages.forEach((ops, idx) => {
      const footerY = 24;
      ops.push(`0.50 w ${rgb(INK.border)} RG ${this.marginX.toFixed(2)} ${(footerY + 11).toFixed(2)} m ${(this.width - this.marginX).toFixed(2)} ${(footerY + 11).toFixed(2)} l S`);
      ops.push(
        `BT /F1 7.5 Tf ${rgb(INK.subtle)} rg 1 0 0 1 ${this.marginX.toFixed(2)} ${footerY.toFixed(2)} Tm (${pdfEscape("Sekretariat DPRD Kabupaten Brebes")}) Tj ET`
      );
      const pageLabel = `Halaman ${idx + 1} dari ${totalPages}`;
      const labelW = measureTextWidth(pageLabel, 7.5, false);
      const rightX = this.width - this.marginX - labelW;
      ops.push(
        `BT /F1 7.5 Tf ${rgb(INK.subtle)} rg 1 0 0 1 ${rightX.toFixed(2)} ${footerY.toFixed(2)} Tm (${pdfEscape(pageLabel)}) Tj ET`
      );
    });

    const objects = [];
    const addObj = (body) => {
      objects.push(body);
      return objects.length;
    };

    const catalogId = addObj("");
    const pagesId = addObj("");
    const fontRegularId = addObj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
    const fontBoldId = addObj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");

    const pageIds = [];
    this.pages.forEach((ops) => {
      const stream = ops.join("\n");
      const contentId = addObj(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
      const pageId = addObj(
        `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${this.width.toFixed(2)} ${this.height.toFixed(2)}] /Resources << /Font << /F1 ${fontRegularId} 0 R /F2 ${fontBoldId} 0 R >> >> /Contents ${contentId} 0 R >>`
      );
      pageIds.push(pageId);
    });

    objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
    objects[pagesId - 1] = `<< /Type /Pages /Count ${pageIds.length} /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] >>`;

    const infoId = addObj(`<< /Title (${pdfEscape(this.title)}) /Producer (Sekretariat DPRD Kabupaten Brebes) >>`);

    const chunks = [];
    const offsets = [0];
    let byteOffset = 0;

    const pushChunk = (str) => {
      chunks.push(str);
      byteOffset += str.length;
    };

    pushChunk("%PDF-1.4\n");

    objects.forEach((body, idx) => {
      offsets.push(byteOffset);
      pushChunk(`${idx + 1} 0 obj\n${body}\nendobj\n`);
    });

    const xrefStart = byteOffset;
    pushChunk(`xref\n0 ${objects.length + 1}\n`);
    pushChunk("0000000000 65535 f \n");
    for (let i = 1; i < offsets.length; i += 1) {
      pushChunk(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
    }

    pushChunk(
      `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R /Info ${infoId} 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`
    );

    const pdfString = chunks.join("");
    const bytes = new Uint8Array(pdfString.length);
    for (let i = 0; i < pdfString.length; i += 1) {
      bytes[i] = pdfString.charCodeAt(i) & 0xff;
    }
    return bytes;
  }
}

function triggerPdfDownload(filename, bytes) {
  const safeName = filename.endsWith(".pdf") ? filename : `${filename}.pdf`;
  const blob = new Blob([bytes], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = safeName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return safeName;
}

export function downloadPublicationPdfReport(filename, options = {}) {
  const {
    orgName = "DPRD Kabupaten Brebes",
    roleLabel = "Admin Sekretariat",
    periodLabel = "Semua Periode",
    categoryLabel = "Semua",
    exportDateLabel = "-",
    rows = [],
    breakdown = [],
    totalPublished = 0,
    totalAll = 0
  } = options;

  const pubRate = totalAll > 0 ? Math.round((totalPublished / totalAll) * 100) : 0;
  const inProgress = Math.max(0, totalAll - totalPublished);

  const pdf = new PdfDocumentBuilder({
    title: `Laporan Rekapitulasi Publikasi - ${orgName}`
  });

  pdf.drawHeader({
    orgName,
    subtitle: "Sekretariat DPRD Kabupaten Brebes - Divisi Humas & Publikasi",
    docTitle: "LAPORAN REKAPITULASI LIPUTAN & PUBLIKASI KEGIATAN DPRD",
    metaRows: [
      ["Periode Laporan", periodLabel],
      ["Rubrik / Kategori", categoryLabel],
      ["Tanggal Cetak", exportDateLabel],
      ["Jumlah Publikasi", `${rows.length} berita terpublikasi`]
    ]
  });

  pdf.drawSummaryRow([
    { label: "TERPUBLIKASI", value: String(totalPublished) },
    { label: "DALAM PROSES", value: String(inProgress) },
    { label: "RASIO PUBLIKASI", value: `${pubRate}%` },
    { label: "TOTAL AGENDA", value: String(totalAll) }
  ]);

  pdf.drawSectionHeading("I. Ringkasan Capaian Publikasi per Kategori");
  const breakdownRows = breakdown.map((b, i) => {
    const pct = b.totalAll > 0 ? Math.round((b.count / b.totalAll) * 100) : 0;
    return [
      String(i + 1),
      b.kategori,
      String(b.count),
      String(b.totalAll),
      `${pct}%`
    ];
  });
  if (breakdownRows.length > 0) {
    breakdownRows.push({
      isTotal: true,
      cells: ["", "Total Keseluruhan", String(totalPublished), String(totalAll), `${pubRate}%`]
    });
  }

  pdf.drawTable({
    columns: [
      { label: "No", width: 0.6, align: "center" },
      { label: "Rubrik / Kategori", width: 3.4, align: "left" },
      { label: "Terpublikasi", width: 1.4, align: "right" },
      { label: "Total Agenda", width: 1.4, align: "right" },
      { label: "Capaian", width: 1.2, align: "right" }
    ],
    rows: breakdownRows,
    emptyText: "Belum ada data kategori pada periode ini."
  });

  pdf.drawSectionHeading("II. Daftar Rekapitulasi Berita Terpublikasi");
  const articleRows = rows.map((r, i) => [
    String(i + 1),
    r.publishedLabel || r.tanggalLabel || "-",
    `${r.judul}${r.lokasi ? ` (${r.lokasi})` : ""}`,
    r.kategori || "Umum",
    r.penulis || "-",
    r.editor || "-"
  ]);

  pdf.drawTable({
    columns: [
      { label: "No", width: 0.5, align: "center" },
      { label: "Tgl Publikasi", width: 1.4, align: "left" },
      { label: "Judul Berita & Lokasi", width: 3.5, align: "left" },
      { label: "Rubrik", width: 1.1, align: "left" },
      { label: "Penulis", width: 1.3, align: "left" },
      { label: "Editor", width: 1.2, align: "left" }
    ],
    rows: articleRows,
    emptyText: "Belum ada berita berstatus Publikasi pada filter ini."
  });

  pdf.drawSignature({
    dateLabel: exportDateLabel,
    roleLabel,
    orgName: `Humas ${orgName}`
  });

  return triggerPdfDownload(filename, pdf.buildBytes());
}

export function downloadAttendancePdfReport(filename, options = {}) {
  const {
    orgName = "DPRD Kabupaten Brebes",
    verifierName = "Admin Sekretariat",
    meetingType = "Rapat Paripurna",
    meetingTitle = "Rapat DPRD",
    meetingDateLabel = "-",
    meetingLocation = "-",
    rows = [],
    summary = { total: 0, hadir: 0, izin: 0, sakit: 0, belumHadir: 0, quorumPct: 0 },
    exportDateLabel = "-"
  } = options;

  const pdf = new PdfDocumentBuilder({
    title: `Daftar Hadir - ${meetingTitle}`
  });

  pdf.drawHeader({
    orgName,
    subtitle: "Sekretariat DPRD Kabupaten Brebes - Berita Acara Daftar Hadir",
    docTitle: "DAFTAR HADIR ANGGOTA DPRD KABUPATEN BREBES",
    metaRows: [
      ["Agenda Rapat", meetingTitle],
      ["Jenis Rapat", meetingType],
      ["Hari / Tanggal", meetingDateLabel],
      ["Tempat / Ruang", meetingLocation || "Gedung DPRD Kabupaten Brebes"],
      ["Tanggal Cetak", exportDateLabel]
    ]
  });

  pdf.drawSummaryRow([
    { label: "TERDAFTAR", value: String(summary.total || 0) },
    { label: "HADIR (KUORUM)", value: `${summary.hadir || 0} (${summary.quorumPct || 0}%)` },
    { label: "IZIN / SAKIT", value: String((summary.izin || 0) + (summary.sakit || 0)) },
    { label: "BELUM HADIR", value: String(summary.belumHadir || 0) }
  ]);

  pdf.drawSectionHeading("I. Daftar Kehadiran Anggota DPRD");
  const attendanceRows = rows.map((r, i) => [
    String(i + 1),
    { text: r.nama || "-", bold: true },
    r.jabatan || "Anggota",
    r.komisi || "-",
    r.fraksi || "-",
    { text: r.status || "Belum Hadir", bold: r.status === "Hadir", muted: r.status === "Belum Hadir" },
    r.checkedInLabel && r.checkedInLabel !== "-" ? r.checkedInLabel : (r.catatan || "-")
  ]);

  pdf.drawTable({
    columns: [
      { label: "No", width: 0.45, align: "center" },
      { label: "Nama Anggota DPRD", width: 2.3, align: "left" },
      { label: "Jabatan", width: 1.4, align: "left" },
      { label: "Komisi", width: 1.0, align: "left" },
      { label: "Fraksi", width: 1.5, align: "left" },
      { label: "Status", width: 1.0, align: "center" },
      { label: "Waktu / Ket.", width: 1.35, align: "left" }
    ],
    rows: attendanceRows,
    emptyText: "Belum ada peserta terdaftar pada rapat ini."
  });

  const fraksiMap = new Map();
  rows.forEach((r) => {
    const key = String(r.fraksi || "Lainnya").trim() || "Lainnya";
    if (!fraksiMap.has(key)) {
      fraksiMap.set(key, { fraksi: key, total: 0, hadir: 0, izinSakit: 0, belum: 0 });
    }
    const rec = fraksiMap.get(key);
    rec.total += 1;
    if (r.status === "Hadir") rec.hadir += 1;
    else if (r.status === "Izin" || r.status === "Sakit") rec.izinSakit += 1;
    else rec.belum += 1;
  });

  const fraksiList = Array.from(fraksiMap.values()).sort((a, b) => a.fraksi.localeCompare(b.fraksi, "id"));
  if (fraksiList.length > 0) {
    pdf.drawSectionHeading("II. Rekapitulasi Kehadiran per Fraksi");
    const fraksiRows = fraksiList.map((f, i) => {
      const pct = f.total > 0 ? Math.round((f.hadir / f.total) * 100) : 0;
      return [
        String(i + 1),
        f.fraksi,
        String(f.total),
        String(f.hadir),
        String(f.izinSakit),
        String(f.belum),
        `${pct}%`
      ];
    });
    fraksiRows.push({
      isTotal: true,
      cells: [
        "",
        "Total Keseluruhan",
        String(summary.total || 0),
        String(summary.hadir || 0),
        String((summary.izin || 0) + (summary.sakit || 0)),
        String(summary.belumHadir || 0),
        `${summary.quorumPct || 0}%`
      ]
    });

    pdf.drawTable({
      columns: [
        { label: "No", width: 0.5, align: "center" },
        { label: "Fraksi", width: 3.0, align: "left" },
        { label: "Terdaftar", width: 1.0, align: "right" },
        { label: "Hadir", width: 0.9, align: "right" },
        { label: "Izin/Sakit", width: 1.0, align: "right" },
        { label: "Belum", width: 0.9, align: "right" },
        { label: "Persentase", width: 1.1, align: "right" }
      ],
      rows: fraksiRows
    });
  }

  pdf.drawSignature({
    dateLabel: exportDateLabel,
    roleLabel: verifierName,
    orgName: `Sekretariat ${orgName}`
  });

  return triggerPdfDownload(filename, pdf.buildBytes());
}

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
    this.marginTop = 44;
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

  drawHeader({ docTitle, metaRows = [] }) {
    const x = this.marginX;
    const w = this.contentWidth;

    const titleLines = wrapTextLines(docTitle, w, 11.5, true, 2);
    titleLines.forEach((line) => {
      this.drawText(line, x, this.cursorY - 10, {
        size: 11.5,
        bold: true,
        color: INK.black,
        align: "center",
        maxWidth: w
      });
      this.cursorY -= 15;
    });
    const lastLineWidth = Math.min(w, measureTextWidth(titleLines[titleLines.length - 1] || docTitle, 11.5, true) + 12);
    const underlineX = x + (w - lastLineWidth) / 2;
    this.drawLine(underlineX, this.cursorY + 2, underlineX + lastLineWidth, this.cursorY + 2, INK.ruleDark, 0.7);
    this.cursorY -= 12;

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

  drawSignature({
    city = "Brebes",
    dateLabel = "",
    roleLabel = "Divisi Humas",
    orgName = "Sekretariat DPRD Kabupaten Brebes",
    leftHeading = "Mengetahui,",
    leftTitle = "Sekretaris DPRD Kabupaten Brebes",
    rightTitle = "Petugas Pencatat / Verifikator"
  }) {
    const blockH = 112;
    this.ensureSpace(blockH + 12);
    const colW = 225;
    const leftX = this.marginX;
    const rightX = this.marginX + this.contentWidth - colW;
    const topY = this.cursorY - 10;

    // Left column: Pejabat Mengetahui (Sekretaris DPRD / Pejabat Penanggung Jawab)
    this.drawText(leftHeading, leftX, topY - 13, { size: 8.5, color: INK.body, align: "center", maxWidth: colW });
    this.drawText(leftTitle, leftX, topY - 26, { size: 8.5, bold: true, color: INK.black, align: "center", maxWidth: colW });
    this.drawLine(leftX + 22, topY - 78, leftX + colW - 22, topY - 78, INK.ruleDark, 0.7);
    this.drawText("( .................................................. )", leftX, topY - 90, { size: 8, color: INK.body, align: "center", maxWidth: colW });
    this.drawText("NIP. .............................................", leftX, topY - 101, { size: 8, color: INK.muted, align: "center", maxWidth: colW });

    // Right column: Petugas / Divisi Humas
    this.drawText(`${city}, ${dateLabel || "-"}`, rightX, topY, { size: 8.5, color: INK.body, align: "center", maxWidth: colW });
    this.drawText(rightTitle, rightX, topY - 13, { size: 8.5, color: INK.body, align: "center", maxWidth: colW });
    this.drawText(orgName, rightX, topY - 26, { size: 8.5, bold: true, color: INK.black, align: "center", maxWidth: colW });
    this.drawLine(rightX + 22, topY - 78, rightX + colW - 22, topY - 78, INK.ruleDark, 0.7);
    this.drawText(roleLabel, rightX, topY - 90, { size: 8.5, bold: true, color: INK.black, align: "center", maxWidth: colW });
    this.drawText("NIP. .............................................", rightX, topY - 101, { size: 8, color: INK.muted, align: "center", maxWidth: colW });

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

    const pushAscii = (str) => {
      const arr = new Uint8Array(str.length);
      for (let i = 0; i < str.length; i += 1) {
        arr[i] = str.charCodeAt(i) & 0xff;
      }
      chunks.push(arr);
      byteOffset += arr.length;
    };

    pushAscii("%PDF-1.4\n");

    objects.forEach((body, idx) => {
      offsets.push(byteOffset);
      pushAscii(`${idx + 1} 0 obj\n${String(body)}\nendobj\n`);
    });

    const xrefStart = byteOffset;
    pushAscii(`xref\n0 ${objects.length + 1}\n`);
    pushAscii("0000000000 65535 f \n");
    for (let i = 1; i < offsets.length; i += 1) {
      pushAscii(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
    }

    pushAscii(
      `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R /Info ${infoId} 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`
    );

    const out = new Uint8Array(byteOffset);
    let pos = 0;
    chunks.forEach((chunk) => {
      out.set(chunk, pos);
      pos += chunk.length;
    });
    return out;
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

export function downloadSchedulePdfReport(filename, options = {}) {
  const {
    orgName = "DPRD Kabupaten Brebes",
    roleLabel = "Divisi Humas",
    periodLabel = "Semua Periode",
    categoryLabel = "Semua",
    exportDateLabel = "-",
    rows = [],
    breakdown = [],
    totalAll = 0
  } = options;

  const pdf = new PdfDocumentBuilder({
    title: `Rekapitulasi Jadwal Liputan - ${orgName}`
  });

  pdf.drawHeader({
    docTitle: "REKAPITULASI JADWAL LIPUTAN KEGIATAN DPRD",
    metaRows: [
      ["Periode Laporan", periodLabel],
      ["Kategori Kegiatan", categoryLabel],
      ["Tanggal Cetak", exportDateLabel],
      ["Jumlah Kegiatan", `${rows.length} agenda liputan`]
    ]
  });

  pdf.drawSectionHeading("I. Ringkasan Jadwal Liputan per Kategori");
  const breakdownRows = breakdown.map((b, i) => {
    const pct = totalAll > 0 ? Math.round((b.count / totalAll) * 100) : 0;
    return [String(i + 1), b.kategori, String(b.count), `${pct}%`];
  });
  if (breakdownRows.length > 0) {
    breakdownRows.push({
      isTotal: true,
      cells: ["", "Total Keseluruhan", String(totalAll), "100%"]
    });
  }

  pdf.drawTable({
    columns: [
      { label: "No", width: 0.6, align: "center" },
      { label: "Kategori Kegiatan", width: 4.4, align: "left" },
      { label: "Jumlah Agenda", width: 1.5, align: "right" },
      { label: "Proporsi", width: 1.2, align: "right" }
    ],
    rows: breakdownRows,
    emptyText: "Belum ada data kategori pada periode ini."
  });

  pdf.drawSectionHeading("II. Daftar Jadwal Liputan Kegiatan");
  const scheduleRows = rows.map((r, i) => [
    String(i + 1),
    r.tanggalLabel || "-",
    `${r.judul}${r.lokasi ? ` (${r.lokasi})` : ""}`,
    r.kategori || "Umum",
    r.pic || "-"
  ]);

  pdf.drawTable({
    columns: [
      { label: "No", width: 0.5, align: "center" },
      { label: "Tanggal & Jam", width: 1.8, align: "left" },
      { label: "Judul Kegiatan & Lokasi", width: 3.9, align: "left" },
      { label: "Kategori", width: 1.2, align: "left" },
      { label: "Tim Peliput", width: 1.6, align: "left" }
    ],
    rows: scheduleRows,
    emptyText: "Belum ada jadwal kegiatan pada filter ini."
  });

  pdf.drawSignature({
    dateLabel: exportDateLabel,
    roleLabel,
    orgName: `Sekretariat ${orgName}`,
    leftHeading: "Mengetahui,",
    leftTitle: "Sekretaris DPRD Kabupaten Brebes",
    rightTitle: "Koordinator Liputan"
  });

  return triggerPdfDownload(filename, pdf.buildBytes());
}

export function buildAttendancePdfBytes(options = {}) {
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
    docTitle: "BERITA ACARA DAFTAR HADIR ANGGOTA DPRD",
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
    orgName: `Sekretariat ${orgName}`,
    leftHeading: "Mengetahui,",
    leftTitle: "Sekretaris DPRD Kabupaten Brebes",
    rightTitle: "Petugas Pencatat Daftar Hadir"
  });

  return pdf.buildBytes();
}

export function downloadAttendancePdfReport(filename, options = {}) {
  return triggerPdfDownload(filename, buildAttendancePdfBytes(options));
}

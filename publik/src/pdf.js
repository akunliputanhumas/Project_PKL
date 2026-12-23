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
  for (let i = 0; i < clean.length; i += 1) sum += charWidthRatio(clean[i]);
  return sum * fontSize * (isBold ? 1.05 : 1.0);
}

function wrapTextLines(text, maxWidth, fontSize, isBold = false, maxLines = 8) {
  const clean = toPdfAscii(text);
  if (!clean) return ["-"];
  const words = clean.split(" ");
  const lines = [];
  let current = "";
  for (let i = 0; i < words.length; i += 1) {
    const word = words[i];
    const test = current ? `${current} ${word}` : word;
    if (measureTextWidth(test, fontSize, isBold) <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
    }
    if (lines.length >= maxLines) break;
  }
  if (current && lines.length < maxLines) lines.push(current);
  return lines.length > 0 ? lines.slice(0, maxLines) : ["-"];
}

function rgb(hex) {
  const h = String(hex || "#111827").replace("#", "");
  return `${(parseInt(h.slice(0, 2), 16) / 255).toFixed(3)} ${(parseInt(h.slice(2, 4), 16) / 255).toFixed(3)} ${(parseInt(h.slice(4, 6), 16) / 255).toFixed(3)}`;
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

export function downloadPublicAttendancePdf(filename, {
  meetingTitle = "Rapat DPRD Kabupaten Brebes",
  meetingType = "Rapat DPRD",
  meetingDateLabel = "-",
  meetingLocation = "Gedung DPRD Kabupaten Brebes",
  exportDateLabel = "-",
  rows = []
} = {}) {
  const width = 595.28;
  const height = 841.89;
  const marginX = 40;
  const marginTop = 38;
  const marginBottom = 46;
  const contentWidth = width - marginX * 2;
  const pages = [];
  let currentPage = null;
  let cursorY = height - marginTop;

  const addPage = () => {
    currentPage = [];
    pages.push(currentPage);
    cursorY = height - marginTop;
  };
  const fillRect = (x, yTop, w, h, color) => {
    currentPage.push(`${rgb(color)} rg ${x.toFixed(2)} ${(yTop - h).toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
  };
  const strokeRect = (x, yTop, w, h, color, lw = 0.5) => {
    currentPage.push(`${lw.toFixed(2)} w ${rgb(color)} RG ${x.toFixed(2)} ${(yTop - h).toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`);
  };
  const drawLine = (x1, y1, x2, y2, color, lw = 0.6) => {
    currentPage.push(`${lw.toFixed(2)} w ${rgb(color)} RG ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`);
  };
  const drawText = (text, x, yBase, { size = 9, bold = false, color = INK.black, align = "left", maxWidth = null } = {}) => {
    const clean = toPdfAscii(text);
    let drawX = x;
    if (align === "right" && maxWidth !== null) drawX = x + Math.max(0, maxWidth - measureTextWidth(clean, size, bold));
    else if (align === "center" && maxWidth !== null) drawX = x + Math.max(0, (maxWidth - measureTextWidth(clean, size, bold)) / 2);
    currentPage.push(`BT /${bold ? "F2" : "F1"} ${size.toFixed(1)} Tf ${rgb(color)} rg 1 0 0 1 ${drawX.toFixed(2)} ${yBase.toFixed(2)} Tm (${pdfEscape(clean)}) Tj ET`);
  };

  addPage();

  // Official Monochrome Header
  drawText("DEWAN PERWAKILAN RAKYAT DAERAH KABUPATEN BREBES", marginX, cursorY - 12, { size: 12, bold: true });
  drawText("Divisi Humas - Sekretariat DPRD Kabupaten Brebes", marginX, cursorY - 26, { size: 8.5, color: INK.muted });
  drawLine(marginX, cursorY - 34, marginX + contentWidth, cursorY - 34, INK.ruleDark, 1.4);
  drawLine(marginX, cursorY - 37, marginX + contentWidth, cursorY - 37, INK.subtle, 0.5);
  cursorY -= 54;

  drawText("DAFTAR HADIR ANGGOTA DPRD KABUPATEN BREBES", marginX, cursorY - 10, { size: 11.5, bold: true });
  cursorY -= 22;

  const metaRows = [
    ["Agenda Rapat", meetingTitle],
    ["Jenis Rapat", meetingType],
    ["Hari / Tanggal", meetingDateLabel],
    ["Tempat / Ruang", meetingLocation || "Gedung DPRD Kabupaten Brebes"],
    ["Tanggal Cetak", exportDateLabel]
  ];
  metaRows.forEach(([label, val]) => {
    drawText(label, marginX, cursorY - 10, { size: 8.5, color: INK.muted });
    drawText(":", marginX + 94, cursorY - 10, { size: 8.5, color: INK.muted });
    const wrapped = wrapTextLines(val || "-", contentWidth - 106, 8.5, false, 2);
    wrapped.forEach((line, i) => {
      drawText(line, marginX + 104, cursorY - 10 - i * 11, { size: 8.5, bold: i === 0 });
    });
    cursorY -= wrapped.length > 1 ? 24.5 : 14.5;
  });
  cursorY -= 10;

  const columns = [
    { label: "No", width: 0.45, align: "center" },
    { label: "Nama Anggota DPRD", width: 2.5, align: "left" },
    { label: "Jabatan", width: 1.5, align: "left" },
    { label: "Komisi", width: 1.25, align: "left" },
    { label: "Fraksi", width: 1.55, align: "left" },
    { label: "Dapil", width: 1.35, align: "left" }
  ];
  const totalW = columns.reduce((a, c) => a + c.width, 0);
  const colWidths = columns.map((c) => (c.width / totalW) * contentWidth);
  const headerH = 21;
  const fontSize = 8;
  const lineH = 10.5;
  const padX = 5;
  const padY = 5;

  const drawTableHeader = () => {
    const x0 = marginX;
    const y0 = cursorY;
    fillRect(x0, y0, contentWidth, headerH, INK.headerBg);
    let cx = x0;
    columns.forEach((col, i) => {
      strokeRect(cx, y0, colWidths[i], headerH, INK.border, 0.5);
      drawText(col.label, cx + padX, y0 - 13.5, {
        size: 8,
        bold: true,
        align: col.align,
        maxWidth: colWidths[i] - padX * 2
      });
      cx += colWidths[i];
    });
    drawLine(x0, y0 - headerH, x0 + contentWidth, y0 - headerH, INK.ruleDark, 0.8);
    cursorY -= headerH;
  };

  drawTableHeader();

  if (!rows.length) {
    const h = 24;
    fillRect(marginX, cursorY, contentWidth, h, INK.white);
    strokeRect(marginX, cursorY, contentWidth, h, INK.border, 0.5);
    drawText("Belum ada anggota DPRD tercatat hadir pada agenda rapat ini.", marginX + 8, cursorY - 15, {
      size: 8.5,
      color: INK.muted,
      align: "center",
      maxWidth: contentWidth - 16
    });
    cursorY -= h + 14;
  } else {
    rows.forEach((r, idx) => {
      const cells = [
        String(idx + 1),
        r.nama || "-",
        r.jabatan || "Anggota",
        r.komisi || "-",
        r.fraksi || "-",
        r.dapil || "-"
      ];
      const wrapped = cells.map((txt, i) => wrapTextLines(txt, colWidths[i] - padX * 2, fontSize, i === 1, 5));
      const maxLines = Math.max(...wrapped.map((l) => l.length), 1);
      const rowH = Math.max(19, maxLines * lineH + padY * 2);

      if (cursorY - rowH < marginBottom) {
        addPage();
        drawTableHeader();
      }

      const x0 = marginX;
      const y0 = cursorY;
      fillRect(x0, y0, contentWidth, rowH, idx % 2 === 1 ? INK.zebraBg : INK.white);
      let cx = x0;
      wrapped.forEach((lines, i) => {
        strokeRect(cx, y0, colWidths[i], rowH, INK.border, 0.5);
        lines.forEach((line, li) => {
          drawText(line, cx + padX, y0 - padY - 7.5 - li * lineH, {
            size: fontSize,
            bold: i === 1,
            color: i === 1 ? INK.black : INK.body,
            align: columns[i].align,
            maxWidth: colWidths[i] - padX * 2
          });
        });
        cx += colWidths[i];
      });
      cursorY -= rowH;
    });
  }

  const totalPages = pages.length;
  pages.forEach((ops, idx) => {
    const footerY = 24;
    ops.push(`0.50 w ${rgb(INK.border)} RG ${marginX.toFixed(2)} ${(footerY + 11).toFixed(2)} m ${(width - marginX).toFixed(2)} ${(footerY + 11).toFixed(2)} l S`);
    ops.push(`BT /F1 7.5 Tf ${rgb(INK.subtle)} rg 1 0 0 1 ${marginX.toFixed(2)} ${footerY.toFixed(2)} Tm (${pdfEscape("Divisi Humas Sekretariat DPRD Kabupaten Brebes")}) Tj ET`);
    const pageLabel = `Halaman ${idx + 1} dari ${totalPages}`;
    const rightX = width - marginX - measureTextWidth(pageLabel, 7.5, false);
    ops.push(`BT /F1 7.5 Tf ${rgb(INK.subtle)} rg 1 0 0 1 ${rightX.toFixed(2)} ${footerY.toFixed(2)} Tm (${pdfEscape(pageLabel)}) Tj ET`);
  });

  const objects = [];
  const addObj = (body) => { objects.push(body); return objects.length; };
  const catalogId = addObj("");
  const pagesId = addObj("");
  const fontRegularId = addObj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  const fontBoldId = addObj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  const pageIds = pages.map((ops) => {
    const stream = ops.join("\n");
    const contentId = addObj(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
    return addObj(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${width.toFixed(2)} ${height.toFixed(2)}] /Resources << /Font << /F1 ${fontRegularId} 0 R /F2 ${fontBoldId} 0 R >> >> /Contents ${contentId} 0 R >>`);
  });
  objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objects[pagesId - 1] = `<< /Type /Pages /Count ${pageIds.length} /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] >>`;
  const infoId = addObj(`<< /Title (${pdfEscape(`Daftar Hadir - ${meetingTitle}`)}) /Producer (Divisi Humas DPRD Kabupaten Brebes) >>`);

  const chunks = [];
  const offsets = [0];
  let byteOffset = 0;
  const pushChunk = (str) => { chunks.push(str); byteOffset += str.length; };
  pushChunk("%PDF-1.4\n");
  objects.forEach((body, idx) => {
    offsets.push(byteOffset);
    pushChunk(`${idx + 1} 0 obj\n${body}\nendobj\n`);
  });
  const xrefStart = byteOffset;
  pushChunk(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`);
  for (let i = 1; i < offsets.length; i += 1) {
    pushChunk(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
  }
  pushChunk(`trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R /Info ${infoId} 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`);

  const pdfString = chunks.join("");
  const bytes = new Uint8Array(pdfString.length);
  for (let i = 0; i < pdfString.length; i += 1) bytes[i] = pdfString.charCodeAt(i) & 0xff;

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

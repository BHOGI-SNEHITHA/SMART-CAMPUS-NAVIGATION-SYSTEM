import * as XLSX from 'xlsx';
import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';

/**
 * Generates RFC 4180 CSV text safely escaping formulas & special characters.
 */
function csvCell(val) {
  const str = val === null || val === undefined ? '' : String(val);
  const safe = /^[=+\-@]/.test(str) ? `'${str}` : str;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function sendCsvReport(res, filename, columns, rows) {
  const header = columns.map((c) => csvCell(c.label)).join(',');
  const lines = rows.map((row) => columns.map((c) => csvCell(row[c.key])).join(','));
  const csv = [header, ...lines].join('\r\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}.csv"`);
  return res.send(csv);
}

/**
 * Generates a real .xlsx Excel workbook buffer using SheetJS.
 */
export function sendExcelReport(res, filename, sheetName, columns, rows, summaryLines = []) {
  const headerRow = columns.map((c) => c.label);
  const dataRows = rows.map((row) => columns.map((c) => row[c.key] ?? ''));
  const aoa = [];

  if (summaryLines.length > 0) {
    for (const line of summaryLines) aoa.push([line]);
    aoa.push([]);
  }
  aoa.push(headerRow, ...dataRows);

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = columns.map((c) => ({ wch: Math.max(c.label.length + 4, c.width || 18) }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader('Content-Disposition', `attachment; filename="${filename}.xlsx"`);
  return res.send(buffer);
}

/**
 * Generates a clean institutional blue-and-white PDF report using PDFKit.
 */
export function sendPdfReport(res, filename, title, subtitle, columns, rows, summaryItems = []) {
  const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 36 });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}.pdf"`);
  doc.pipe(res);

  // Header band
  doc.rect(0, 0, doc.page.width, 64).fill('#0B2E59');
  doc
    .fillColor('#FFFFFF')
    .fontSize(16)
    .font('Helvetica-Bold')
    .text('AITAM Smart Campus System', 36, 16);
  doc
    .fillColor('#BFDBFE')
    .fontSize(9.5)
    .font('Helvetica')
    .text('Aditya Institute of Technology and Management, Tekkali', 36, 38);

  doc
    .fillColor('#0B2E59')
    .fontSize(14)
    .font('Helvetica-Bold')
    .text(title, 36, 80);
  if (subtitle) {
    doc.fillColor('#5B708B').fontSize(9).font('Helvetica').text(subtitle, 36, 98);
  }

  let y = subtitle ? 118 : 104;

  // Summary strip
  if (summaryItems.length > 0) {
    const boxW = Math.min(165, (doc.page.width - 72 - (summaryItems.length - 1) * 10) / summaryItems.length);
    summaryItems.forEach((item, idx) => {
      const x = 36 + idx * (boxW + 10);
      doc.roundedRect(x, y, boxW, 38, 6).fillAndStroke('#F3F7FD', '#D8E2EF');
      doc.fillColor('#5B708B').fontSize(7.5).font('Helvetica-Bold').text(item.label.toUpperCase(), x + 8, y + 7);
      doc.fillColor('#0B2E59').fontSize(12).font('Helvetica-Bold').text(String(item.value), x + 8, y + 19);
    });
    y += 52;
  }

  // Table layout
  const availW = doc.page.width - 72;
  const totalWeight = columns.reduce((acc, c) => acc + (c.width || 16), 0);
  const colWidths = columns.map((c) => ((c.width || 16) / totalWeight) * availW);

  const drawHeader = (startY) => {
    doc.rect(36, startY, availW, 22).fill('#0B2E59');
    let cx = 36;
    columns.forEach((c, i) => {
      doc
        .fillColor('#FFFFFF')
        .fontSize(8)
        .font('Helvetica-Bold')
        .text(c.label, cx + 5, startY + 7, { width: colWidths[i] - 10, ellipsis: true });
      cx += colWidths[i];
    });
    return startY + 22;
  };

  y = drawHeader(y);

  if (rows.length === 0) {
    doc.fillColor('#5B708B').fontSize(10).font('Helvetica').text('No matching records found.', 40, y + 14);
  } else {
    rows.forEach((row, rIdx) => {
      if (y > doc.page.height - 52) {
        doc.addPage({ size: 'A4', layout: 'landscape', margin: 36 });
        y = drawHeader(36);
      }
      if (rIdx % 2 === 1) {
        doc.rect(36, y, availW, 19).fill('#F5F8FC');
      }
      let cx = 36;
      columns.forEach((c, i) => {
        doc
          .fillColor('#0F2137')
          .fontSize(8)
          .font('Helvetica')
          .text(String(row[c.key] ?? ''), cx + 5, y + 5, {
            width: colWidths[i] - 10,
            ellipsis: true,
          });
        cx += colWidths[i];
      });
      doc
        .moveTo(36, y + 19)
        .lineTo(36 + availW, y + 19)
        .strokeColor('#E2E8F0')
        .lineWidth(0.5)
        .stroke();
      y += 19;
    });
  }

  doc
    .fillColor('#8093AA')
    .fontSize(7.5)
    .text(`Generated by AITAM Smart Campus System on ${new Date().toLocaleString('en-IN')}`, 36, doc.page.height - 26);

  doc.end();
}

/**
 * Generates a single print-ready AITAM Campus Location QR Signage PDF poster.
 */
export async function sendQrSignagePdf(res, location, qrUrl) {
  const pngBuffer = await QRCode.toBuffer(qrUrl, {
    type: 'png',
    errorCorrectionLevel: 'M',
    margin: 2,
    width: 600,
    color: { dark: '#0B2E59', light: '#FFFFFF' },
  });

  const doc = new PDFDocument({ size: 'A5', margin: 32 });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${location.code}-QR.pdf"`);
  doc.pipe(res);

  doc.rect(0, 0, doc.page.width, 84).fill('#0B2E59');
  doc
    .fillColor('#FFFFFF')
    .fontSize(17)
    .font('Helvetica-Bold')
    .text('AITAM SMART CAMPUS', 0, 26, { align: 'center' });
  doc
    .fillColor('#BFDBFE')
    .fontSize(9.5)
    .font('Helvetica')
    .text('Aditya Institute of Technology and Management, Tekkali', 0, 50, { align: 'center' });

  doc
    .fillColor('#0B2E59')
    .fontSize(19)
    .font('Helvetica-Bold')
    .text(location.name, 32, 118, { align: 'center' });

  doc
    .fillColor('#5B708B')
    .fontSize(10.5)
    .font('Helvetica')
    .text(
      `${location.building || 'AITAM Campus'} • ${location.floor || 'Ground Floor'}`,
      32,
      148,
      { align: 'center' }
    );

  const qrSize = 230;
  const qrX = (doc.page.width - qrSize) / 2;
  doc.roundedRect(qrX - 10, 178, qrSize + 20, qrSize + 20, 12).fillAndStroke('#FFFFFF', '#0B2E59');
  doc.image(pngBuffer, qrX, 188, { width: qrSize, height: qrSize });

  doc
    .roundedRect(qrX + 35, 426, qrSize - 70, 28, 6)
    .fill('#E8F1FC');
  doc
    .fillColor('#0B2E59')
    .fontSize(13)
    .font('Helvetica-Bold')
    .text(location.code, 32, 434, { align: 'center' });

  doc
    .fillColor('#334A66')
    .fontSize(10)
    .font('Helvetica')
    .text(
      'Scan this QR code with your phone camera to set this spot as your starting point for Campus Navigation.',
      44,
      476,
      { align: 'center' }
    );

  doc
    .fillColor('#8093AA')
    .fontSize(7.5)
    .text(qrUrl, 32, doc.page.height - 42, { align: 'center' });

  doc.end();
}

'use client';

// Official PDF (print-ready report sheet), Excel (.xls SpreadsheetML multi-sheet), and Calendar (.ics) exporters

function escHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escXml(value: unknown): string {
  const s = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return safe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export interface PdfSection {
  title?: string;
  heading?: string;
  items?: { label: string; value: string | number }[];
  table?: { headers: string[]; rows: (string | number)[][] };
  notes?: string[];
  bullets?: string[];
  paragraphs?: string[];
}

export function exportOfficialPdf({
  title,
  subtitle,
  organization,
  site,
  reference,
  kpis,
  sections,
  signature,
}: {
  title: string;
  subtitle?: string;
  organization: string;
  site?: string;
  reference?: string;
  kpis?: { label: string; value: string | number }[];
  sections: PdfSection[];
  signature?: { signer: string; date: string; hash?: string };
}) {
  const now = new Date().toLocaleString('fr-FR');
  const html = `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8" />
<title>${escHtml(title)} — Sentinel QHSE</title>
<style>
  @page { size: A4; margin: 16mm; }
  body { font-family: Inter, system-ui, -apple-system, sans-serif; color: #0d1b2e; margin: 0; font-size: 12px; line-height: 1.45; }
  .head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #078653; padding-bottom: 12px; margin-bottom: 16px; }
  .brand { font-size: 11px; font-weight: 700; letter-spacing: 0.08em; color: #078653; text-transform: uppercase; }
  h1 { margin: 4px 0 2px; font-size: 20px; color: #0d1b2e; }
  .sub { color: #5a6a80; font-size: 12px; }
  .meta { text-align: right; font-size: 11px; color: #5a6a80; }
  .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin: 12px 0; }
  .sec { margin: 14px 0; page-break-inside: avoid; }
  .sec h2 { font-size: 14px; color: #0d1b2e; border-left: 3px solid #078653; padding-left: 8px; margin: 0 0 8px; }
  .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
  .kv { padding: 8px 10px; border: 1px solid #e3e8ef; border-radius: 8px; background: #f8fafc; }
  .kv small { display: block; font-size: 10px; text-transform: uppercase; color: #5a6a80; font-weight: 700; }
  .kv b { font-size: 12.5px; color: #0d1b2e; }
  table { width: 100%; border-collapse: collapse; margin-top: 6px; font-size: 11.5px; }
  th, td { border: 1px solid #e3e8ef; padding: 6px 8px; text-align: left; }
  th { background: #f1f5f9; font-weight: 700; color: #0d1b2e; }
  ul { margin: 6px 0; padding-left: 18px; }
  .sig { margin-top: 18px; padding: 12px; border: 1px solid #b8e3cd; background: #e7f5ee; border-radius: 10px; font-size: 11.5px; }
  .sig code { font-size: 10px; word-break: break-all; }
</style>
</head>
<body>
  <header class="head">
    <div>
      <div class="brand">Sentinel QHSE · ${escHtml(organization)}${site ? ` · ${escHtml(site)}` : ''}</div>
      <h1>${escHtml(title)}</h1>
      ${subtitle ? `<div class="sub">${escHtml(subtitle)}</div>` : ''}
    </div>
    <div class="meta">
      ${reference ? `<div><strong>Réf.</strong> ${escHtml(reference)}</div>` : ''}
      <div>Généré le ${escHtml(now)}</div>
    </div>
  </header>
  ${
    kpis?.length
      ? `<div class="kpis">${kpis
          .map((kv) => `<div class="kv"><small>${escHtml(kv.label)}</small><b>${escHtml(kv.value)}</b></div>`)
          .join('')}</div>`
      : ''
  }
  ${sections
    .map(
      (s) => `<section class="sec">
      <h2>${escHtml(s.title || s.heading || '')}</h2>
      ${s.paragraphs?.length ? s.paragraphs.map((p) => `<p>${escHtml(p)}</p>`).join('') : ''}
      ${
        s.items?.length
          ? `<div class="grid">${s.items
              .map((kv) => `<div class="kv"><small>${escHtml(kv.label)}</small><b>${escHtml(kv.value)}</b></div>`)
              .join('')}</div>`
          : ''
      }
      ${
        s.table
          ? `<table><thead><tr>${s.table.headers.map((h) => `<th>${escHtml(h)}</th>`).join('')}</tr></thead><tbody>${s.table.rows
              .map((r) => `<tr>${r.map((c) => `<td>${escHtml(c)}</td>`).join('')}</tr>`)
              .join('')}</tbody></table>`
          : ''
      }
      ${
        (s.notes || s.bullets)?.length
          ? `<ul>${(s.notes || s.bullets || []).map((n) => `<li>${escHtml(n)}</li>`).join('')}</ul>`
          : ''
      }
    </section>`,
    )
    .join('')}
  ${
    signature
      ? `<footer class="sig"><strong>Signature électronique vérifiée</strong> — Signataire : ${escHtml(signature.signer)} · Date : ${escHtml(signature.date)}${
          signature.hash ? `<br/>Empreinte SHA-256 : <code>${escHtml(signature.hash)}</code>` : ''
        }</footer>`
      : ''
  }
  <script>window.addEventListener('load',()=>{setTimeout(()=>window.print(),250);});</script>
</body>
</html>`;

  const win = window.open('', '_blank', 'noopener,noreferrer');
  if (win) {
    win.document.open();
    win.document.write(html);
    win.document.close();
  } else {
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.html`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export interface ExcelSheet {
  name: string;
  headers: string[];
  rows: (string | number | boolean | null | undefined)[][];
}

export function exportExcelWorkbook(filename: string, sheets: ExcelSheet[]) {
  const worksheets = sheets
    .map((sheet) => {
      const safeName = escXml(sheet.name.slice(0, 31) || 'Feuille');
      const headerRow = `<Row>${sheet.headers
        .map((h) => `<Cell ss:StyleID="hdr"><Data ss:Type="String">${escXml(h)}</Data></Cell>`)
        .join('')}</Row>`;
      const dataRows = sheet.rows
        .map(
          (row) =>
            `<Row>${row
              .map((cell) => {
                const isNum = typeof cell === 'number' && Number.isFinite(cell);
                return `<Cell><Data ss:Type="${isNum ? 'Number' : 'String'}">${isNum ? cell : escXml(cell ?? '')}</Data></Cell>`;
              })
              .join('')}</Row>`,
        )
        .join('');
      return `<Worksheet ss:Name="${safeName}"><Table>${headerRow}${dataRows}</Table></Worksheet>`;
    })
    .join('');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="hdr"><Font ss:Bold="1" ss:Color="#FFFFFF"/><Interior ss:Color="#078653" ss:Pattern="Solid"/></Style>
 </Styles>
 ${worksheets}
</Workbook>`;

  const blob = new Blob([xml], { type: 'application/vnd.ms-excel;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.xls') ? filename : `${filename}.xls`;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadCalendarIcs({
  filename,
  title,
  description,
  location,
  startDate,
  dateIso,
}: {
  filename?: string;
  title: string;
  description: string;
  location?: string;
  startDate?: string; // YYYY-MM-DD
  dateIso?: string;
}) {
  const dt = (startDate || dateIso || new Date().toISOString().slice(0, 10)).replace(/-/g, '');
  const uid = `sentinel-${Date.now()}@sentinelle.qhse`;
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Sentinel QHSE//FR',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${dt}`,
    `SUMMARY:${title.replace(/\r?\n/g, ' ')}`,
    `DESCRIPTION:${description.replace(/\r?\n/g, '\\n')}`,
    ...(location ? [`LOCATION:${location.replace(/\r?\n/g, ' ')}`] : []),
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const baseName = filename || title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  a.download = baseName.endsWith('.ics') ? baseName : `${baseName}.ics`;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

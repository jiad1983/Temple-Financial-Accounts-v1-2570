import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import type { BankAccount, TempleData } from '../types/accounting';
import {
  buildLedgerRows,
  calculateLedger,
  formatAccountingMoney,
  formatMoney,
  formatParenName,
  getDaysInThaiMonth,
  getLedgerPrintFontSizePt,
  getReportSigFontSizePt,
  type LedgerRow,
  THAI_MONTH_ABBR,
  thaiBahtText,
} from './accounting';

export type PdfExportMode = 'cash' | 'bank_single' | 'bank_all' | 'report';

const PX_PER_MM = 96 / 25.4;
const REPORT_MARGIN_MM = 10;
const LEDGER_MARGIN_MM = 8; // 0.8 cm for Form 1 & 2 (page 1 all sides, page 2+ left/right/bottom)
const LEDGER_CONT_TOP_MARGIN_MM = 15; // 1.5 cm top margin for Form 1 & 2 page 2+
const MAX_SINGLE_PAGE_ROWS = 21;
const FIRST_PAGE_SPLIT_ROWS = 20;
const LANDSCAPE_W_MM = 297 - LEDGER_MARGIN_MM * 2; // 281mm
const LANDSCAPE_H_MM = 210 - LEDGER_MARGIN_MM * 2; // 194mm
const LANDSCAPE_CONT_H_MM = 210 - LEDGER_CONT_TOP_MARGIN_MM - LEDGER_MARGIN_MM; // 187mm
const PORTRAIT_W_MM = 210 - REPORT_MARGIN_MM * 2; // 190mm
const PORTRAIT_H_MM = 297 - REPORT_MARGIN_MM * 2; // 277mm

function esc(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Matches src/index.css (@media print) 1:1
 */
function buildPdfPrintStyles(): string {
  return `
    * {
      box-sizing: border-box;
      font-family: "TH SarabunPSK", "TH Sarabun New", "Sarabun", "Noto Sans Thai", serif;
    }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #000000;
      line-height: 1.12;
      -webkit-font-smoothing: antialiased;
    }
    .pdf-page {
      background: #ffffff;
      color: #000000;
      margin: 0;
      padding: 0;
      display: block;
    }
    .pdf-landscape {
      box-sizing: border-box;
      width: ${Math.round(LANDSCAPE_W_MM * PX_PER_MM)}px;
      padding: 0 2px;
    }
    .pdf-portrait {
      width: ${Math.round(PORTRAIT_W_MM * PX_PER_MM)}px;
      font-size: 18px;
      line-height: 1.5;
    }
    .badge-row {
      display: flex;
      justify-content: flex-end;
      margin-bottom: 2px;
    }
    .sheet-badge {
      display: inline-block;
      border: 1px solid #000000;
      padding: 1px 8px;
      font-weight: 700;
      font-size: 11.5pt;
      line-height: 1.15;
    }
    .sheet-header-block {
      text-align: center;
      margin-bottom: 2px;
      padding-top: 2px;
      padding-bottom: 1px;
      line-height: 1.08;
    }
    .sheet-header-block h2,
    .sheet-header-line {
      margin: 0;
      padding: 0;
      font-size: 16pt;
      font-weight: 700;
      line-height: 1.08;
      overflow: visible;
    }
    .sheet-header-line.is-regular {
      font-weight: 400;
    }
    .pdf-landscape .sheet-header-line {
      white-space: nowrap;
      margin-top: -1px;
      overflow: visible;
      text-overflow: clip;
    }

    table.official-table {
      width: calc(100% - 2px);
      margin: 0 auto;
      table-layout: fixed;
      border-collapse: collapse;
      color: #000000;
      font-size: 12pt;
      line-height: 1.08;
    }
    table.official-table.print-font-14 {
      font-size: 14pt;
    }
    table.official-table.print-font-12 {
      font-size: 12pt;
    }
    table.official-table th,
    table.official-table td {
      border: 1px solid #000000;
      padding: 1px 2.5px;
      line-height: 1.08;
      letter-spacing: -0.01em;
      vertical-align: middle;
    }
    table.official-table thead th {
      font-size: inherit;
      font-weight: 700;
      padding: 1.5px 2.5px;
      line-height: 1.06;
      text-align: center;
    }
    table.official-table .col-fit {
      white-space: nowrap;
    }
    table.official-table .col-desc {
      overflow-wrap: anywhere;
    }
    table.official-table td.col-receipt {
      overflow-wrap: anywhere;
      white-space: normal;
    }
    table.official-table col.col-month { width: 4%; }
    table.official-table col.col-day { width: 3.5%; }
    table.official-table col.col-desc-fixed { width: 24%; }
    table.official-table col.col-receipt { width: 5.5%; }
    table.official-table col.col-amount { width: 8.5%; }
    table.official-table col.col-balance { width: 9%; }

    .text-center { text-align: center; }
    .text-right { text-align: right; }
    .font-bold { font-weight: 700; }
    .tabular { font-variant-numeric: tabular-nums; white-space: nowrap; }

    table.official-table tr.summary-row td {
      border: none;
    }
    table.official-table tr.summary-row td.summary-label {
      border-top: 1px solid #000000;
      border-right: none;
      border-bottom: none;
      border-left: none;
    }
    table.official-table tr.summary-row td.carry-label {
      border: none;
    }
    table.official-table tr.summary-row td.summary-amt {
      border: 1px solid #000000;
      border-bottom: 3px double #000000;
    }

    .sig-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      margin-top: 8px;
      text-align: center;
      line-height: 1.15;
    }
    .sig-block {
      display: flex;
      flex-direction: column;
      align-items: center;
      line-height: 1.15;
    }
    .sig-line {
      margin: 0 0 2px 0;
      white-space: nowrap;
    }
    .sig-check {
      margin: 0 0 4px 0;
      font-weight: 700;
    }
    .sig-space {
      height: 48px;
      width: 100%;
    }
    .sig-font-16,
    .sig-font-16 *,
    .report-body-font-16,
    .report-body-font-16 * {
      font-size: 16pt;
    }
    .sig-font-14,
    .sig-font-14 *,
    .report-body-font-14,
    .report-body-font-14 * {
      font-size: 14pt;
    }
    .sheet-note {
      margin-top: 6px;
      font-size: 12pt;
      line-height: 1.12;
      color: #000000;
    }

    .pdf-landscape.compact-fit-21 table.official-table thead th {
      padding: 1px 2px;
      line-height: 1.03;
    }
    .pdf-landscape.compact-fit-21 table.official-table th,
    .pdf-landscape.compact-fit-21 table.official-table td {
      padding: 0.5px 2px;
      line-height: 1.03;
    }
    .pdf-landscape.compact-fit-21 .sig-grid {
      margin-top: 4px;
      line-height: 1.08;
    }
    .pdf-landscape.compact-fit-21 .sig-space {
      height: 36px;
    }
    .pdf-landscape.compact-fit-21 .sheet-note {
      margin-top: 3px;
    }

    .rep-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
    }
    .amt-col {
      display: inline-block;
      min-width: 120px;
      text-align: right;
    }
    .rep-sigs {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 48px;
      margin-top: 24px;
      text-align: center;
    }
    .rep-sigs .sig-block {
      min-width: 300px;
      max-width: 100%;
    }
    .rep-note {
      margin-top: 20px;
      font-size: 12.5pt;
      line-height: 1.3;
    }
  `;
}

function buildLedgerHeaderHtml(temple: TempleData, isCash: boolean, bank: BankAccount | null): string {
  const daysInMonth = getDaysInThaiMonth(temple.settings.month, temple.settings.year);
  return `
    <div class="badge-row">
      <span class="sheet-badge">${isCash ? 'แบบที่ 1 เงินสด' : 'แบบที่ 2 เงินฝากธนาคาร'}</span>
    </div>
    <div class="sheet-header-block">
      <h2>${isCash ? 'บัญชีรายรับ - บัญชีรายจ่าย (เงินสด)' : 'บัญชีรายรับ - บัญชีรายจ่าย (เงินฝากธนาคาร)'}</h2>
      <div class="sheet-header-line">${esc(temple.settings.templeName)} ${esc(temple.settings.templeAddress)}</div>
      <div class="sheet-header-line is-regular">ประจำเดือน ${esc(temple.settings.month)} พ.ศ. ${esc(temple.settings.year)}</div>
      <div class="sheet-header-line is-regular">(ตั้งแต่วันที่ 1 เดือน ${esc(temple.settings.month)} พ.ศ. ${esc(temple.settings.year)} ถึง วันที่ ${daysInMonth} เดือน ${esc(temple.settings.month)} พ.ศ. ${esc(temple.settings.year)})</div>
      ${
        !isCash && bank
          ? `<div class="sheet-header-line is-regular">ชื่อบัญชี ${esc((bank.accountName || temple.settings.templeName || '-').trim() || '-')} \u00A0\u00A0 ธนาคาร ${esc((bank.name || '-').trim().replace(/^ธนาคาร\s*/, '') || '-')} \u00A0\u00A0 สาขา ${esc((bank.branch || '-').trim().replace(/^สาขา\s*/, '') || '-')} \u00A0\u00A0 เลขที่บัญชี ${esc((bank.accountNo || '-').trim() || '-')}</div>`
          : ''
      }
    </div>
  `;
}

function buildLedgerColgroupHtml(): string {
  return `
    <colgroup>
      <col class="col-month" />
      <col class="col-day" />
      <col class="col-desc-fixed" />
      <col class="col-receipt" />
      <col class="col-amount" />
      <col class="col-month" />
      <col class="col-day" />
      <col class="col-desc-fixed" />
      <col class="col-receipt" />
      <col class="col-amount" />
      <col class="col-balance" />
    </colgroup>
  `;
}

function buildLedgerTheadHtml(year: string): string {
  return `
    <thead>
      <tr>
        <th colspan="2" class="col-fit">พ.ศ. ${esc(year)}</th>
        <th rowspan="2" class="col-desc">รายการรับ</th>
        <th rowspan="2" class="col-fit">ใบเสร็จ<br/>เลขที่</th>
        <th rowspan="2" class="col-fit">จำนวนเงิน</th>
        <th colspan="2" class="col-fit">พ.ศ. ${esc(year)}</th>
        <th rowspan="2" class="col-desc">รายการจ่าย</th>
        <th rowspan="2" class="col-fit">ใบเสร็จ<br/>เลขที่</th>
        <th rowspan="2" class="col-fit">จำนวนเงิน</th>
        <th rowspan="2" class="col-fit">เงินคงเหลือ</th>
      </tr>
      <tr>
        <th class="col-fit">เดือน</th>
        <th class="col-fit">วันที่</th>
        <th class="col-fit">เดือน</th>
        <th class="col-fit">วันที่</th>
      </tr>
    </thead>
  `;
}

function buildLedgerRowHtml(r: LedgerRow, defaultMonthAbbr: string): string {
  const abbr = THAI_MONTH_ABBR[r.month] || defaultMonthAbbr;
  const inc = r.income;
  const exp = r.expense;
  return `
    <tr>
      <td class="col-fit text-center tabular">${esc(abbr)}</td>
      <td class="col-fit text-center tabular">${esc(r.day)}</td>
      <td class="col-desc">${inc ? esc(inc.desc) : ''}</td>
      <td class="col-receipt text-center">${inc && inc.receipt?.trim() ? esc(inc.receipt) : '-'}</td>
      <td class="col-fit text-right tabular">${inc ? formatAccountingMoney(inc.amount) : '-'}</td>
      <td class="col-fit text-center tabular">${esc(abbr)}</td>
      <td class="col-fit text-center tabular">${esc(r.day)}</td>
      <td class="col-desc">${exp ? esc(exp.desc) : ''}</td>
      <td class="col-receipt text-center">${exp && exp.receipt?.trim() ? esc(exp.receipt) : '-'}</td>
      <td class="col-fit text-right tabular">${exp ? formatAccountingMoney(exp.amount) : '-'}</td>
      <td class="col-fit text-right tabular font-bold">${formatAccountingMoney(r.balance)}</td>
    </tr>
  `;
}

function buildLedgerSummaryRowsHtml(totalIncome: number, totalExpense: number, balance: number): string {
  return `
    <tr class="font-bold summary-row">
      <td colspan="4" class="text-right summary-label">รวมรายรับ</td>
      <td class="text-right tabular summary-amt">${formatAccountingMoney(totalIncome)}</td>
      <td colspan="4" class="text-right summary-label">รวมรายจ่าย</td>
      <td class="text-right tabular summary-amt">${formatAccountingMoney(totalExpense)}</td>
      <td class="text-right tabular summary-amt">${formatAccountingMoney(balance)}</td>
    </tr>
    <tr class="font-bold summary-row">
      <td colspan="10" class="text-right carry-label">ยอดคงเหลือยกไป</td>
      <td class="text-right tabular summary-amt">${formatAccountingMoney(balance)}</td>
    </tr>
  `;
}

function buildLedgerFooterHtml(temple: TempleData, sigFontSizePt: 14 | 16): string {
  return `
    <div class="sig-grid sig-font-${sigFontSizePt}">
      <div class="sig-block">
        <p class="sig-line">ลงชื่อ.................................................ผู้จัดทำบัญชี</p>
        <div>${esc(formatParenName(temple.settings.preparerName))}</div>
        <div>${esc(temple.settings.preparerRole)}</div>
      </div>
      <div class="sig-block">
        <p class="sig-check">ตรวจถูกต้องแล้ว</p>
        <div class="sig-space"></div>
        <div>${esc(formatParenName(temple.settings.abbotName))}</div>
        <div>${esc(temple.settings.abbotRole)}</div>
      </div>
    </div>
    <div class="sheet-note"><strong>หมายเหตุ:</strong> กำหนดให้รายงาน 1 ตาราง เท่ากับ 1 เดือน</div>
  `;
}

let cachedFontCssPromise: Promise<string> | null = null;

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return window.btoa(binary);
}

async function getEmbeddedSarabunFontCss(): Promise<string> {
  if (!cachedFontCssPromise) {
    cachedFontCssPromise = (async () => {
      // 1) Primary: inline genuine bundled TH SarabunPSK (identical on mobile & desktop, works offline)
      try {
        const localEntries: Array<{ url: string; weight: number }> = [
          { url: '/fonts/THSarabunPSK-Regular.ttf', weight: 400 },
          { url: '/fonts/THSarabunPSK-Bold.ttf', weight: 700 },
        ];
        const localBlocks: string[] = [];
        for (const entry of localEntries) {
          const res = await fetch(entry.url);
          if (!res.ok) continue;
          const buf = await res.arrayBuffer();
          const dataUri = `data:font/truetype;base64,${arrayBufferToBase64(buf)}`;
          localBlocks.push(
            `@font-face { font-family: "TH SarabunPSK"; src: url("${dataUri}") format("truetype"); font-weight: ${entry.weight}; font-style: normal; font-display: block; }`
          );
        }
        if (localBlocks.length === localEntries.length) {
          return localBlocks.join('\n');
        }
      } catch {
        // Fall through to Google Fonts Sarabun backup
      }

      // 2) Fallback: inline Google Fonts Sarabun if local font files are unavailable
      try {
        const cssRes = await fetch(
          'https://fonts.googleapis.com/css2?family=Sarabun:wght@400;700&display=swap',
          { mode: 'cors' }
        );
        if (!cssRes.ok) return '';
        const rawCss = await cssRes.text();
        const blocks = rawCss.match(/\/\*[^*]*\*\/\s*@font-face\s*\{[^}]*\}/g) || [];
        const selected = blocks.filter((b) => /\/\*\s*(thai|latin)\s*\*\//i.test(b));
        const sourceBlocks = selected.length > 0 ? selected : rawCss.match(/@font-face\s*\{[^}]*\}/g) || [];

        const inlinedBlocks: string[] = [];
        for (const block of sourceBlocks) {
          const match = block.match(/url\((https:\/\/[^)]+)\)/);
          if (!match) continue;
          const url = match[1];
          try {
            const fontRes = await fetch(url, { mode: 'cors' });
            if (!fontRes.ok) continue;
            const mime = url.endsWith('.woff2')
              ? 'font/woff2'
              : url.endsWith('.woff')
                ? 'font/woff'
                : 'font/truetype';
            const buf = await fontRes.arrayBuffer();
            const dataUri = `data:${mime};base64,${arrayBufferToBase64(buf)}`;
            // Only keep blocks whose font URL was successfully inlined (no external URLs in SVG)
            inlinedBlocks.push(block.replace(url, dataUri));
          } catch {
            // Skip unfetched block so SVG never contains external URLs
          }
        }
        return inlinedBlocks.join('\n');
      } catch {
        return '';
      }
    })();
  }
  return cachedFontCssPromise;
}

async function waitForIframeFonts(doc: Document): Promise<void> {
  await Promise.race([
    (async () => {
      if (doc.fonts) {
        await Promise.allSettled([
          doc.fonts.load('400 16px "TH SarabunPSK"'),
          doc.fonts.load('700 16px "TH SarabunPSK"'),
        ]);
        await doc.fonts.ready;
      }
      await new Promise((r) => window.setTimeout(r, 80));
    })(),
    new Promise((r) => window.setTimeout(r, 2500)),
  ]);
}

async function createIsolatedIframe(widthPx: number, heightPx: number, fontCss: string): Promise<HTMLIFrameElement> {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.left = '0';
  iframe.style.top = '0';
  iframe.style.width = `${widthPx}px`;
  iframe.style.height = `${heightPx}px`;
  iframe.style.border = '0';
  iframe.style.opacity = '0.001';
  iframe.style.pointerEvents = 'none';
  iframe.style.zIndex = '-9999';
  iframe.setAttribute('aria-hidden', 'true');
  iframe.setAttribute('sandbox', 'allow-same-origin');
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument;
  if (!doc) {
    iframe.remove();
    throw new Error('ไม่สามารถเตรียมหน้าสำหรับสร้าง PDF ได้');
  }

  const safeFontCss = fontCss.replace(/<\/style/gi, '<\\/style');
  doc.open();
  doc.write(`<!doctype html>
    <html lang="th">
      <head>
        <meta charset="UTF-8" />
        <style>${safeFontCss}\n${buildPdfPrintStyles()}</style>
      </head>
      <body></body>
    </html>`);
  doc.close();

  await waitForIframeFonts(doc);
  return iframe;
}

async function renderViaSvgForeignObject(
  el: HTMLElement,
  widthPx: number,
  heightPx: number,
  embeddedFontCss: string
): Promise<HTMLCanvasElement> {
  const serializer = new XMLSerializer();
  const serializedNode = serializer.serializeToString(el);
  const safeCss = `${embeddedFontCss}\n${buildPdfPrintStyles()}`.replace(/\]\]>/g, ']]&gt;');

  // Explicit pixel width & height on foreignObject (required by Chromium/Safari for exact sizing)
  const svgMarkup =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${widthPx}" height="${heightPx}" viewBox="0 0 ${widthPx} ${heightPx}">` +
    `<foreignObject x="0" y="0" width="${widthPx}" height="${heightPx}">` +
    `<div xmlns="http://www.w3.org/1999/xhtml" style="margin:0;padding:0;background:#ffffff;width:${widthPx}px;height:${heightPx}px;overflow:visible;">` +
    `<style><![CDATA[${safeCss}]]></style>` +
    serializedNode +
    `</div></foreignObject></svg>`;

  const svgDataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`;

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.decoding = 'sync';
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('SVG foreignObject render failed'));
    image.src = svgDataUrl;
  });

  if (typeof img.decode === 'function') {
    await img.decode().catch(() => {});
  }

  const scale = 2.5;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(widthPx * scale);
  canvas.height = Math.round(heightPx * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas context unavailable');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.scale(scale, scale);
  ctx.drawImage(img, 0, 0, widthPx, heightPx);

  // Verify canvas is not tainted
  canvas.toDataURL('image/png');
  return canvas;
}

async function captureElementToCanvas(
  el: HTMLElement,
  targetWidthPx: number,
  embeddedFontCss: string
): Promise<HTMLCanvasElement> {
  const w = Math.max(targetWidthPx, Math.ceil(el.scrollWidth));
  const h = Math.ceil(Math.max(el.getBoundingClientRect().height, el.scrollHeight)) + 4;

  try {
    return await renderViaSvgForeignObject(el, w, h, embeddedFontCss);
  } catch {
    return html2canvas(el, {
      scale: 2,
      backgroundColor: '#ffffff',
      useCORS: true,
      logging: false,
      width: w,
      height: h,
      windowWidth: w,
      windowHeight: h,
      x: 0,
      y: 0,
      scrollX: 0,
      scrollY: 0,
    });
  }
}

function addCanvasPageToPdf(
  pdf: jsPDF,
  canvas: HTMLCanvasElement,
  orientation: 'landscape' | 'portrait',
  isFirstPage: boolean,
  topMarginMm?: number
): void {
  if (!isFirstPage) {
    pdf.addPage('a4', orientation);
  }
  const sideMarginMm = orientation === 'landscape' ? LEDGER_MARGIN_MM : REPORT_MARGIN_MM;
  const bottomMarginMm = orientation === 'landscape' ? LEDGER_MARGIN_MM : REPORT_MARGIN_MM;
  const effectiveTopMm = topMarginMm ?? sideMarginMm;
  const maxW = orientation === 'landscape' ? LANDSCAPE_W_MM : PORTRAIT_W_MM;
  const maxH =
    orientation === 'landscape'
      ? 210 - effectiveTopMm - bottomMarginMm
      : 297 - effectiveTopMm - bottomMarginMm;

  let drawW = maxW;
  let drawH = (canvas.height * drawW) / canvas.width;
  if (drawH > maxH) {
    drawH = maxH;
    drawW = (canvas.width * drawH) / canvas.height;
  }

  const x = sideMarginMm + (maxW - drawW) / 2;
  const y = effectiveTopMm;
  const imgData = canvas.toDataURL('image/png');
  pdf.addImage(imgData, 'PNG', x, y, drawW, drawH, undefined, 'FAST');
}

async function renderLedgerPagesToPdf(
  pdf: jsPDF,
  temple: TempleData,
  isCash: boolean,
  bank: BankAccount | null,
  hasStartedPdf: boolean,
  embeddedFontCss: string
): Promise<boolean> {
  const carry = isCash ? Number(temple.cash.carryForward || 0) : Number(bank?.carryForward || 0);
  const items = isCash ? temple.cash.items : bank?.items || [];
  const ledger = calculateLedger(carry, items);
  const monthAbbr = THAI_MONTH_ABBR[temple.settings.month] || temple.settings.month;
  const rows = buildLedgerRows(carry, items, temple.settings.month, temple.settings.year);
  const printFontSizePt = getLedgerPrintFontSizePt(rows);
  const sigFontSizePt = printFontSizePt === 14 ? 16 : 14;

  const isCompactSingleFit = rows.length >= 18 && rows.length <= MAX_SINGLE_PAGE_ROWS;
  const compactClass = isCompactSingleFit ? ' compact-fit-21' : '';
  const pageWPx = Math.round(LANDSCAPE_W_MM * PX_PER_MM);
  const firstPageMaxHPx = Math.floor(LANDSCAPE_H_MM * PX_PER_MM) - 4;
  const contPageMaxHPx = Math.floor(LANDSCAPE_CONT_H_MM * PX_PER_MM) - 4;
  const headerHtml = buildLedgerHeaderHtml(temple, isCash, bank);
  const theadHtml = buildLedgerTheadHtml(temple.settings.year);
  const summaryHtml = buildLedgerSummaryRowsHtml(ledger.totalIncome, ledger.totalExpense, ledger.balance);
  const footerHtml = buildLedgerFooterHtml(temple, sigFontSizePt);

  const iframe = await createIsolatedIframe(pageWPx, 1200, embeddedFontCss);
  try {
    const doc = iframe.contentDocument!;
    const body = doc.body;

    const pages: LedgerRow[][] = [];
    if (rows.length <= MAX_SINGLE_PAGE_ROWS) {
      // Explicit rule: up to 21 rows (including 21) always print everything together on 1 single page
      pages.push([...rows]);
    } else {
      body.innerHTML = `
        <div class="pdf-page pdf-landscape${compactClass}" id="measure-wrap">
          <div id="m-header">${headerHtml}</div>
          <table class="official-table print-font-${printFontSizePt}" id="m-table">
            ${buildLedgerColgroupHtml()}
            ${theadHtml}
            <tbody id="m-tbody">
              ${rows.map((r) => buildLedgerRowHtml(r, monthAbbr)).join('')}
              ${summaryHtml}
            </tbody>
          </table>
          <div id="m-footer">${footerHtml}</div>
        </div>
      `;

      await new Promise((r) => window.requestAnimationFrame(() => window.requestAnimationFrame(r)));

      const headerH = doc.getElementById('m-header')!.getBoundingClientRect().height;
      const theadH = doc.querySelector('#m-table thead')!.getBoundingClientRect().height;
      const allTrs = Array.from(doc.querySelectorAll('#m-tbody > tr'));
      const dataRowHeights = rows.map((_, i) => allTrs[i].getBoundingClientRect().height);
      const summaryH = allTrs
        .slice(rows.length)
        .reduce((sum, tr) => sum + tr.getBoundingClientRect().height, 0);
      const footerH = doc.getElementById('m-footer')!.getBoundingClientRect().height;

      let current: LedgerRow[] = [];
      let usedH = headerH + theadH;

      for (let i = 0; i < rows.length; i += 1) {
        const rowH = dataRowHeights[i];
        const isFirstPage = pages.length === 0;
        const activeMaxH = isFirstPage ? firstPageMaxHPx : contPageMaxHPx;
        const hitFirstPageRowCap = isFirstPage && current.length >= FIRST_PAGE_SPLIT_ROWS;
        if (current.length > 0 && (hitFirstPageRowCap || usedH + rowH > activeMaxH)) {
          pages.push(current);
          current = [rows[i]];
          usedH = theadH + rowH;
        } else {
          current.push(rows[i]);
          usedH += rowH;
        }
      }
      if (current.length > 0) {
        pages.push(current);
      }

      const footerBundleH = summaryH + footerH + 8;
      const lastPageMaxH = pages.length <= 1 ? firstPageMaxHPx : contPageMaxHPx;
      if (pages.length > 0 && usedH + footerBundleH > lastPageMaxH) {
        const lastPage = pages[pages.length - 1];
        if (lastPage.length > 1) {
          const movedRow = lastPage.pop()!;
          pages.push([movedRow]);
        } else {
          pages.push([]);
        }
      }
    }

    let firstPageFlag = !hasStartedPdf;
    for (let pIdx = 0; pIdx < pages.length; pIdx += 1) {
      const pageRows = pages[pIdx];
      const isFirstSheetPage = pIdx === 0;
      const isLastSheetPage = pIdx === pages.length - 1;

      body.innerHTML = `
        <div class="pdf-page pdf-landscape${compactClass}" id="render-page">
          ${isFirstSheetPage ? headerHtml : ''}
          <table class="official-table print-font-${printFontSizePt}">
            ${buildLedgerColgroupHtml()}
            ${theadHtml}
            <tbody>
              ${pageRows.map((r) => buildLedgerRowHtml(r, monthAbbr)).join('')}
              ${isLastSheetPage ? summaryHtml : ''}
            </tbody>
          </table>
          ${isLastSheetPage ? footerHtml : ''}
        </div>
      `;

      await new Promise((r) => window.requestAnimationFrame(() => window.requestAnimationFrame(r)));
      const pageEl = doc.getElementById('render-page')!;
      const pageH = Math.ceil(pageEl.scrollHeight) + 8;
      iframe.style.height = `${pageH}px`;
      const canvas = await captureElementToCanvas(pageEl, pageWPx, embeddedFontCss);
      const topMarginMm = isFirstSheetPage ? LEDGER_MARGIN_MM : LEDGER_CONT_TOP_MARGIN_MM;
      addCanvasPageToPdf(pdf, canvas, 'landscape', firstPageFlag, topMarginMm);
      firstPageFlag = false;
    }

    return true;
  } finally {
    iframe.remove();
  }
}

async function renderReportPagesToPdf(
  pdf: jsPDF,
  temple: TempleData,
  embeddedFontCss: string
): Promise<void> {
  const cashLedger = calculateLedger(temple.cash.carryForward, temple.cash.items);
  const bankLedgers = temple.banks.map((bank) => ({
    bank,
    ledger: calculateLedger(bank.carryForward, bank.items),
  }));
  const grandTotal =
    cashLedger.balance + bankLedgers.reduce((sum, e) => sum + e.ledger.balance, 0);
  const daysInMonth = getDaysInThaiMonth(temple.settings.month, temple.settings.year);
  const sigFontSizePt = getReportSigFontSizePt(temple.banks.length);

  const bankItemHtmls = bankLedgers.map(
    ({ bank, ledger }, idx) => `
      <div class="report-body-font-${sigFontSizePt}" style="padding-left:28px;margin-bottom:8px;">
        <div>2.${idx + 1} ธนาคาร${esc(bank.name)} สาขา${esc(bank.branch)}</div>
        <div class="rep-row">
          <span>เลขที่บัญชี ${esc(bank.accountNo)}</span>
          <span class="tabular">จำนวน <strong class="amt-col">${formatMoney(ledger.balance)}</strong> บาท</span>
        </div>
      </div>`
  );

  const headerHtml = `
    <div class="badge-row" style="margin-bottom:12px;">
      <span class="sheet-badge">แบบที่ 3 รายงานเงินคงเหลือ</span>
    </div>
    <div class="sheet-header-block" style="margin-bottom:20px;">
      <h2>รายงานเงินคงเหลือของวัด</h2>
      <div class="sheet-header-line">${esc(temple.settings.templeName)} ${esc(temple.settings.templeAddress)}</div>
      <div class="sheet-header-line is-regular">ณ วันที่ ${daysInMonth} เดือน ${esc(temple.settings.month)} พ.ศ. ${esc(temple.settings.year)} (ณ วันสุดท้ายของเดือน)</div>
      <div class="sheet-header-line is-regular">----------------------------------------</div>
    </div>
    <div class="report-body-font-${sigFontSizePt}">
      <div class="rep-row font-bold" style="margin-bottom:8px;">
        <span>1. เงินสด / เช็ค</span>
        <span class="tabular">จำนวน <strong class="amt-col">${formatMoney(cashLedger.balance)}</strong> บาท</span>
      </div>
      <div class="font-bold" style="margin-bottom:6px;">2. เงินฝากธนาคาร</div>
    </div>
  `;

  const totalHtml = `
    <div class="report-body-font-${sigFontSizePt}">
      <div class="rep-row font-bold" style="margin-top:14px;">
        <span>3. รวมทั้งสิ้น</span>
        <span class="tabular">จำนวน <strong class="amt-col">${formatMoney(grandTotal)}</strong> บาท</span>
      </div>
      <div class="text-center font-bold" style="margin-top:10px;">
        ตัวอักษร (${esc(thaiBahtText(grandTotal))})
      </div>
    </div>
  `;

  const footerHtml = `
    <div class="rep-sigs sig-font-${sigFontSizePt}">
      <div class="sig-block">
        <p class="sig-line">ลงชื่อ.................................................ผู้จัดทำบัญชี</p>
        <div>${esc(formatParenName(temple.settings.preparerName))}</div>
        <div>${esc(temple.settings.preparerRole)}</div>
      </div>
      <div class="sig-block">
        <p class="sig-line">ลงชื่อ.................................................ผู้รับรอง</p>
        <div>${esc(formatParenName(temple.settings.abbotName))}</div>
        <div>${esc(temple.settings.abbotRole)}</div>
      </div>
    </div>
    <div class="rep-note" style="display:flex;align-items:flex-start;gap:8px;">
      <div class="font-bold" style="flex-shrink:0;white-space:nowrap;">หมายเหตุ :</div>
      <div style="font-weight:400;">
        <div>1. รายงานเฉพาะส่วนที่เป็นเงินสดของวัด / เช็คในนามชื่อวัด / บัญชีเงินฝากธนาคารชื่อวัด</div>
        <div>2. รายงานทุกบัญชีที่ชื่อบัญชีเป็นชื่อวัด</div>
      </div>
    </div>
  `;

  const pageWPx = Math.round(PORTRAIT_W_MM * PX_PER_MM);
  const contentMaxHPx = Math.floor(PORTRAIT_H_MM * PX_PER_MM) - 6;
  const iframe = await createIsolatedIframe(pageWPx, 1400, embeddedFontCss);
  try {
    const doc = iframe.contentDocument!;
    const body = doc.body;

    body.innerHTML = `
      <div class="pdf-page pdf-portrait">
        <div id="r-header">${headerHtml}</div>
        <div id="r-banks">${bankItemHtmls.join('')}</div>
        <div id="r-total">${totalHtml}</div>
        <div id="r-footer">${footerHtml}</div>
      </div>
    `;

    await new Promise((r) => window.requestAnimationFrame(() => window.requestAnimationFrame(r)));

    const headerH = doc.getElementById('r-header')!.getBoundingClientRect().height;
    const bankNodes = Array.from(doc.querySelectorAll('#r-banks > div'));
    const bankHeights = bankNodes.map((el) => el.getBoundingClientRect().height);
    const totalH = doc.getElementById('r-total')!.getBoundingClientRect().height;
    const footerH = doc.getElementById('r-footer')!.getBoundingClientRect().height;

    const pages: string[][] = [];
    let cur: string[] = [];
    let usedH = headerH;

    for (let i = 0; i < bankItemHtmls.length; i += 1) {
      const h = bankHeights[i] + 8;
      if (cur.length > 0 && usedH + h > contentMaxHPx) {
        pages.push(cur);
        cur = [bankItemHtmls[i]];
        usedH = h;
      } else {
        cur.push(bankItemHtmls[i]);
        usedH += h;
      }
    }
    pages.push(cur);

    if (usedH + totalH + footerH > contentMaxHPx) {
      pages.push([]);
    }

    for (let pIdx = 0; pIdx < pages.length; pIdx += 1) {
      const isFirst = pIdx === 0;
      const isLast = pIdx === pages.length - 1;
      body.innerHTML = `
        <div class="pdf-page pdf-portrait" id="render-report-page">
          ${isFirst ? headerHtml : ''}
          ${pages[pIdx].join('')}
          ${isLast ? totalHtml + footerHtml : ''}
        </div>
      `;
      await new Promise((r) => window.requestAnimationFrame(() => window.requestAnimationFrame(r)));
      const pageEl = doc.getElementById('render-report-page')!;
      const pageH = Math.ceil(pageEl.scrollHeight) + 8;
      iframe.style.height = `${pageH}px`;
      const canvas = await captureElementToCanvas(pageEl, pageWPx, embeddedFontCss);
      addCanvasPageToPdf(pdf, canvas, 'portrait', pIdx === 0);
    }
  } finally {
    iframe.remove();
  }
}

export async function exportOfficialFormPdf(
  temple: TempleData,
  mode: PdfExportMode,
  bank: BankAccount | null = null
): Promise<string> {
  const isPortrait = mode === 'report';
  const titleMap: Record<PdfExportMode, string> = {
    cash: `แบบที่1-เงินสด-${temple.settings.templeName}-${temple.settings.month}-${temple.settings.year}`,
    bank_single: `แบบที่2-ธ.${bank?.name || 'ธนาคาร'}-${temple.settings.templeName}-${temple.settings.month}-${temple.settings.year}`,
    bank_all: `แบบที่2-ทุกบัญชี-${temple.settings.templeName}-${temple.settings.month}-${temple.settings.year}`,
    report: `แบบที่3-รายงานเงินคงเหลือ-${temple.settings.templeName}-${temple.settings.month}-${temple.settings.year}`,
  };
  const safeFilename = titleMap[mode].replace(/[\\/:*?"<>|]/g, '-').trim();
  const filename = `${safeFilename}.pdf`;

  const embeddedFontCss = await getEmbeddedSarabunFontCss();

  const pdf = new jsPDF({
    orientation: isPortrait ? 'portrait' : 'landscape',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  if (mode === 'cash') {
    await renderLedgerPagesToPdf(pdf, temple, true, null, false, embeddedFontCss);
  } else if (mode === 'bank_single') {
    await renderLedgerPagesToPdf(pdf, temple, false, bank, false, embeddedFontCss);
  } else if (mode === 'bank_all') {
    let started = false;
    for (const b of temple.banks) {
      started = await renderLedgerPagesToPdf(pdf, temple, false, b, started, embeddedFontCss);
    }
  } else {
    await renderReportPagesToPdf(pdf, temple, embeddedFontCss);
  }

  pdf.save(filename);
  return filename;
}

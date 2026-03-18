import { Injectable } from '@nestjs/common';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const PDFDocument = require('pdfkit') as typeof import('pdfkit');

export interface ReportRow {
  date: string;
  account: string;
  provider: string;
  service: string;
  region: string;
  resourceId: string;
  amount: number;
  currency: string;
  usageQuantity: number | string;
  unit: string;
}

export interface PdfReportMeta {
  reportName: string;
  organizationName?: string;
  startDate: string;
  endDate: string;
  generatedAt: Date;
}

const BLUE = '#2563EB';
const DARK = '#111827';
const GRAY = '#6B7280';
const LIGHT_GRAY = '#F3F4F6';
const WHITE = '#FFFFFF';
const ROW_ALT = '#F9FAFB';

@Injectable()
export class PdfExporter {
  export(rows: ReportRow[], meta: PdfReportMeta): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ margin: 48, size: 'A4', compress: true, bufferPages: true });
      const chunks: Buffer[] = [];

      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const pageWidth = doc.page.width - 96; // margins

      // ── Header bar ──────────────────────────────────────────────
      doc.rect(0, 0, doc.page.width, 72).fill(BLUE);

      // Logo — rounded square with F
      doc.roundedRect(46, 18, 36, 36, 8).fill(WHITE);
      doc
        .fontSize(20)
        .font('Helvetica-Bold')
        .fillColor(BLUE)
        .text('F', 55, 26);

      // Title
      doc
        .fontSize(18)
        .font('Helvetica-Bold')
        .fillColor(WHITE)
        .text('Flareo', 92, 20);

      doc
        .fontSize(10)
        .font('Helvetica')
        .fillColor('rgba(255,255,255,0.8)')
        .text('Cloud Cost Intelligence', 92, 41);

      // Report name (right aligned)
      doc
        .fontSize(11)
        .font('Helvetica-Bold')
        .fillColor(WHITE)
        .text(meta.reportName, 0, 20, { align: 'right', width: doc.page.width - 48 });

      doc
        .fontSize(9)
        .font('Helvetica')
        .fillColor('rgba(255,255,255,0.8)')
        .text(`Generated ${meta.generatedAt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}`, 0, 38, { align: 'right', width: doc.page.width - 48 });

      // ── Meta row ────────────────────────────────────────────────
      const metaY = 88;
      doc.rect(48, metaY, pageWidth, 40).fill(LIGHT_GRAY);

      const metaItems = [
        { label: 'Period', value: `${meta.startDate} to ${meta.endDate}` },
        { label: 'Records', value: rows.length.toLocaleString() },
        { label: 'Total Cost', value: this.formatCurrency(rows.reduce((s, r) => s + r.amount, 0), rows[0]?.currency ?? 'INR') },
      ];

      metaItems.forEach((item, i) => {
        const x = 60 + i * (pageWidth / 3);
        doc.fontSize(8).font('Helvetica').fillColor(GRAY).text(item.label.toUpperCase(), x, metaY + 8);
        doc.fontSize(11).font('Helvetica-Bold').fillColor(DARK).text(item.value, x, metaY + 20);
      });

      // ── Summary by service ───────────────────────────────────────
      const summaryY = 148;
      doc.fontSize(12).font('Helvetica-Bold').fillColor(DARK).text('Cost by Service', 48, summaryY);
      doc.moveTo(48, summaryY + 16).lineTo(48 + pageWidth, summaryY + 16).stroke(LIGHT_GRAY);

      const serviceMap = new Map<string, number>();
      for (const r of rows) {
        serviceMap.set(r.service, (serviceMap.get(r.service) ?? 0) + r.amount);
      }
      const services = [...serviceMap.entries()].sort((a, b) => b[1] - a[1]);
      const totalAmount = rows.reduce((s, r) => s + r.amount, 0);
      const currency = rows[0]?.currency ?? 'INR';

      let sy = summaryY + 24;
      const barMaxWidth = pageWidth * 0.45;

      services.slice(0, 8).forEach(([service, amount], i) => {
        const pct = totalAmount > 0 ? amount / totalAmount : 0;
        const barW = barMaxWidth * pct;
        const rowColor = i % 2 === 0 ? WHITE : ROW_ALT;

        doc.rect(48, sy - 4, pageWidth, 22).fill(rowColor);
        doc.fontSize(9).font('Helvetica').fillColor(DARK).text(service, 56, sy + 2, { width: 160, ellipsis: true });

        // Bar
        doc.rect(220, sy + 2, barW, 10).fill(BLUE);
        doc.rect(220, sy + 2, barMaxWidth, 10).stroke(LIGHT_GRAY);

        doc.fontSize(9).font('Helvetica-Bold').fillColor(DARK)
          .text(this.formatCurrency(amount, currency), 220 + barMaxWidth + 8, sy + 2);

        doc.fontSize(8).font('Helvetica').fillColor(GRAY)
          .text(`${(pct * 100).toFixed(1)}%`, 220 + barMaxWidth + 72, sy + 2);

        sy += 22;
      });

      // ── Detailed table ───────────────────────────────────────────
      const tableY = sy + 24;
      doc.fontSize(12).font('Helvetica-Bold').fillColor(DARK).text('Detailed Breakdown', 48, tableY);
      doc.moveTo(48, tableY + 16).lineTo(48 + pageWidth, tableY + 16).stroke(LIGHT_GRAY);

      const cols = [
        { label: 'Date', width: 68 },
        { label: 'Account', width: 90 },
        { label: 'Service', width: 110 },
        { label: 'Region', width: 80 },
        { label: 'Amount', width: 80 },
      ];

      let ty = tableY + 24;

      // Table header
      doc.rect(48, ty - 4, pageWidth, 20).fill(DARK);
      let cx = 56;
      cols.forEach(col => {
        doc.fontSize(8).font('Helvetica-Bold').fillColor(WHITE).text(col.label, cx, ty + 2, { width: col.width });
        cx += col.width;
      });
      ty += 20;

      // Table rows
      for (let i = 0; i < rows.length; i++) {
        if (ty > doc.page.height - 80) {
          doc.addPage();
          ty = 48;

          // Repeat header on new page
          doc.rect(48, ty - 4, pageWidth, 20).fill(DARK);
          cx = 56;
          cols.forEach(col => {
            doc.fontSize(8).font('Helvetica-Bold').fillColor(WHITE).text(col.label, cx, ty + 2, { width: col.width });
            cx += col.width;
          });
          ty += 20;
        }

        const row = rows[i]!;
        const rowBg = i % 2 === 0 ? WHITE : ROW_ALT;
        doc.rect(48, ty - 2, pageWidth, 16).fill(rowBg);

        cx = 56;
        const cells = [row.date, row.account, row.service, row.region || '-', this.formatCurrency(row.amount, row.currency)];
        cells.forEach((cell, ci) => {
          const isAmount = ci === 4;
          doc
            .fontSize(8)
            .font(isAmount ? 'Helvetica-Bold' : 'Helvetica')
            .fillColor(isAmount ? BLUE : DARK)
            .text(String(cell), cx, ty + 2, { width: cols[ci]!.width, ellipsis: true });
          cx += cols[ci]!.width;
        });

        ty += 16;
      }

      // ── Footer ──────────────────────────────────────────────────
      const pages = doc.bufferedPageRange();
      for (let p = 0; p < pages.count; p++) {
        doc.switchToPage(p);
        doc
          .fontSize(8)
          .font('Helvetica')
          .fillColor(GRAY)
          .text(
            `Flareo Cloud Cost Intelligence  ·  Page ${p + 1} of ${pages.count}  ·  flareo.in`,
            48,
            doc.page.height - 32,
            { align: 'center', width: pageWidth },
          );
      }

      doc.end();
    });
  }

  private formatCurrency(amount: number, currency: string): string {
    const prefix = currency === 'INR' ? 'Rs.' : '$';
    return `${prefix} ${amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
}

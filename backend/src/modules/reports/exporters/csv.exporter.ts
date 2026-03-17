import { Injectable } from '@nestjs/common';

export interface CsvRow {
  [key: string]: string | number | boolean | null | undefined;
}

@Injectable()
export class CsvExporter {
  export(rows: CsvRow[]): string {
    if (rows.length === 0) return '';

    const headers = Object.keys(rows[0]!);
    const csvLines = [headers.join(',')];

    for (const row of rows) {
      const line = headers
        .map((h) => {
          const value = row[h];
          if (value === null || value === undefined) return '';
          const str = String(value);
          // Escape quotes and wrap in quotes if contains comma/newline/quote
          if (str.includes(',') || str.includes('"') || str.includes('\n')) {
            return `"${str.replace(/"/g, '""')}"`;
          }
          return str;
        })
        .join(',');
      csvLines.push(line);
    }

    return csvLines.join('\n');
  }

  exportWithHeaders(headers: string[], rows: (string | number)[][]): string {
    const lines = [headers.join(',')];
    for (const row of rows) {
      lines.push(row.map((v) => String(v)).join(','));
    }
    return lines.join('\n');
  }
}

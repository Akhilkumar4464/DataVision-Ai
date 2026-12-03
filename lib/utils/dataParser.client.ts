import * as XLSX from 'xlsx';
import { ParsedData, parseCSVText, parseNumericValue } from './dataParser';

export type { ParsedData };
export { parseNumericValue, parseCSVText };

export async function parseExcel(file: File): Promise<ParsedData> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
  const data = XLSX.utils.sheet_to_json(firstSheet, { header: 1, defval: '' }) as any[][];

  const nonEmpty = data.filter((row) => Array.isArray(row) && row.some((cell) => String(cell ?? '').trim() !== ''));

  if (nonEmpty.length === 0) {
    throw new Error('Excel file is empty');
  }

  const rawColumns = (nonEmpty[0] as any[]).map((c, idx) => {
    const s = String(c ?? '').trim();
    return s || `Column_${idx + 1}`;
  });

  const seen = new Map<string, number>();
  const columns = rawColumns.map((col) => {
    const count = seen.get(col) || 0;
    seen.set(col, count + 1);
    return count === 0 ? col : `${col}_${count + 1}`;
  });

  const rows = nonEmpty.slice(1).map((row) => {
    const padded = row.slice(0, columns.length);
    while (padded.length < columns.length) padded.push('');
    return padded;
  });

  return {
    columns,
    rows,
    metadata: {
      fileName: file.name,
      fileType: file.name.endsWith('.xls') ? 'xls' : 'xlsx',
      rowCount: rows.length,
      columnCount: columns.length,
    },
  };
}

export async function parseCSV(file: File): Promise<ParsedData> {
  const text = await file.text();
  return parseCSVText(text, file.name);
}

export async function parseFile(file: File): Promise<ParsedData> {
  const fileType = file.type || '';
  const fileName = file.name.toLowerCase();

  if (fileType.includes('spreadsheet') || fileName.endsWith('.xlsx') || fileName.endsWith('.xls')) {
    return parseExcel(file);
  } else if (fileType.includes('csv') || fileName.endsWith('.csv') || fileName.endsWith('.tsv')) {
    return parseCSV(file);
  } else {
    throw new Error('Please use parseFileWithAPI for PDF and DOCX files');
  }
}

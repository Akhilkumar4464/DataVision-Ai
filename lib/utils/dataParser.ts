import * as XLSX from 'xlsx';

export interface ParsedData {
  columns: string[];
  rows: any[][];
  metadata?: {
    fileName: string;
    fileType: string;
    rowCount: number;
    columnCount: number;
  };
}

/**
 * Parse a cell value into a finite number, handling currency symbols,
 * thousands separators, percentages, and accounting parentheses e.g. "(1,200)".
 */
export function parseNumericValue(value: any): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  if (value === null || value === undefined || typeof value === 'boolean') {
    return null;
  }
  const raw = String(value).trim();
  if (!raw || raw === '-' || raw === 'N/A' || raw === 'null' || raw === 'undefined') {
    return null;
  }

  // Handle accounting negatives like ($1,234.50)
  const isAccountingNeg = raw.startsWith('(') && raw.endsWith(')');
  let cleaned = isAccountingNeg ? raw.slice(1, -1).trim() : raw;

  // Strip common currency symbols, percent sign, spaces, commas
  cleaned = cleaned.replace(/^[$€£¥₹\s]+|[\s%]+$/g, '').replace(/,/g, '');

  if (!/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(cleaned)) {
    return null;
  }

  const num = Number(cleaned);
  if (!Number.isFinite(num)) return null;
  return isAccountingNeg ? -num : num;
}

/**
 * Detect the delimiter of a CSV/TSV string from its header / sample lines.
 */
function detectDelimiter(sample: string): string {
  const candidates = [',', ';', '\t', '|'];
  const firstLines = sample.split(/\r?\n/).slice(0, 5).filter((l) => l.trim().length > 0);
  if (firstLines.length === 0) return ',';

  let bestDelimiter = ',';
  let bestScore = -1;

  for (const delim of candidates) {
    const counts = firstLines.map((line) => {
      let inQuotes = false;
      let count = 0;
      for (let i = 0; i < line.length; i++) {
        if (line[i] === '"') inQuotes = !inQuotes;
        else if (line[i] === delim && !inQuotes) count++;
      }
      return count;
    });
    const avg = counts.reduce((a, b) => a + b, 0) / counts.length;
    const consistent = counts.every((c) => c === counts[0] && c > 0);
    const score = avg + (consistent ? 5 : 0);
    if (avg > 0 && score > bestScore) {
      bestScore = score;
      bestDelimiter = delim;
    }
  }

  return bestDelimiter;
}

/**
 * Robust RFC-4180 CSV/TSV parser handling quoted newlines, escaped quotes (""), and BOM.
 */
export function parseCSVText(rawText: string, fileName = 'data.csv'): ParsedData {
  const text = rawText.replace(/^\uFEFF/, '');
  if (!text.trim()) {
    throw new Error('CSV file is empty');
  }

  const delimiter = detectDelimiter(text);
  const records: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const nextChar = text[i + 1];

    if (inQuotes) {
      if (char === '"' && nextChar === '"') {
        currentField += '"';
        i++;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        currentField += char;
      }
    } else {
      if (char === '"') {
        inQuotes = true;
      } else if (char === delimiter) {
        currentRow.push(currentField.trim());
        currentField = '';
      } else if (char === '\r' && nextChar === '\n') {
        currentRow.push(currentField.trim());
        if (currentRow.some((cell) => cell !== '')) {
          records.push(currentRow);
        }
        currentRow = [];
        currentField = '';
        i++;
      } else if (char === '\n' || char === '\r') {
        currentRow.push(currentField.trim());
        if (currentRow.some((cell) => cell !== '')) {
          records.push(currentRow);
        }
        currentRow = [];
        currentField = '';
      } else {
        currentField += char;
      }
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    if (currentRow.some((cell) => cell !== '')) {
      records.push(currentRow);
    }
  }

  if (records.length === 0) {
    throw new Error('CSV file is empty');
  }

  const rawColumns = records[0].map((col, idx) => (col ? String(col).trim() : `Column_${idx + 1}`));
  const seen = new Map<string, number>();
  const columns = rawColumns.map((col) => {
    const count = seen.get(col) || 0;
    seen.set(col, count + 1);
    return count === 0 ? col : `${col}_${count + 1}`;
  });

  const dataRows = records.slice(1).map((row) => {
    const padded = row.slice(0, columns.length);
    while (padded.length < columns.length) padded.push('');
    return padded;
  });

  return {
    columns,
    rows: dataRows,
    metadata: {
      fileName,
      fileType: 'csv',
      rowCount: dataRows.length,
      columnCount: columns.length,
    },
  };
}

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
      fileType: file.type || 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      rowCount: rows.length,
      columnCount: columns.length,
    },
  };
}

export async function parseCSV(file: File): Promise<ParsedData> {
  const text = await file.text();
  const parsed = parseCSVText(text, file.name);
  if (parsed.metadata) {
    parsed.metadata.fileType = 'text/csv';
  }
  return parsed;
}

export async function parseFile(file: File): Promise<ParsedData> {
  const fileType = file.type || '';
  const fileName = file.name.toLowerCase();

  if (fileType.includes('spreadsheet') || fileName.endsWith('.xlsx') || fileName.endsWith('.xls')) {
    return parseExcel(file);
  } else if (fileType.includes('csv') || fileName.endsWith('.csv') || fileName.endsWith('.tsv')) {
    return parseCSV(file);
  } else {
    throw new Error(`Unsupported file type: ${fileType || 'unknown'}. PDF and DOCX must be parsed via API route.`);
  }
}

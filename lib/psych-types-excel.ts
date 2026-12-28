import { exportRowsToExcel } from '@/lib/export-results';

// Shakldagi tip: kasblar vergul bilan bitta matnda
export interface TypeRow {
  code: string;
  name: string;
  description: string;
  professions: string;
}

const COLUMNS: { key: keyof TypeRow; label: string }[] = [
  { key: 'code', label: 'Kod' },
  { key: 'name', label: 'Nomi' },
  { key: 'description', label: 'Tavsifi' },
  { key: 'professions', label: 'Kasblar' },
];
export const TYPE_COLUMN_LABELS = COLUMNS.map((column) => column.label);

const MAX_FILE_SIZE = 1024 * 1024;

// Testdagi kodlar tayyor turadi, foydalanuvchi qolganini to'ldiradi
export function downloadTypesTemplate(types: TypeRow[]) {
  const rows = types.length
    ? types
    : [{ code: 'R', name: 'Tip nomi', description: 'Qisqa tavsif', professions: 'Muhandis, Quruvchi' }];
  return exportRowsToExcel(
    rows.map((row) => ({ ...row })),
    COLUMNS,
    'tiplar-namuna'
  );
}

// Xatolar foydalanuvchiga ko'rsatiladigan matn bo'lib qaytadi; xato bo'lsa rows ishlatilmaydi
export async function readTypesExcel(file: File): Promise<{ rows: TypeRow[]; errors: string[] }> {
  const fail = (message: string) => ({ rows: [], errors: [message] });
  if (file.size > MAX_FILE_SIZE) return fail('Fayl hajmi 1 MB dan oshmasin');

  const table: string[][] = [];
  try {
    const ExcelJS = (await import('exceljs')).default;
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(await file.arrayBuffer());
    const sheet = workbook.worksheets[0];
    for (let r = 1; r <= sheet.rowCount; r += 1) {
      const row = sheet.getRow(r);
      table.push(Array.from({ length: sheet.columnCount }, (_, c) => row.getCell(c + 1).text.trim()));
    }
  } catch {
    return fail("Faylni o'qib bo'lmadi. U buzilmagan .xlsx ekanini tekshiring");
  }

  const header = (table[0] ?? []).map((cell) => cell.toLowerCase());
  const missing = COLUMNS.filter((column) => !header.includes(column.label.toLowerCase()));
  if (missing.length) {
    return fail(
      `Ustun topilmadi: ${missing.map((c) => c.label).join(', ')}. Birinchi qatorda shu nomlar bo'lishi kerak: ${TYPE_COLUMN_LABELS.join(', ')}`
    );
  }

  const rows: TypeRow[] = [];
  const errors: string[] = [];
  table.slice(1).forEach((cells, i) => {
    if (cells.every((cell) => !cell)) return;
    const row = Object.fromEntries(
      COLUMNS.map(({ key, label }) => [key, cells[header.indexOf(label.toLowerCase())]])
    ) as unknown as TypeRow;
    row.code = row.code.toUpperCase();
    if (!/^[A-Z0-9_-]{1,10}$/.test(row.code)) {
      errors.push(`${i + 2}-qator: kod 1-10 ta lotin harfi yoki raqam bo'lishi kerak (masalan R)`);
    } else if (rows.some((r) => r.code === row.code)) {
      errors.push(`${i + 2}-qator: ${row.code} kodi takrorlangan`);
    }
    rows.push(row);
  });
  if (!rows.length) return fail("Faylda tip yo'q");
  return { rows, errors };
}

import type { Worksheet } from "exceljs"

export interface ExportColumn {
  key: string
  label: string
}

// Date faqat Excel uchun: filtrda yil/oy bo'yicha guruhlanadi (UTC yarim tuni bo'lsin)
export type ExportRow = Record<string, string | number | Date>

export function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

// Sarlavha eng uzun so'zi bo'yicha (so'z o'rtasidan bo'linmasin), +4 — filtr tugmasiga joy
function printColumnWidth(rows: ExportRow[], { key, label }: ExportColumn) {
  const word = Math.max(...label.split(" ").map((part) => part.length)) + 4
  const values = rows.map((row) => {
    const value = row[key] ?? ""
    return value instanceof Date ? 10 : String(value).length
  })
  return Math.min(Math.max(word, ...values.map((length) => length + 2)), 40)
}

// Filtr tugmalari, qotirilgan sarlavha va A4 (yotiq) chop etish sozlamalari
function makePrintable(sheet: Worksheet, rows: ExportRow[], columns: ExportColumn[], title: string) {
  const widths = columns.map((column) => printColumnWidth(rows, column))
  widths.forEach((width, i) => (sheet.getColumn(i + 1).width = width))

  sheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: rows.length + 1, column: columns.length },
  }
  sheet.views = [{ state: "frozen", xSplit: 1, ySplit: 1 }]

  const border = { style: "thin", color: { argb: "FFBFC5CF" } } as const
  // Sarlavhada filtr tugmasi ham joy oladi
  const textLines = (text: string, width: number, isHeader: boolean) =>
    Math.ceil(isHeader ? (text.length + 3) / (width - 2) : text.length / width)
  sheet.eachRow((row, rowNumber) => {
    const lines = columns.map(({ key, label }, i) => {
      const value = rowNumber === 1 ? label : rows[rowNumber - 2][key]
      const cell = row.getCell(i + 1)
      cell.border = { top: border, bottom: border, left: border, right: border }
      cell.alignment = {
        vertical: "middle",
        horizontal: typeof value === "string" ? "left" : "center",
        wrapText: true,
      }
      if (value instanceof Date) cell.numFmt = "dd.mm.yyyy"
      return typeof value === "string" ? textLines(value, widths[i], rowNumber === 1) : 1
    })
    row.height = Math.max(...lines) * 15 + 5
  })

  sheet.pageSetup = {
    paperSize: 9, // A4
    orientation: "landscape",
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0, // qatorlar nechta varaqqa sig'sa
    horizontalCentered: true,
    printTitlesRow: "1:1",
    margins: { left: 0.4, right: 0.4, top: 0.75, bottom: 0.6, header: 0.3, footer: 0.3 },
  }
  // Kolontitulda "&" — buyruq belgisi, 255 belgidan uzunini Excel ochmaydi
  sheet.headerFooter.oddHeader = `&L&B ${title.slice(0, 100).replace(/&/g, "&&")}`
  sheet.headerFooter.oddFooter = "&L&D&RSahifa &P / &N"
}

export async function exportRowsToExcel(
  rows: ExportRow[],
  columns: ExportColumn[],
  filename: string,
  // Berilsa, fayl filtrlash va chop etishga tayyorlanadi; nom har varaq tepasida chiqadi
  printTitle?: string
) {
  const ExcelJS = (await import("exceljs")).default
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet("Natijalar")

  sheet.columns = columns.map((column) => ({
    header: column.label,
    key: column.key,
    width: Math.max(column.label.length + 4, 18),
  }))
  sheet.getRow(1).font = { bold: true }
  sheet.getRow(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFE5E7EB" },
  }

  for (const row of rows) sheet.addRow(row)
  if (printTitle) makePrintable(sheet, rows, columns, printTitle)

  const buffer = await workbook.xlsx.writeBuffer()
  triggerDownload(
    new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
    `${filename}.xlsx`
  )
}

// PDF'ning standart shrifti (Helvetica) o'zbekcha ʻ/ʼ va ayrim tirnoqlarni
// chiqara olmaydi — oddiy apostrofga almashtiramiz
function pdfSafe(value: string) {
  return value.replace(/[ʻʼ‘’`´]/g, "'").replace(/[“”]/g, '"')
}

export async function exportRowsToPdf(
  rows: ExportRow[],
  columns: ExportColumn[],
  filename: string,
  title?: string,
  options: { orientation?: "portrait" | "landscape"; subtitle?: string } = {}
) {
  const { jsPDF } = await import("jspdf")
  const autoTable = (await import("jspdf-autotable")).default
  const doc = new jsPDF({ orientation: options.orientation ?? "portrait" })

  let startY = 14
  if (title) {
    doc.setFontSize(14)
    doc.text(pdfSafe(title), 14, 15)
    startY = 22
  }
  if (options.subtitle) {
    doc.setFontSize(9)
    doc.setTextColor(100)
    doc.text(pdfSafe(options.subtitle), 14, title ? 21 : 15)
    doc.setTextColor(0)
    startY = title ? 26 : 20
  }

  autoTable(doc, {
    startY,
    head: [columns.map((column) => pdfSafe(column.label))],
    body: rows.map((row) => columns.map((column) => pdfSafe(String(row[column.key] ?? "")))),
    styles: { fontSize: 9 },
    headStyles: { fillColor: [37, 99, 235] },
  })

  doc.save(`${filename}.pdf`)
}

import type { PsychResult } from '@/hooks/use-psych-tests';
import { triggerDownload } from '@/lib/export-results';
import { formatDate } from '@/lib/format';

const WIDTH = 1240;
const PAD = 80;
const COLORS = { text: '#1b2333', muted: '#5f6b7e', bar: '#2a43d6', track: '#eceef6' };

export function topTypes(result: PsychResult) {
  return result.ranked.filter((type) => type.score > 0).slice(0, 3);
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > maxWidth) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  return line ? [...lines, line] : lines;
}

// Rasm ham, PDF ham shu bitta canvas'dan olinadi: brauzer shrifti bilan chizilgani uchun
// matn qaysi alifboda bo'lsa ham to'g'ri chiqadi (jsPDF'ning o'z shrifti kirillni buzadi)
async function drawResult(result: PsychResult, studentName: string) {
  await document.fonts.ready;
  const family = getComputedStyle(document.body).fontFamily;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error("Brauzer rasm yarata olmadi");

  // draw=false — faqat balandlikni o'lchaydi
  const render = (draw: boolean) => {
    let y = PAD;
    const text = (
      value: string,
      { size = 26, weight = 400, color = COLORS.text, x = PAD, width = WIDTH - PAD * 2 } = {}
    ) => {
      ctx.font = `${weight} ${size}px ${family}`;
      ctx.fillStyle = color;
      for (const line of wrap(ctx, value, width)) {
        y += size * 1.35;
        if (draw) ctx.fillText(line, x, y);
      }
    };

    text(result.testTitle, { size: 44, weight: 700 });
    text(`${studentName} · ${formatDate(result.createdAt)}`, { color: COLORS.muted });
    y += 40;

    const max = Math.max(1, ...result.ranked.map((type) => type.score));
    const barX = PAD + 460;
    const barWidth = WIDTH - PAD - 70 - barX;
    for (const type of result.ranked) {
      const top = y;
      text(type.name, { size: 24, width: 430 });
      const middle = (top + y) / 2 + 5;
      if (draw) {
        ctx.fillStyle = COLORS.track;
        ctx.fillRect(barX, middle - 12, barWidth, 24);
        ctx.fillStyle = COLORS.bar;
        ctx.fillRect(barX, middle - 12, (barWidth * type.score) / max, 24);
        ctx.fillStyle = COLORS.text;
        ctx.font = `700 24px ${family}`;
        ctx.fillText(String(type.score), barX + barWidth + 16, middle + 9);
      }
      y += 22;
    }

    y += 30;
    text('Sizga eng mos tiplar', { size: 34, weight: 700 });
    topTypes(result).forEach((type, i) => {
      y += 18;
      text(`${i + 1}. ${type.name}`, { size: 28, weight: 700 });
      if (type.description) text(type.description);
      if (type.professions?.length) {
        text(`Tavsiya etilgan kasblar: ${type.professions.join(', ')}`, { color: COLORS.muted });
      }
    });
    return Math.ceil(y + PAD);
  };

  canvas.width = WIDTH;
  canvas.height = render(false);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  render(true);
  return canvas;
}

export async function downloadPsychResult(
  result: PsychResult,
  studentName: string,
  format: 'pdf' | 'png'
) {
  const canvas = await drawResult(result, studentName);
  const filename = `test-natijasi-${result.createdAt.slice(0, 10)}`;

  if (format === 'png') {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error("Rasm yaratib bo'lmadi");
    triggerDownload(blob, `${filename}.png`);
    return;
  }

  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF();
  // Bitta A4 betga sig'diriladi
  const scale = Math.min(210 / canvas.width, 297 / canvas.height);
  const width = canvas.width * scale;
  doc.addImage(
    canvas.toDataURL('image/jpeg', 0.92),
    'JPEG',
    (210 - width) / 2,
    0,
    width,
    canvas.height * scale
  );
  doc.save(`${filename}.pdf`);
}

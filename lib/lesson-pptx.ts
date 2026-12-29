// Interaktiv darsni PowerPoint (.pptx) faylga yig'ish — to'liq brauzerda ishlaydi.
// Tartib: muqova → slaydlar (o'z mashqi bo'lsa, ortidan) → mashqlar → javoblar.
// Og'ir kutubxona faqat yuklab olishda kerak, shuning uchun u dinamik import qilinadi.

import type PptxGenJS from 'pptxgenjs';
import { triggerDownload } from '@/lib/export-results';
import { lessonTheme } from '@/lib/board-lesson';
import { toServerUrl } from '@/lib/live-quiz';
import { OWN_IMAGE_PREFIX, toHtml } from '@/lib/rich-text';
import type { BoardLesson, BoardLessonSlide, LessonThemeKey } from '@/types/board-lesson';

// 16:9, dyuymda
const PAGE = { w: 13.333, h: 7.5 };
const MARGIN = 0.7;
const CONTENT_W = PAGE.w - MARGIN * 2;
const BOTTOM = PAGE.h - 0.55;
const GAP = 0.45;
// Har qanday kompyuterda bor shrift — aks holda PowerPoint almashtirib, matn sig'may qolardi
const FONT = 'Arial';
const WHITE = 'FFFFFF';
const LETTERS = ['A', 'B', 'C', 'D'];
const IMAGE_MAX_PX = 1600;
const ANSWERS_PER_COLUMN = 10;

type Run = PptxGenJS.TextProps;
interface Block {
  runs: Run[];
  list?: 'bullet' | 'number';
}
interface Picture {
  data: string;
  // eni / bo'yi
  ratio: number;
}
interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
interface Question {
  text: string;
  image?: string | null;
  options: string[];
  correctIndex: number;
}

const hex = (color: string) => color.replace('#', '').toUpperCase();

function makeCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas ishlamadi');
  return { canvas, ctx };
}

// ─────────────── Matn o'lchash ───────────────

let measureCtx: CanvasRenderingContext2D | null = null;

// Matn kengligi dyuymda. Qalin shriftda o'lchanadi — biroz zaxira bilan
function textWidth(text: string, fontSize: number) {
  measureCtx ??= makeCanvas(1, 1).ctx;
  measureCtx.font = `bold 100px ${FONT}, sans-serif`;
  return (measureCtx.measureText(text).width / 100) * (fontSize / 72);
}

function countLines(text: string, width: number, fontSize: number) {
  let lines = 0;
  for (const part of text.split('\n')) {
    let current = '';
    lines += 1;
    for (const word of part.split(/\s+/)) {
      const next = current ? `${current} ${word}` : word;
      if (current && textWidth(next, fontSize) > width) {
        lines += 1;
        current = word;
      } else current = next;
      // Qatordan uzun bitta so'z bo'linib ketadi
      const extra = Math.floor(textWidth(current, fontSize) / width);
      if (extra > 0 && current === word) lines += extra;
    }
  }
  return lines;
}

const CORRECT = '15803D';
const LINE_HEIGHT = 1.25;
const PARAGRAPH_GAP = 0.35;

function textHeight(texts: string[], width: number, fontSize: number) {
  const lines = texts.reduce((sum, t) => sum + countLines(t, width, fontSize), 0);
  return ((lines * LINE_HEIGHT + texts.length * PARAGRAPH_GAP) * fontSize) / 72;
}

// PowerPoint matnni faqat tahrirlanganda kichraytiradi, shuning uchun o'lcham oldindan hisoblanadi
function fitFont(texts: string[], width: number, height: number, max: number, min: number) {
  let size = max;
  while (size > min && textHeight(texts, width, size) > height) size -= 1;
  return size;
}

// ─────────────── HTML → PowerPoint matni ───────────────

const BLOCK_TAGS = new Set(['P', 'DIV', 'H1', 'H2', 'H3', 'H4', 'BLOCKQUOTE', 'PRE', 'UL', 'OL', 'LI', 'TABLE', 'TR', 'HR']);

function cssColor(value: string) {
  const rgb = value.match(/^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/);
  return rgb ? rgb.slice(1, 4).map((n) => Number(n).toString(16).padStart(2, '0')).join('').toUpperCase() : undefined;
}

// DOMParser hujjati "o'lik": skript ishlamaydi, rasm yuklanmaydi
function parseRichText(text: string) {
  const doc = new DOMParser().parseFromString(toHtml(text), 'text/html');
  const blocks: Block[] = [];
  const images: string[] = [];
  let current: Block | null = null;

  const flush = () => {
    if (current?.runs.some((r) => r.text?.trim())) blocks.push(current);
    current = null;
  };
  const push = (value: string, options: PptxGenJS.TextPropsOptions, list?: Block['list']) => {
    current ??= { runs: [], list };
    current.runs.push({ text: value, options: { ...options } });
  };

  const walk = (node: Node, style: PptxGenJS.TextPropsOptions, list?: Block['list']) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const value = (node.textContent ?? '').replace(/\s+/g, ' ');
      if (value.trim() || (value && current)) push(value, style, list);
      return;
    }
    if (!(node instanceof HTMLElement) || ['SCRIPT', 'STYLE', 'TEMPLATE'].includes(node.tagName)) return;
    const tag = node.tagName;
    if (tag === 'IMG') {
      const src = node.getAttribute('src') ?? '';
      if (src.startsWith(OWN_IMAGE_PREFIX) && !src.includes('..')) images.push(src);
      return;
    }
    // Yangi qator — alohida abzas (PowerPoint'da ko'rinishi bir xil)
    if (tag === 'BR') {
      flush();
      return;
    }

    const next = { ...style };
    if (/^(B|STRONG|TH|H[1-4])$/.test(tag)) next.bold = true;
    if (/^(I|EM)$/.test(tag)) next.italic = true;
    if (tag === 'U') next.underline = { style: 'sng' };
    if (/^(S|STRIKE|DEL)$/.test(tag)) next.strike = 'sngStrike';
    if (tag === 'SUB') next.subscript = true;
    if (tag === 'SUP') next.superscript = true;
    const color = cssColor(node.style.color);
    if (color) next.color = color;

    const isBlock = BLOCK_TAGS.has(tag);
    if (isBlock) flush();
    const nextList = tag === 'UL' ? 'bullet' : tag === 'OL' ? 'number' : list;
    node.childNodes.forEach((child) => walk(child, next, nextList));
    if (tag === 'TD' || tag === 'TH') {
      if (node.nextElementSibling) push('  |  ', style, list);
    }
    if (isBlock) flush();
  };

  walk(doc.body, {});
  flush();
  return { blocks, images };
}

const blockText = (block: Block) => block.runs.map((r) => r.text ?? '').join('').trim();

function toRuns(blocks: Block[]): Run[] {
  return blocks.flatMap((block, blockIndex) =>
    block.runs.map((run, i) => ({
      text: i === 0 ? run.text?.trimStart() : run.text,
      options: {
        ...run.options,
        ...(i === 0 && block.list && { bullet: block.list === 'number' ? { type: 'number' as const } : true }),
        ...(i === block.runs.length - 1 && blockIndex < blocks.length - 1 && { breakLine: true }),
      },
    }))
  );
}

// ─────────────── Rasmlar ───────────────

// Eski PowerPoint WEBP'ni ochmaydi — hammasi JPEG'ga (shaffof bo'lishi mumkin PNG — PNG'ga) o'giriladi
async function loadPicture(src: string): Promise<Picture> {
  // no-store: <img> uchun keshlangan javobda CORS sarlavhasi bo'lmasligi mumkin
  const res = await fetch(toServerUrl(src)!, { cache: 'no-store' });
  if (!res.ok) throw new Error(`Rasm yuklanmadi: ${res.status}`);
  const blob = await res.blob();
  const bitmap = await createImageBitmap(blob);
  const scale = Math.min(1, IMAGE_MAX_PX / Math.max(bitmap.width, bitmap.height));
  const { canvas, ctx } = makeCanvas(bitmap.width * scale, bitmap.height * scale);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const ratio = bitmap.width / bitmap.height;
  bitmap.close();
  const data = blob.type === 'image/png' ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.85);
  return { data, ratio };
}

// Fon: saytdagi gradient + ikkita yumshoq yorug' dog'
function backgroundImage(key?: LessonThemeKey | null) {
  const theme = lessonTheme(key);
  const { canvas, ctx } = makeCanvas(960, 540);
  const stops = theme.gradient.match(/#[0-9a-f]{6}/gi) ?? [theme.blob1];
  const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  stops.forEach((color, i) => gradient.addColorStop(stops.length > 1 ? i / (stops.length - 1) : 0, color));
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const glow = (x: number, y: number, r: number, color: string) => {
    const radial = ctx.createRadialGradient(x, y, 0, x, y, r);
    radial.addColorStop(0, `${color}59`);
    radial.addColorStop(1, `${color}00`);
    ctx.fillStyle = radial;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  };
  glow(130, 60, 480, theme.blob1);
  glow(1200, 680, 460, theme.blob2);
  // Kutubxona fonni doim .png deb yozadi — format mos bo'lishi shart
  return canvas.toDataURL('image/png');
}

// ─────────────── Yig'ish ───────────────

function safeFileName(title: string) {
  const name = title.replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
  return `${name.replace(/[. ]+$/, '') || 'dars'}.pptx`;
}

// Qaytadi: yuklab bo'lmagan rasmlar soni (fayl baribir tayyorlanadi)
export async function downloadLessonPptx(lesson: BoardLesson) {
  const { default: Pptx } = await import('pptxgenjs');
  const pptx = new Pptx();
  pptx.layout = 'LAYOUT_WIDE';
  pptx.title = lesson.title;
  pptx.company = 'edu-platform.uz';
  pptx.theme = { headFontFace: FONT, bodyFontFace: FONT };

  // Hamma rasm oldindan, parallel yuklanadi
  const questionImages = (q: Question) => [q.image, ...parseRichText(q.text).images];
  const sources = new Set(
    [
      ...lesson.slides.flatMap((s) => [
        s.image,
        ...parseRichText(s.body).images,
        ...(s.quiz ?? []).flatMap(questionImages),
      ]),
      ...lesson.exercises.flatMap(questionImages),
    ].filter((src): src is string => !!src)
  );
  const pictures = new Map<string, Picture>();
  let failedImages = 0;
  await Promise.all(
    [...sources].map((src) =>
      loadPicture(src).then(
        (picture) => pictures.set(src, picture),
        () => (failedImages += 1)
      )
    )
  );
  const getPictures = (list: (string | null | undefined)[]) =>
    [...new Set(list)].flatMap((src) => (src && pictures.get(src)) || []);

  // Fon shablonda (master) — har mavzu uchun faylda bir marta saqlanadi
  const masters = new Set<string>();
  const addPage = (themeKey?: LessonThemeKey | null) => {
    const key = themeKey ?? lesson.theme;
    if (!masters.has(key)) {
      pptx.defineSlideMaster({ title: key, background: { data: backgroundImage(key) } });
      masters.add(key);
    }
    const page = pptx.addSlide({ masterName: key });
    page.color = WHITE;
    return { page, accent: hex(lessonTheme(key).accent) };
  };

  // Sarlavha tepada butun kenglikda; qaytadi: kontent boshlanadigan balandlik
  const addTitle = (page: PptxGenJS.Slide, accent: string, title: string) => {
    if (!title.trim()) return MARGIN;
    const w = CONTENT_W - 0.35;
    const fontSize = fitFont([title], w, 1.25, 38, 22);
    const h = Math.max(0.7, textHeight([title], w, fontSize) + 0.1);
    page.addShape('rect', { x: MARGIN, y: MARGIN, w: 0.1, h, fill: { color: accent } });
    page.addText(title, {
      x: MARGIN + 0.35, y: MARGIN, w, h, fontSize, bold: true, color: WHITE, fontFace: FONT, valign: 'middle', margin: 0,
    });
    return MARGIN + h + GAP;
  };

  const addBody = (
    page: PptxGenJS.Slide,
    blocks: Block[],
    box: Box,
    options: { max: number; align?: 'left' | 'center'; valign?: 'top' | 'middle' }
  ) => {
    if (!blocks.length) return;
    const indent = blocks.some((b) => b.list) ? 0.45 : 0;
    const fontSize = fitFont(blocks.map(blockText), box.w - indent, box.h, options.max, 10);
    page.addText(toRuns(blocks), {
      ...box, fontSize, color: WHITE, fontFace: FONT, margin: 0,
      align: options.align ?? 'left', valign: options.valign ?? 'middle', paraSpaceAfter: fontSize * PARAGRAPH_GAP,
    });
  };

  // Rasmlar ustma-ust, nisbati saqlanib, oq ramkada
  const addPictures = (page: PptxGenJS.Slide, list: Picture[], box: Box) => {
    const border = 0.07;
    const cellH = (box.h - GAP * 0.5 * (list.length - 1)) / list.length;
    list.forEach((picture, i) => {
      const w = Math.min(box.w - border * 2, (cellH - border * 2) * picture.ratio);
      const h = w / picture.ratio;
      const x = box.x + (box.w - w) / 2;
      const y = box.y + i * (cellH + GAP * 0.5) + (cellH - h) / 2;
      page.addShape('rect', { x: x - border, y: y - border, w: w + border * 2, h: h + border * 2, fill: { color: WHITE } });
      page.addImage({ data: picture.data, x, y, w, h });
    });
  };

  const addLessonSlide = (slide: BoardLessonSlide) => {
    const { page, accent } = addPage(slide.theme);
    const top = addTitle(page, accent, slide.title);
    const { blocks, images } = parseRichText(slide.body);
    const list = getPictures([slide.layout === 'text' ? null : slide.image, ...images]);
    const area: Box = { x: MARGIN, y: top, w: CONTENT_W, h: BOTTOM - top };

    if (!list.length) addBody(page, blocks, area, { max: 28 });
    else if (!blocks.length) addPictures(page, list, area);
    else if (slide.layout === 'image') {
      const captionH = Math.min(1.5, textHeight(blocks.map(blockText), area.w, 22) + 0.1);
      addPictures(page, list, { ...area, h: area.h - captionH - 0.2 });
      addBody(page, blocks, { ...area, y: BOTTOM - captionH, h: captionH }, { max: 22, align: 'center' });
    } else {
      const textW = CONTENT_W * 0.52;
      addBody(page, blocks, { ...area, w: textW }, { max: 26 });
      addPictures(page, list, { ...area, x: MARGIN + textW + GAP, w: CONTENT_W - textW - GAP });
    }
  };

  const answers: { letter: string; text: string }[] = [];
  const drawQuestion = (q: Question, number: number, themeKey: LessonThemeKey | null | undefined, revealed: boolean) => {
    const { page, accent } = addPage(themeKey);
    const { blocks, images } = parseRichText(q.text);
    const list = getPictures([q.image, ...images]);

    page.addText(`${number}-mashq`, {
      x: MARGIN, y: 0.5, w: 4, h: 0.45, fontSize: 18, bold: true, color: accent, fontFace: FONT, margin: 0,
    });
    const optionGap = 0.25;
    const optionH = 1.1;
    const rows = Math.ceil(q.options.length / 2);
    const optionsTop = BOTTOM - rows * optionH - (rows - 1) * optionGap;
    const area: Box = { x: MARGIN, y: 1.1, w: CONTENT_W, h: optionsTop - 1.1 - 0.35 };
    const textW = list.length ? CONTENT_W * 0.55 : CONTENT_W;
    addBody(page, blocks, { ...area, w: textW }, { max: 32 });
    if (list.length) addPictures(page, list, { ...area, x: MARGIN + textW + GAP, w: CONTENT_W - textW - GAP });

    const optionW = (CONTENT_W - optionGap) / 2;
    q.options.forEach((option, i) => {
      const x = MARGIN + (i % 2) * (optionW + optionGap);
      const y = optionsTop + Math.floor(i / 2) * (optionH + optionGap);
      const correct = revealed && i === q.correctIndex;
      const dimmed = revealed && !correct;
      page.addShape('roundRect', {
        x, y, w: optionW, h: optionH, rectRadius: 0.15,
        fill: correct ? { color: CORRECT } : { color: WHITE, transparency: dimmed ? 93 : 84 },
        ...(correct && { line: { color: WHITE, width: 4 } }),
      });
      page.addText(LETTERS[i], {
        x: x + 0.2, y: y + (optionH - 0.6) / 2, w: 0.6, h: 0.6, shape: 'ellipse',
        fill: { color: correct ? WHITE : accent, transparency: dimmed ? 60 : 0 }, color: correct ? CORRECT : '1B1B3A', bold: true, fontSize: 20, fontFace: FONT, align: 'center', valign: 'middle', margin: 0,
      });
      page.addText(option, {
        x: x + 1, y: y + 0.05, w: optionW - 1.15, h: optionH - 0.1, color: WHITE,
        transparency: dimmed ? 50 : 0, bold: correct,
        fontSize: fitFont([option], optionW - 1.2, optionH - 0.1, 24, 11), fontFace: FONT, valign: 'middle', margin: 0,
      });
    });
  };

  // Har savol ikki slayd: avval savol, "keyingi" bosilganda xuddi shu slayd to'g'ri javobi ajratilgan holda.
  // Animatsiya emas — shunda Google Slides va boshqa dasturlarda ham bir xil ishlaydi
  const addQuestion = (q: Question, themeKey?: LessonThemeKey | null) => {
    const number = answers.push({ letter: LETTERS[q.correctIndex] ?? '?', text: q.options[q.correctIndex] ?? '' });
    drawQuestion(q, number, themeKey, false);
    if (q.options[q.correctIndex] !== undefined) drawQuestion(q, number, themeKey, true);
  };

  // Muqova
  const cover = addPage();
  const meta = [lesson.subject, lesson.grade ? `${lesson.grade}-sinf` : null].filter(Boolean).join(' · ');
  const coverW = PAGE.w - 3;
  if (meta) {
    cover.page.addText(meta, {
      x: 1.5, y: 1.5, w: coverW, h: 0.6, fontSize: 24, bold: true, color: cover.accent, fontFace: FONT, align: 'center',
    });
  }
  cover.page.addText(lesson.title, {
    x: 1.5, y: 2.2, w: coverW, h: 2.4, fontSize: fitFont([lesson.title], coverW - 0.2, 2.2, 54, 26), bold: true,
    color: WHITE, fontFace: FONT, align: 'center', valign: 'middle',
  });
  const description = lesson.description?.trim();
  if (description) {
    cover.page.addText(description, {
      x: 1.5, y: 4.8, w: coverW, h: 1.6, fontSize: fitFont([description], coverW - 0.2, 1.5, 22, 12),
      color: WHITE, fontFace: FONT, align: 'center', valign: 'top',
    });
  }

  for (const slide of lesson.slides) {
    addLessonSlide(slide);
    slide.quiz?.forEach((q) => addQuestion(q, slide.theme));
  }
  lesson.exercises.forEach((q) => addQuestion(q));

  // Javoblar oxirida — o'quvchilar oldindan ko'rmasin
  const perPage = ANSWERS_PER_COLUMN * 2;
  for (let start = 0; start < answers.length; start += perPage) {
    const { page, accent } = addPage();
    const top = addTitle(page, accent, "To'g'ri javoblar");
    const part = answers.slice(start, start + perPage);
    const columnW = (CONTENT_W - GAP) / 2;
    const rowH = (BOTTOM - top) / ANSWERS_PER_COLUMN;
    part.forEach((answer, i) => {
      const line = `${start + i + 1}.  ${answer.letter})  ${answer.text}`;
      page.addText(line, {
        x: MARGIN + Math.floor(i / ANSWERS_PER_COLUMN) * (columnW + GAP),
        y: top + (i % ANSWERS_PER_COLUMN) * rowH,
        w: columnW, h: rowH, fontSize: fitFont([line], columnW, rowH, 20, 9), color: WHITE, fontFace: FONT,
        valign: 'middle', margin: 0,
      });
    });
  }

  const blob = (await pptx.write({ outputType: 'blob' })) as Blob;
  triggerDownload(blob, safeFileName(lesson.title));
  return failedImages;
}

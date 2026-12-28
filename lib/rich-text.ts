// Jonli viktorina savollari va interaktiv dars (slayd/mashq) matni — HTML (Jodit muharriri).
// Backend saqlashdan oldin tozalaydi (src/utils/richText.js), frontend ko'rsatishda yana
// tozalaydi (components/live-quiz/rich-text.tsx). Eski yozuvlar markdown edi — ular
// migratsiyada HTML'ga o'tkaziladi, lekin o'tish davri uchun bu yerda ham tushuniladi.

import { marked } from 'marked';
import { ASSET_URL } from '@/lib/config';

export const RICH_TEXT_LIMITS = {
  // Ko'rinadigan matn (teglarsiz)
  textMax: 2000,
  // Saqlanadigan HTML (backend HTML_MAX_LENGTH bilan bir xil)
  htmlMax: 12000,
  imagesPerText: 3,
} as const;

// Rasm faqat o'zimiz yuklagan fayl bo'lishi mumkin (backend ham shuni tekshiradi)
export const OWN_IMAGE_PREFIX = '/uploads/';

// Markdown odatda "<" bilan boshlanmaydi, HTML esa doim teg bilan boshlanadi
export function isHtml(text: string) {
  return /^\s*</.test(text);
}

// Eski markdown -> HTML (ko'rsatish va muharrirga yuklash uchun; tozalash keyin bo'ladi)
export function toHtml(text: string) {
  if (!text?.trim()) return '';
  if (isHtml(text)) return text;
  return marked.parse(text, { async: false, breaks: true, gfm: true }) as string;
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

// Noto'g'ri kod (&#99999999;) fromCodePoint'da RangeError beradi — asl matn qoldiriladi
function fromCode(code: number, whole: string) {
  return code <= 0x10ffff ? String.fromCodePoint(code) : whole;
}

function decodeEntities(text: string) {
  return text.replace(/&(#\d+|#x[0-9a-f]+|[a-z]+);/gi, (whole, name: string) => {
    const key = name.toLowerCase();
    if (key in ENTITIES) return ENTITIES[key];
    if (key.startsWith('#x')) return fromCode(parseInt(key.slice(2), 16), whole);
    if (key.startsWith('#')) return fromCode(Number(key.slice(1)), whole);
    return whole;
  });
}

// Teglarsiz ko'rinadigan matn: uzunlik, bo'shlik tekshiruvi va kartalardagi qisqa ko'rinish uchun
export function richTextToPlain(text: string) {
  if (!text) return '';
  const html = toHtml(text);
  return decodeEntities(
    html
      .replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/tr|\/blockquote)\b[^>]*>/gi, ' ')
      .replace(/<[^>]*>/g, '')
  )
    .replace(/\s+/g, ' ')
    .trim();
}

export function plainPreview(text: string, max = 80) {
  const plain = richTextToPlain(text);
  return plain.length > max ? `${plain.slice(0, max - 1)}…` : plain;
}

const IMG_SRC_RE = /<img\b[^>]*?\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi;

function imageSources(text: string) {
  return [...toHtml(text).matchAll(IMG_SRC_RE)].map((m) => (m[1] ?? m[2] ?? m[3] ?? '').trim());
}

export function countImages(text: string) {
  return (toHtml(text).match(/<img\b/gi) ?? []).length;
}

// Bo'sh muharrir "<p><br></p>" qaytaradi — matn ham, rasm ham bo'lmasa bo'sh
export function isRichTextEmpty(text: string) {
  return !richTextToPlain(text) && countImages(text) === 0;
}

// Saqlashdan oldingi tekshiruv (backend ham xuddi shuni tekshiradi)
export function richTextProblems(text: string) {
  const problems: string[] = [];
  if (richTextToPlain(text).length > RICH_TEXT_LIMITS.textMax) {
    problems.push(`Matn ${RICH_TEXT_LIMITS.textMax} belgidan oshmasin`);
  }
  if (text.length > RICH_TEXT_LIMITS.htmlMax) {
    problems.push('Formatlash juda ko‘p — matnni qisqartiring yoki formatlashni kamaytiring');
  }
  if (countImages(text) > RICH_TEXT_LIMITS.imagesPerText) {
    problems.push(`Matnda ko'pi bilan ${RICH_TEXT_LIMITS.imagesPerText} ta rasm bo'lishi mumkin`);
  }
  const sources = imageSources(text);
  if (sources.some((src) => src.startsWith('data:'))) {
    problems.push("Matnga qo'yilgan rasm yuklanmagan (base64) — rasmni qayta qo'shing");
  } else if (sources.some((src) => !src.startsWith(OWN_IMAGE_PREFIX) || src.includes('..'))) {
    problems.push('Tashqi havoladagi rasm qabul qilinmaydi — rasmni yuklab qo‘shing');
  }
  return problems;
}

// ─────────────── Muharrir <-> saqlanadigan HTML ───────────────
// Bazada rasm yo'li nisbiy (/uploads/...), muharrirda esa server manzili bilan to'liq bo'lishi
// kerak — aks holda brauzer rasmni frontend domenidan qidiradi.

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function storedToEditor(text: string) {
  return toHtml(text).replace(/(<img\b[^>]*?\bsrc\s*=\s*["'])\/uploads\//gi, `$1${ASSET_URL}/uploads/`);
}

export function editorToStored(html: string) {
  const relative = html.replace(
    new RegExp(`(<img\\b[^>]*?\\bsrc\\s*=\\s*["'])${escapeRe(ASSET_URL)}/uploads/`, 'gi'),
    '$1/uploads/'
  );
  return isRichTextEmpty(relative) ? '' : relative.trim();
}

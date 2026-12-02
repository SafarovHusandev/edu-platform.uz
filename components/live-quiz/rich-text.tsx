'use client';

import { useMemo, type ComponentProps } from 'react';
import { Fragment, jsx, jsxs } from 'react/jsx-runtime';
import { fromHtml } from 'hast-util-from-html';
import { defaultSchema, sanitize, type Schema } from 'hast-util-sanitize';
import { toJsxRuntime, type Components } from 'hast-util-to-jsx-runtime';
import type { Element, Nodes } from 'hast';
import { OWN_IMAGE_PREFIX, toHtml } from '@/lib/rich-text';
import { toServerUrl } from '@/lib/live-quiz';
import { cn } from '@/lib/utils';

type Variant = 'board' | 'phone' | 'card' | 'slide';

const VARIANT_CLASS: Record<Variant, string> = {
  board: 'live-md-board',
  phone: 'live-md-phone',
  card: 'live-md-card',
  slide: 'live-md-slide',
};

// Backend (src/utils/richText.js) bilan bir xil ro'yxat. Backend allaqachon tozalaydi —
// bu ikkinchi qatlam (eski yozuvlar, o'tish davri, backend xatosi).
const TAGS = [
  'p', 'br', 'div', 'span', 'strong', 'b', 'em', 'i', 'u', 's', 'strike', 'del', 'sub', 'sup',
  'h1', 'h2', 'h3', 'h4', 'blockquote', 'pre', 'code', 'ul', 'ol', 'li', 'hr', 'a', 'img',
  'table', 'thead', 'tbody', 'tr', 'th', 'td',
];

const SCHEMA: Schema = {
  ...defaultSchema,
  tagNames: TAGS,
  attributes: {
    '*': ['style'],
    a: ['href', 'title'],
    img: ['src', 'alt', 'width', 'height'],
    td: ['colSpan', 'rowSpan'],
    th: ['colSpan', 'rowSpan'],
  },
  // Rasm manbasi bu yerda emas, img komponentida tekshiriladi (faqat /uploads/...)
  protocols: { href: ['http', 'https', 'mailto'] },
  // Teg bilan birga ICHIDAGI matn ham olib tashlanadi (aks holda CSS/skript matn bo'lib chiqadi)
  strip: ['script', 'style', 'template', 'noscript', 'textarea', 'title'],
};

// Uslublar: rang, tekislash, qalinlik. font-size ATAYIN yo'q — telefon va doskada shrift
// ekranga sig'diriladi (--q-fit), qat'iy o'lcham buni buzadi.
const COLOR = [/^#[0-9a-f]{3,8}$/i, /^rgba?\(\s*[\d.\s%,]+\)$/i, /^[a-z]{3,20}$/i];
const LENGTH = [/^\d{1,4}(\.\d+)?(px|%|em)$/, /^auto$/];
const STYLE_RULES: Record<string, RegExp[]> = {
  color: COLOR,
  'background-color': COLOR,
  'text-align': [/^(left|right|center|justify)$/],
  'font-weight': [/^(normal|bold|[1-9]00)$/],
  'font-style': [/^(normal|italic)$/],
  'text-decoration': [/^(none|underline|line-through)$/],
  'text-decoration-line': [/^(none|underline|line-through)$/],
  'padding-left': [/^\d{1,3}(px|em)$/],
  'margin-left': [/^\d{1,3}(px|em)$/],
};
const SIZED_TAGS = new Set(['img', 'td', 'th']);

function filterStyle(style: string, tagName: string) {
  return style
    .split(';')
    .map((decl) => {
      const i = decl.indexOf(':');
      if (i < 0) return null;
      const prop = decl.slice(0, i).trim().toLowerCase();
      const value = decl.slice(i + 1).trim();
      const rules =
        STYLE_RULES[prop] ?? ((prop === 'width' || prop === 'height') && SIZED_TAGS.has(tagName) ? LENGTH : null);
      return rules?.some((re) => re.test(value)) ? `${prop}: ${value}` : null;
    })
    .filter(Boolean)
    .join('; ');
}

function cleanStyles(node: Nodes) {
  if (node.type === 'element') {
    const el = node as Element;
    const style = el.properties?.style;
    if (typeof style === 'string') {
      const clean = filterStyle(style, el.tagName);
      if (clean) el.properties.style = clean;
      else delete el.properties.style;
    }
  }
  if ('children' in node) node.children.forEach((child) => cleanStyles(child as Nodes));
}

function isOwnImage(src: unknown): src is string {
  return typeof src === 'string' && src.startsWith(OWN_IMAGE_PREFIX) && !src.includes('..');
}

// Savol / slayd matnini xavfsiz ko'rsatish (muharrirdan tashqarida faqat shu komponent).
// HTML React elementlariga aylantiriladi — dangerouslySetInnerHTML ishlatilmaydi.
export function RichText({
  text,
  variant = 'card',
  className,
  onImageClick,
}: {
  text: string;
  variant?: Variant;
  className?: string;
  onImageClick?: (src: string) => void;
}) {
  const content = useMemo(() => {
    const tree = sanitize(fromHtml(toHtml(text), { fragment: true }), SCHEMA);
    cleanStyles(tree);

    const components: Components = {
      img: ({ src, alt, style, width, height }: ComponentProps<'img'>) => {
        if (!isOwnImage(src)) return null;
        const url = toServerUrl(src)!;
        // eslint-disable-next-line @next/next/no-img-element
        const img = <img src={url} alt={alt ?? ''} style={style} width={width} height={height} loading="lazy" />;
        return onImageClick ? (
          <button
            type="button"
            className="live-md-zoom"
            onClick={() => onImageClick(url)}
            aria-label="Rasmni kattalashtirish"
          >
            {img}
          </button>
        ) : (
          img
        );
      },
      a: ({ href, children }: ComponentProps<'a'>) => (
        <a href={href} target="_blank" rel="noopener noreferrer nofollow">
          {children}
        </a>
      ),
    };

    return toJsxRuntime(tree, { Fragment, jsx, jsxs, components, ignoreInvalidStyle: true });
  }, [text, onImageClick]);

  return <div className={cn('live-md', VARIANT_CLASS[variant], className)}>{content}</div>;
}

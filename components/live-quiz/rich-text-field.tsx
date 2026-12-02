'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { useTheme } from 'next-themes';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import type { Config } from 'jodit/esm/config';
import type { DeepPartial, IJodit } from 'jodit/esm/types';
import { uploadLiveQuizImage } from '@/hooks/use-live-quizzes';
import { ASSET_URL } from '@/lib/config';
import { LIVE_IMAGE_TYPES, validateImageFile } from '@/lib/live-quiz';
import {
  RICH_TEXT_LIMITS,
  countImages,
  editorToStored,
  richTextToPlain,
  storedToEditor,
} from '@/lib/rich-text';
import { cn } from '@/lib/utils';

// Jodit faqat brauzerda ishlaydi (window/document) — server render'dan chiqariladi
const JoditEditor = dynamic(() => import('jodit-react'), {
  ssr: false,
  loading: () => <div className="h-full min-h-40 animate-pulse rounded-xl bg-muted" />,
});

// Uploader faqat url bo'sh bo'lmasa paste/drop'ga ulanadi; haqiqiy yuklash customUploadFunction'da
const UPLOADER_URL = 'edu-platform:upload';

// Savol / slayd matni muharriri (HTML). Rasm base64 sifatida QO'SHILMAYDI (backend rad etadi va
// har savolda o'nlab telefonga yuborilib internetni bo'g'adi) — avval serverga yuklanadi,
// keyin <img> qo'yiladi. Toolbar tugmasi, paste va drag-drop — hammasi shu yo'ldan.
export function RichTextField({
  value,
  onChange,
  invalid,
  id,
  upload = uploadLiveQuizImage,
  height = 190,
}: {
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
  id?: string;
  // Rasm qaysi endpoint'ga yuklanadi (standart — jonli viktorina)
  upload?: (file: File) => Promise<string>;
  height?: number;
}) {
  const { resolvedTheme } = useTheme();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const editorRef = useRef<IJodit | null>(null);
  const [uploading, setUploading] = useState(0);

  // Config o'zgarsa jodit-react muharrirni qaytadan yaratadi — o'zgaruvchan narsalar ref'da
  const uploadRef = useRef(upload);
  const onChangeRef = useRef(onChange);
  // Oxirgi saqlangan qiymat (ketma-ket yuklashlarda prop hali yangilanmagan bo'lishi mumkin)
  const storedRef = useRef(value);
  useEffect(() => {
    uploadRef.current = upload;
    onChangeRef.current = onChange;
  });
  useEffect(() => {
    storedRef.current = value;
  }, [value]);

  // Saqlangan (nisbiy rasm yo'lli) qiymat <-> muharrirdagi (to'liq manzilli) HTML.
  // Muharrir o'zi chiqargan qiymat qaytib kelganda aynan o'sha HTML beriladi — aks holda
  // jodit-react qiymatni qayta yozib, kursorni boshiga otib yuboradi.
  const [synced, setSynced] = useState(() => ({ stored: value, editor: storedToEditor(value) }));
  if (synced.stored !== value) {
    // Qiymat tashqaridan o'zgardi (AI qoralama, boshqa savolga o'tish) — muharrirga beriladi
    setSynced({ stored: value, editor: storedToEditor(value) });
  }

  const handleChange = useCallback((html: string) => {
    const stored = editorToStored(html);
    const changed = stored !== storedRef.current;
    storedRef.current = stored;
    setSynced({ stored, editor: html });
    if (changed) onChangeRef.current(stored);
  }, []);

  const handleEditorRef = useCallback((editor: IJodit) => {
    editorRef.current = editor;
  }, []);

  // Yuklashdan oldin: tur/hajm va matndagi rasmlar soni. Mos fayllar qaytadi.
  const acceptFiles = useCallback((files: File[]) => {
    const images = files.filter((f) => f.type.startsWith('image/'));
    const free = RICH_TEXT_LIMITS.imagesPerText - countImages(storedRef.current);
    if (images.length > free) {
      toast.error(`Matnda ko'pi bilan ${RICH_TEXT_LIMITS.imagesPerText} ta rasm bo'lishi mumkin`);
    }
    return images.slice(0, Math.max(0, free)).filter((file) => {
      const problem = validateImageFile(file);
      if (problem) toast.error(problem);
      return !problem;
    });
  }, []);

  const uploadAll = useCallback(async (files: File[]) => {
    const paths: string[] = [];
    for (const file of files) {
      setUploading((n) => n + 1);
      try {
        paths.push(await uploadRef.current(file));
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Rasmni yuklab bo'lmadi");
      } finally {
        setUploading((n) => n - 1);
      }
    }
    return paths;
  }, []);

  // Toolbar tugmasi -> fayl tanlash oynasi -> yuklash -> kursor turgan joyga rasm
  async function insertFromPicker(files: File[]) {
    const editor = editorRef.current;
    const accepted = acceptFiles(files);
    if (!editor || !accepted.length) return;
    const paths = await uploadAll(accepted);
    try {
      editor.s.restore();
    } catch {
      // Belgi yo'qolgan bo'lsa — rasm matn oxiriga qo'yiladi
    }
    for (const path of paths) editor.s.insertImage(`${ASSET_URL}${path}`, null, 300);
  }

  const config = useMemo<DeepPartial<Config>>(
    () => ({
      height,
      minHeight: Math.min(height, 160),
      placeholder: 'Matn... (rasmni shu yerga tashlang yoki joylang)',
      theme: resolvedTheme === 'dark' ? 'dark' : 'default',
      toolbarAdaptive: false,
      toolbarSticky: false,
      statusbar: false,
      showCharsCounter: false,
      showWordsCounter: false,
      showXPathInStatusbar: false,
      beautifyHTML: false,
      // Word/saytdan qo'yilganda faqat oddiy formatlash qoladi, so'ramasdan
      askBeforePasteHTML: false,
      askBeforePasteFromWord: false,
      defaultActionOnPaste: 'insert_clear_html',
      // Video, fayl, iframe va h.k. backendda baribir olib tashlanadi — muharrirda ham taklif qilinmaydi
      disablePlugins: 'video,file,iframe,media,print,preview,speech-recognize,ai-assistant',
      buttons: [
        'bold',
        'italic',
        'underline',
        'strikethrough',
        '|',
        'ul',
        'ol',
        '|',
        'paragraph',
        'brush',
        'align',
        '|',
        {
          name: 'uploadImage',
          icon: 'image',
          tooltip: "Rasm qo'shish (JPG/PNG/WEBP, ≤5 MB)",
          exec: (editor: IJodit) => {
            editorRef.current = editor;
            editor.s.save();
            fileInputRef.current?.click();
          },
        },
        'link',
        'table',
        '|',
        'undo',
        'redo',
        'eraser',
      ],
      // Rasm manzilini qo'lda tashqi havolaga almashtirib bo'lmasin
      image: { editSrc: false, editLink: false, useImageEditor: false },
      uploader: {
        url: UPLOADER_URL,
        insertImageAsBase64URI: false,
        imagesExtensions: ['jpg', 'jpeg', 'png', 'webp'],
        beforeUpload: (files: File[]) => {
          const accepted = acceptFiles(files);
          return accepted.length ? accepted : false;
        },
        customUploadFunction: async (form: FormData) => {
          const files = [...form.values()].filter((v): v is File => v instanceof File);
          const paths = await uploadAll(files);
          return {
            success: true,
            time: '',
            data: { files: paths, isImages: paths.map(() => true), baseurl: ASSET_URL, messages: [] },
          };
        },
        // Bekor qilingan yuklash (limit/tur) — xabar acceptFiles'da allaqachon ko'rsatilgan
        defaultHandlerError: (e: Error) => {
          if (e.message !== 'Upload canceled') toast.error(e.message || "Rasmni yuklab bo'lmadi");
        },
      },
    }),
    [height, resolvedTheme, acceptFiles, uploadAll]
  );

  const plainLength = richTextToPlain(value).length;
  const imageCount = countImages(value);

  return (
    <div className={cn('live-rich-editor rounded-xl', invalid && 'ring-2 ring-destructive')} id={id}>
      {/* config o'zgarsa (mavzu) jodit-react muharrirni textarea'ning BOSHLANG'ICH qiymatidan qayta
          yaratadi — key bilan to'liq qayta o'rnatamiz, shunda joriy matn yo'qolmaydi */}
      <JoditEditor
        key={`${resolvedTheme}-${height}`}
        value={synced.editor}
        config={config}
        onChange={handleChange}
        editorRef={handleEditorRef}
      />
      <input
        ref={fileInputRef}
        type="file"
        accept={LIVE_IMAGE_TYPES.join(',')}
        multiple
        hidden
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = '';
          insertFromPicker(files);
        }}
      />
      <div className="mt-1.5 flex items-center justify-between gap-2 px-1 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          {uploading > 0 ? (
            <>
              <Loader2 className="size-3.5 animate-spin" /> Rasm yuklanmoqda...
            </>
          ) : (
            `Rasmlar: ${imageCount}/${RICH_TEXT_LIMITS.imagesPerText}`
          )}
        </span>
        <span
          className={cn(
            'tabular-nums',
            plainLength > RICH_TEXT_LIMITS.textMax * 0.9 && 'font-semibold text-destructive'
          )}
        >
          {plainLength}/{RICH_TEXT_LIMITS.textMax}
        </span>
      </div>
    </div>
  );
}

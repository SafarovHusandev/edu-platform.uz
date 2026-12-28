'use client';

import { useRef, useState } from 'react';
import { Download, Loader2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  downloadTypesTemplate,
  readTypesExcel,
  TYPE_COLUMN_LABELS,
  type TypeRow,
} from '@/lib/psych-types-excel';

// Fayl faqat shaklni to'ldiradi, "Saqlash" bosilmaguncha hech narsa yuborilmaydi
export function FillTypesFromExcel({
  getTypes,
  onFill,
}: {
  getTypes: () => TypeRow[];
  onFill: (types: TypeRow[]) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [reading, setReading] = useState(false);

  async function handleFile(file: File) {
    setReading(true);
    const { rows, errors } = await readTypesExcel(file);
    setReading(false);
    setErrors(errors);
    if (errors.length) return;

    // Kodi bir xil tip yangilanadi (bo'sh katak eskisini o'chirmaydi), yangi kod qo'shiladi
    const current = getTypes();
    const codeOf = (type: TypeRow) => type.code.trim().toUpperCase();
    const merged = current
      .filter((type) => codeOf(type))
      .map((type) => {
        const row = rows.find((r) => r.code === codeOf(type));
        return {
          code: type.code,
          name: row?.name || type.name,
          description: row?.description || type.description,
          professions: row?.professions || type.professions,
        };
      });
    const added = rows.filter((row) => !merged.some((type) => codeOf(type) === row.code));
    onFill([...merged, ...added]);
    toast.success(
      `${rows.length} ta tip to'ldirildi${added.length ? `, yangi: ${added.map((t) => t.code).join(', ')}` : ''}. Tekshirib, "Saqlash"ni bosing`
    );
  }

  return (
    <div className="flex flex-col gap-2 rounded-xl bg-muted/50 p-3">
      <p className="text-sm text-muted-foreground">
        Qo&apos;lda yozmasdan, fayldan to&apos;ldirish mumkin. Ustunlar:{' '}
        {TYPE_COLUMN_LABELS.join(', ')}.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" disabled={reading} onClick={() => input.current?.click()}>
          {reading ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
          Excel&apos;dan to&apos;ldirish
        </Button>
        <Button type="button" variant="outline" onClick={() => downloadTypesTemplate(getTypes())}>
          <Download className="size-4" /> Namuna faylni olish
        </Button>
      </div>
      <input
        ref={input}
        type="file"
        accept=".xlsx"
        hidden
        aria-label="Tiplar fayli"
        onChange={(event) => {
          const file = event.target.files?.[0];
          // Tuzatilgan o'sha faylni qayta tanlash ham ishlashi uchun
          event.target.value = '';
          if (file) handleFile(file);
        }}
      />
      {errors.length > 0 && (
        <ul role="alert" className="list-disc rounded-xl bg-destructive-soft p-3 pl-7 text-sm text-destructive">
          {errors.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

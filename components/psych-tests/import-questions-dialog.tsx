'use client';

import { useState } from 'react';
import { Download, Loader2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useImportPsychQuestions, type PsychType } from '@/hooks/use-psych-tests';
import { validationMessages } from '@/lib/api-client';
import { exportRowsToExcel } from '@/lib/export-results';

const COLUMNS = ['order', 'optionA_label', 'optionA_type', 'optionB_label', 'optionB_type'];

export function ImportPsychQuestionsDialog({
  testId,
  types,
  nextOrder,
  onClose,
}: {
  testId: string;
  types: PsychType[];
  nextOrder: number;
  onClose: () => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const importQuestions = useImportPsychQuestions(testId);
  const messages = validationMessages(importQuestions.error);
  const errors =
    importQuestions.isError && messages.length === 0
      ? ["Faylni yuborib bo'lmadi. Internetni tekshirib, qayta urinib ko'ring"]
      : messages;

  function downloadTemplate() {
    exportRowsToExcel(
      [
        {
          order: nextOrder,
          optionA_label: 'Birinchi variant',
          optionA_type: types[0]?.code ?? 'R',
          optionB_label: 'Ikkinchi variant',
          optionB_type: types[1]?.code ?? 'S',
        },
      ],
      COLUMNS.map((key) => ({ key, label: key })),
      'savollar-namuna'
    );
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto rounded-md sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Savollarni Excel&apos;dan yuklash</DialogTitle>
          <DialogDescription>
            Birinchi qatorda ustun nomlari turadi: {COLUMNS.join(', ')}.{' '}
            {types.length > 0
              ? `Tip kodlari: ${types.map((type) => type.code).join(', ')}.`
              : "Tiplar fayldagi kodlardan o'zi yaratiladi (masalan R, S), nomini keyin yozasiz."}
          </DialogDescription>
        </DialogHeader>
        <Button variant="outline" className="self-start" onClick={downloadTemplate}>
          <Download className="size-4" /> Namuna faylni olish
        </Button>
        <Input
          type="file"
          accept=".xlsx"
          aria-label="Excel fayl"
          onChange={(event) => {
            setFile(event.target.files?.[0] ?? null);
            importQuestions.reset();
          }}
        />
        {errors.length > 0 && (
          <div role="alert" className="rounded-xl bg-destructive-soft p-3 text-destructive">
            <p className="font-semibold">Savollar qo&apos;shilmadi</p>
            <ul className="mt-1 max-h-48 list-disc overflow-y-auto pl-5">
              {errors.map((message, i) => (
                <li key={i}>{message}</li>
              ))}
            </ul>
          </div>
        )}
        <DialogFooter>
          <Button
            size="lg"
            disabled={!file || importQuestions.isPending}
            onClick={() => file && importQuestions.mutate(file, { onSuccess: onClose })}
          >
            {importQuestions.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Upload className="size-4" />
            )}
            Yuklash
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

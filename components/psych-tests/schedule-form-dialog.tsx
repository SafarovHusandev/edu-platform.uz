'use client';

import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import {
  ALL_LETTERS_VALUE,
  TargetGradesEditor,
  type TargetGradeEntry,
} from '@/components/quizzes/target-grades-editor';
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
import { Label } from '@/components/ui/label';
import { useSavePsychTest, type PsychTest } from '@/hooks/use-psych-tests';
import { isoToTashkentLocal, tashkentLocalToIso } from '@/lib/format';

const toLocal = (value: string | null | undefined) => (value ? isoToTashkentLocal(value) : '');
const toIso = (value: string) => (value ? tashkentLocalToIso(value) : null);

// Ochilganda yangidan mount qilinadi (chaqiruvchi shartli render qiladi)
export function PsychScheduleDialog({ test, onClose }: { test: PsychTest; onClose: () => void }) {
  const save = useSavePsychTest(test._id);
  const [from, setFrom] = useState(() => toLocal(test.availableFrom));
  const [until, setUntil] = useState(() => toLocal(test.availableUntil));
  const [grades, setGrades] = useState<TargetGradeEntry[]>(() =>
    (test.targetGrades ?? []).map((grade) => ({
      number: String(grade.number),
      letter: grade.letter ?? ALL_LETTERS_VALUE,
      availableFrom: toLocal(grade.availableFrom),
      availableUntil: toLocal(grade.availableUntil),
      maxAttempts: '',
      timeLimit: '',
    }))
  );
  // datetime-local qiymatlari matn sifatida ham vaqt tartibida turadi
  const wrongOrder = !!from && !!until && until <= from;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (wrongOrder) return;
    // Sinflarning o'z vaqtidagi xatoni backend sinf nomi bilan aytadi
    save.mutate(
      {
        availableFrom: toIso(from),
        availableUntil: toIso(until),
        targetGrades: grades.map((entry) => ({
          number: Number(entry.number),
          letter: entry.letter === ALL_LETTERS_VALUE ? null : entry.letter,
          availableFrom: toIso(entry.availableFrom),
          availableUntil: toIso(entry.availableUntil),
        })),
      },
      { onSuccess: onClose }
    );
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto rounded-md sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Sinf va vaqt</DialogTitle>
          <DialogDescription>
            Sinf tanlanmasa, test barcha sinflarga ochiq bo&apos;ladi. Vaqtlar Toshkent bo&apos;yicha.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="flex min-w-0 flex-col gap-5">
          <div className="flex flex-col gap-2">
            <h3 className="font-bold">Qaysi sinflarga</h3>
            <TargetGradesEditor scheduleOnly value={grades} onChange={setGrades} />
          </div>
          <div className="flex flex-col gap-2">
            <h3 className="font-bold">Umumiy vaqt</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="psych-from">Ochilish vaqti</Label>
                <Input
                  id="psych-from"
                  type="datetime-local"
                  className="h-11"
                  value={from}
                  onChange={(event) => setFrom(event.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="psych-until">Tugash vaqti (deadline)</Label>
                <Input
                  id="psych-until"
                  type="datetime-local"
                  className="h-11"
                  value={until}
                  aria-invalid={wrongOrder}
                  onChange={(event) => setUntil(event.target.value)}
                />
              </div>
            </div>
            {wrongOrder ? (
              <p role="alert" className="text-sm text-destructive">
                Tugash vaqti ochilish vaqtidan keyin bo&apos;lishi kerak
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">
                Bo&apos;sh qoldirilsa, vaqt cheklanmaydi. Biror sinfga boshqa vaqt kerak bo&apos;lsa,
                yuqorida sinf nomini bosing.
              </p>
            )}
          </div>
          <DialogFooter>
            <Button type="submit" size="lg" disabled={save.isPending || wrongOrder}>
              {save.isPending && <Loader2 className="size-4 animate-spin" />}
              Saqlash
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

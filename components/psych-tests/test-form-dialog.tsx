'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { useSavePsychTest, type PsychTest } from '@/hooks/use-psych-tests';

const testSchema = z.object({
  title: z.string().trim().min(2, { error: 'Kamida 2 ta belgi' }).max(150),
  description: z.string().trim().max(2000),
  isActive: z.boolean(),
});

type TestFormValues = z.infer<typeof testSchema>;

// Tiplar bu yerda yo'q: ular Excel'dan olinadi va PsychTypesDialog'da tahrirlanadi. Yangi test
// yashirin yaratiladi, holati keyin o'zgartiriladi.
// Ochilganda yangidan mount qilinadi (chaqiruvchi shartli render qiladi)
export function PsychTestFormDialog({
  test,
  onClose,
  onSaved,
}: {
  test?: PsychTest;
  onClose: () => void;
  onSaved?: (test: PsychTest) => void;
}) {
  const save = useSavePsychTest(test?._id);
  const form = useForm<TestFormValues>({
    resolver: zodResolver(testSchema),
    defaultValues: {
      title: test?.title ?? '',
      description: test?.description ?? '',
      isActive: test?.isActive ?? false,
    },
  });

  function onSubmit(values: TestFormValues) {
    save.mutate(values, {
      onSuccess: (saved) => {
        onClose();
        onSaved?.(saved);
      },
    });
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto rounded-md sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{test ? 'Testni tahrirlash' : 'Yangi test'}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="flex min-w-0 flex-col gap-4">
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Test nomi</FormLabel>
                  <FormControl>
                    <Input className="h-11" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>O&apos;quvchi uchun tushuntirish</FormLabel>
                  <FormControl>
                    <Textarea rows={2} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            {test && (
              <FormField
                control={form.control}
                name="isActive"
                render={({ field }) => (
                  <label className="flex items-center gap-3 font-medium">
                    <Switch checked={field.value} onCheckedChange={field.onChange} />
                    Faol: o&apos;quvchilarga ko&apos;rinadi
                  </label>
                )}
              />
            )}

            <DialogFooter>
              <Button type="submit" size="lg" disabled={save.isPending}>
                {save.isPending && <Loader2 className="size-4 animate-spin" />}
                {test ? 'Saqlash' : 'Davom etish'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

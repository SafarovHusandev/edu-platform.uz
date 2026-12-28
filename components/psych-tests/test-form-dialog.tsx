'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { useFieldArray, useForm } from 'react-hook-form';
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

const typeSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_-]{1,10}$/, { error: 'Lotin harfi yoki raqam' }),
  name: z.string().trim().min(1, { error: 'Nomini kiriting' }).max(150),
  description: z.string().trim().max(1000),
  professions: z.string(),
});

const testSchema = z
  .object({
    title: z.string().trim().min(2, { error: 'Kamida 2 ta belgi' }).max(150),
    description: z.string().trim().max(2000),
    isActive: z.boolean(),
    types: z.array(typeSchema),
  })
  .superRefine(({ types }, ctx) => {
    if (types.length === 1) {
      ctx.addIssue({ code: 'custom', path: ['types'], message: "Kamida 2 ta tip bo'lishi kerak" });
    }
    types.forEach((type, i) => {
      if (types.findIndex((t) => t.code === type.code) < i) {
        ctx.addIssue({ code: 'custom', path: ['types', i, 'code'], message: 'Kod takrorlangan' });
      }
    });
  });

type TestFormValues = z.infer<typeof testSchema>;

const EMPTY_TYPE = { code: '', name: '', description: '', professions: '' };
const MAX_TYPES = 30;

// Yaratishda faqat nomi so'raladi: tiplar Excel'dan olinadi, nomi va holati keyin tahrirlanadi.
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
      types: (test?.types ?? []).map((type) => ({
        code: type.code,
        name: type.name,
        description: type.description ?? '',
        professions: (type.professions ?? []).join(', '),
      })),
    },
  });
  const types = useFieldArray({ control: form.control, name: 'types' });
  const typesError = form.formState.errors.types?.root ?? form.formState.errors.types;

  function onSubmit(values: TestFormValues) {
    save.mutate(
      {
        ...values,
        types: values.types.map((type) => ({
          ...type,
          professions: type.professions
            .split(/[,\n]/)
            .map((p) => p.trim())
            .filter(Boolean),
        })),
      },
      {
        onSuccess: (saved) => {
          onClose();
          onSaved?.(saved);
        },
      }
    );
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
              <>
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

                <div className="flex flex-col gap-3">
                  <h3 className="font-bold">Tiplar</h3>
                  {types.fields.map((item, i) => (
                    <fieldset
                      key={item.id}
                      className="flex flex-col gap-3 rounded-xl border border-border p-3"
                    >
                      <div className="flex items-start gap-2">
                        <FormField
                          control={form.control}
                          name={`types.${i}.code`}
                          render={({ field }) => (
                            <FormItem className="w-24 shrink-0">
                              <FormLabel>Kod</FormLabel>
                              <FormControl>
                                <Input className="uppercase" placeholder="R" {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={form.control}
                          name={`types.${i}.name`}
                          render={({ field }) => (
                            <FormItem className="min-w-0 flex-1">
                              <FormLabel>Nomi</FormLabel>
                              <FormControl>
                                <Input {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          className="mt-6"
                          aria-label={`${i + 1}-tipni olib tashlash`}
                          onClick={() => types.remove(i)}
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                      <FormField
                        control={form.control}
                        name={`types.${i}.description`}
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Tavsifi</FormLabel>
                            <FormControl>
                              <Input {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name={`types.${i}.professions`}
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Tavsiya etiladigan kasblar (vergul bilan)</FormLabel>
                            <FormControl>
                              <Input placeholder="Muhandis, Quruvchi" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </fieldset>
                  ))}
                  <Button
                    type="button"
                    variant="outline"
                    className="self-start"
                    disabled={types.fields.length >= MAX_TYPES}
                    onClick={() =>
                      types.append(types.fields.length ? EMPTY_TYPE : [EMPTY_TYPE, EMPTY_TYPE])
                    }
                  >
                    <Plus className="size-4" /> Tip qo&apos;shish
                  </Button>
                  {typesError?.message && (
                    <p role="alert" className="text-sm text-destructive">
                      {typesError.message}
                    </p>
                  )}
                </div>
              </>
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

'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { useFieldArray, useForm } from 'react-hook-form';
import { z } from 'zod';
import { FillTypesFromExcel } from '@/components/psych-tests/fill-types-from-excel';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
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

const typesSchema = z
  .object({ types: z.array(typeSchema) })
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

type TypesFormValues = z.infer<typeof typesSchema>;

const EMPTY_TYPE = { code: '', name: '', description: '', professions: '' };
const MAX_TYPES = 30;

// Ochilganda yangidan mount qilinadi (chaqiruvchi shartli render qiladi)
export function PsychTypesDialog({ test, onClose }: { test: PsychTest; onClose: () => void }) {
  const save = useSavePsychTest(test._id);
  const form = useForm<TypesFormValues>({
    resolver: zodResolver(typesSchema),
    defaultValues: {
      types: test.types.map((type) => ({
        code: type.code,
        name: type.name,
        description: type.description ?? '',
        professions: (type.professions ?? []).join(', '),
      })),
    },
  });
  const types = useFieldArray({ control: form.control, name: 'types' });
  const typesError = form.formState.errors.types?.root ?? form.formState.errors.types;

  function onSubmit(values: TypesFormValues) {
    save.mutate(
      {
        types: values.types.map((type) => ({
          ...type,
          professions: type.professions
            .split(/[,\n]/)
            .map((p) => p.trim())
            .filter(Boolean),
        })),
      },
      { onSuccess: onClose }
    );
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto rounded-md sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Tiplarga nom berish</DialogTitle>
          <DialogDescription>
            O&apos;quvchi natijasida tipning nomi, tavsifi va kasblari chiqadi. Savollarda ishlatilgan
            kodni o&apos;zgartirib bo&apos;lmaydi.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="flex min-w-0 flex-col gap-4">
            <div className="flex flex-col gap-3">
              <FillTypesFromExcel
                getTypes={() => form.getValues('types')}
                onFill={(filled) => {
                  types.replace(filled);
                  form.clearErrors('types');
                }}
              />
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
            <DialogFooter>
              <Button type="submit" size="lg" disabled={save.isPending}>
                {save.isPending && <Loader2 className="size-4 animate-spin" />}
                Saqlash
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

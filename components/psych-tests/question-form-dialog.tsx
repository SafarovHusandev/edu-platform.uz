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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useSavePsychQuestion, type PsychQuestion, type PsychType } from '@/hooks/use-psych-tests';

const optionSchema = z.object({
  label: z.string().trim().min(1, { error: 'Variantni kiriting' }).max(200),
  typeCode: z.string().min(1, { error: 'Tipni tanlang' }),
});

const questionSchema = z.object({
  order: z.string().regex(/^[1-9]\d*$/, { error: 'Musbat butun son kiriting' }),
  optionA: optionSchema,
  optionB: optionSchema,
});

type QuestionFormValues = z.infer<typeof questionSchema>;

const EMPTY_OPTION = { label: '', typeCode: '' };
const SIDES = [
  { name: 'optionA', letter: 'A' },
  { name: 'optionB', letter: 'B' },
] as const;

export function PsychQuestionFormDialog({
  testId,
  types,
  question,
  nextOrder,
  onClose,
}: {
  testId: string;
  types: PsychType[];
  question?: PsychQuestion;
  nextOrder: number;
  onClose: () => void;
}) {
  const save = useSavePsychQuestion(testId, question?._id);
  const form = useForm<QuestionFormValues>({
    resolver: zodResolver(questionSchema),
    defaultValues: {
      order: String(question?.order ?? nextOrder),
      optionA: question?.optionA ?? EMPTY_OPTION,
      optionB: question?.optionB ?? EMPTY_OPTION,
    },
  });
  const typeItems = types.map((type) => ({
    value: type.code,
    label: `${type.code} · ${type.name}`,
  }));

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto rounded-md sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{question ? 'Savolni tahrirlash' : 'Yangi savol'}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit((values) =>
              save.mutate({ ...values, order: Number(values.order) }, { onSuccess: onClose })
            )}
            className="flex min-w-0 flex-col gap-4"
          >
            <FormField
              control={form.control}
              name="order"
              render={({ field }) => (
                <FormItem className="w-32">
                  <FormLabel>Tartib raqami</FormLabel>
                  <FormControl>
                    <Input inputMode="numeric" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            {SIDES.map(({ name, letter }) => (
              <fieldset
                key={name}
                className="flex min-w-0 flex-col gap-3 rounded-xl border border-border p-3"
              >
                <FormField
                  control={form.control}
                  name={`${name}.label`}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{letter} varianti</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name={`${name}.typeCode`}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Qaysi tipga ball beradi</FormLabel>
                      <Select
                        value={field.value}
                        onValueChange={(value) => field.onChange(value ?? '')}
                        items={typeItems}
                      >
                        <FormControl>
                          <SelectTrigger className="w-full">
                            <SelectValue placeholder="Tipni tanlang" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {typeItems.map((item) => (
                            <SelectItem key={item.value} value={item.value}>
                              {item.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </fieldset>
            ))}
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

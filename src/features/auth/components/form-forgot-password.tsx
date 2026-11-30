"use client";

import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { requestPasswordResetAction } from '../actions';

const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Introduce un email válido"),
});

type FormValues = z.infer<typeof forgotPasswordSchema>;

export function ForgotPasswordForm() {
  const [isLoading, setIsLoading] = useState(false);
  const [sentMessage, setSentMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const form = useForm<FormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  async function onSubmit(data: FormValues) {
    setIsLoading(true);
    setError(null);
    try {
      const res = await requestPasswordResetAction(data.email);
      if ("error" in res) setError(res.error);
      else setSentMessage(res.message);
    } catch {
      setError("Algo ha ido mal. Inténtalo de nuevo.");
    } finally {
      setIsLoading(false);
    }
  }

  if (sentMessage) {
    return (
      <div className="flex flex-col gap-4">
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-[13px] text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
          {sentMessage}
        </div>
        <p className="text-[13px] text-muted-foreground">
          Revisa tu bandeja de entrada (y la carpeta de spam). El enlace caduca en 1 hora.
        </p>
        <Button variant="outline" onClick={() => { setSentMessage(null); form.reset(); }}>
          Usar otro email
        </Button>
      </div>
    );
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4">
        {error && (
          <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-[13px] text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
            {error}
          </div>
        )}
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem className="flex flex-col gap-1 space-y-0">
              <FormLabel>Correo electrónico</FormLabel>
              <FormControl>
                <Input type="email" autoComplete="email" placeholder="nombre@ejemplo.com" disabled={isLoading} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button type="submit" className="mt-2" disabled={isLoading}>
          {isLoading ? "Enviando enlace..." : "Enviar enlace"}
        </Button>
      </form>
    </Form>
  );
}

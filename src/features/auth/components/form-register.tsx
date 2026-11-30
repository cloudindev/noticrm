"use client";

import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { signIn } from 'next-auth/react';
import { registerAction } from '../actions';

const registerSchema = z.object({
  name: z.string().trim().max(100, "El nombre es demasiado largo"),
  email: z.string().trim().email("Introduce un email válido"),
  password: z.string().min(8, "La contraseña debe tener al menos 8 caracteres"),
});

type FormValues = z.infer<typeof registerSchema>;

export function RegisterForm({
  lockedEmail,
  inviteToken,
  callbackUrl,
}: {
  lockedEmail?: string;
  inviteToken?: string;
  callbackUrl?: string | null;
}) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const form = useForm<FormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: "", email: lockedEmail ?? "", password: "" },
  });

  async function onSubmit(data: FormValues) {
    setIsLoading(true);
    setError(null);

    const formData = new FormData();
    formData.append("name", data.name);
    formData.append("email", lockedEmail ?? data.email);
    formData.append("password", data.password);
    if (inviteToken) formData.append("inviteToken", inviteToken);

    try {
      const result = await registerAction(formData);
      if ("error" in result) {
        setError(result.error);
        setIsLoading(false);
        return;
      }

      const signInResult = await signIn("credentials", {
        redirect: false,
        email: result.email,
        password: data.password,
      });
      if (!signInResult || signInResult.error) {
        window.location.assign(`/login?registered=1&email=${encodeURIComponent(result.email)}`);
        return;
      }

      // Invites land in their workspace; everyone else goes through onboarding.
      window.location.assign(inviteToken ? result.redirectTo : callbackUrl ?? result.redirectTo);
    } catch {
      setError("Algo ha ido mal. Inténtalo de nuevo.");
      setIsLoading(false);
    }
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
          name="name"
          render={({ field }) => (
            <FormItem className="flex flex-col gap-1 space-y-0">
              <FormLabel>Nombre <span className="font-normal text-muted-foreground">(opcional)</span></FormLabel>
              <FormControl>
                <Input autoComplete="name" placeholder="Ana García" disabled={isLoading} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem className="flex flex-col gap-1 space-y-0">
              <FormLabel>Email de trabajo</FormLabel>
              <FormControl>
                <Input
                  type="email"
                  autoComplete="email"
                  placeholder="nombre@empresa.com"
                  disabled={isLoading}
                  readOnly={!!lockedEmail}
                  className={lockedEmail ? "bg-muted/50 text-muted-foreground" : undefined}
                  {...field}
                />
              </FormControl>
              {lockedEmail && (
                <p className="text-xs text-muted-foreground">La invitación se envió a este email.</p>
              )}
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="password"
          render={({ field }) => (
            <FormItem className="flex flex-col gap-1 space-y-0">
              <FormLabel>Contraseña</FormLabel>
              <FormControl>
                <Input type="password" autoComplete="new-password" placeholder="Mínimo 8 caracteres" disabled={isLoading} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button type="submit" className="mt-2" disabled={isLoading}>
          {isLoading ? "Creando cuenta..." : inviteToken ? "Crear cuenta y unirme" : "Crear cuenta"}
        </Button>
      </form>
    </Form>
  );
}

"use client";

import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { signIn } from 'next-auth/react';
import Link from 'next/link';
import { getPostLoginRedirectAction } from '../actions';

const loginSchema = z.object({
  email: z.string().trim().email("Introduce un email válido"),
  password: z.string().min(1, "La contraseña es obligatoria"),
});

type FormValues = z.infer<typeof loginSchema>;

const ERROR_MESSAGES: Record<string, string> = {
  CredentialsSignin: "Email o contraseña incorrectos.",
  credentials: "Email o contraseña incorrectos.",
  SessionRequired: "Inicia sesión para continuar.",
  Configuration: "Error de configuración del servidor. Inténtalo más tarde.",
};

function friendlyError(code: string | null | undefined) {
  if (!code) return null;
  return ERROR_MESSAGES[code] ?? "No se pudo iniciar sesión. Inténtalo de nuevo.";
}

export function LoginForm({
  callbackUrl,
  defaultEmail = "",
  notice,
  errorCode,
}: {
  callbackUrl?: string | null;
  defaultEmail?: string;
  notice?: "registered" | "reset" | null;
  errorCode?: string | null;
}) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(friendlyError(errorCode));

  const form = useForm<FormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: defaultEmail, password: "" },
  });

  async function onSubmit(data: FormValues) {
    setIsLoading(true);
    setError(null);
    try {
      const result = await signIn("credentials", {
        redirect: false,
        email: data.email.trim().toLowerCase(),
        password: data.password,
      });

      if (!result || result.error || result.url?.includes("error=")) {
        setError(friendlyError(result?.code || result?.error || "CredentialsSignin"));
        setIsLoading(false);
        return;
      }

      const next = await getPostLoginRedirectAction(callbackUrl);
      // Full reload so server components pick up the new session cookie.
      window.location.assign("redirectTo" in next ? next.redirectTo : "/onboarding");
    } catch {
      setError("Algo ha ido mal. Inténtalo de nuevo.");
      setIsLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {notice === "registered" && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-[13px] text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
          ¡Cuenta creada! Inicia sesión con tus credenciales.
        </div>
      )}
      {notice === "reset" && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-[13px] text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
          Contraseña actualizada. Ya puedes iniciar sesión con la nueva contraseña.
        </div>
      )}
      {error && (
        <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-[13px] text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </div>
      )}

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4">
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

          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem className="flex flex-col gap-1 space-y-0">
                <div className="flex items-center justify-between">
                  <FormLabel>Contraseña</FormLabel>
                  <Link href="/forgot-password" className="text-xs font-medium text-muted-foreground hover:text-foreground">
                    ¿Has olvidado tu contraseña?
                  </Link>
                </div>
                <FormControl>
                  <Input type="password" autoComplete="current-password" disabled={isLoading} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <Button type="submit" className="mt-2" disabled={isLoading}>
            {isLoading ? "Iniciando sesión..." : "Iniciar sesión"}
          </Button>
        </form>
      </Form>
    </div>
  );
}

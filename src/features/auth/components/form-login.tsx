"use client";

import React, { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { getPostLoginRedirectAction } from "../actions";
import { AuthAlert, authInputClass, authLabelClass, authLinkClass, authPrimaryButtonClass, fieldErrorClass } from "./auth-ui";
import { PasswordInput } from "./password-input";

const loginSchema = z.object({
  email: z.string().trim().min(1, "Introduce tu email").email("Introduce un email válido"),
  password: z.string().min(1, "Introduce tu contraseña"),
});

type FormValues = z.infer<typeof loginSchema>;

const ERROR_MESSAGES: Record<string, string> = {
  CredentialsSignin: "Email o contraseña incorrectos.",
  credentials: "Email o contraseña incorrectos.",
  SessionRequired: "Inicia sesión para continuar.",
  Configuration: "Error de configuración del servidor. Inténtalo más tarde.",
  rate_limited: "Demasiados intentos. Espera unos minutos e inténtalo de nuevo.",
};

function friendlyError(code: string | null | undefined) {
  if (!code) return null;
  return ERROR_MESSAGES[code] ?? "No se pudo iniciar sesión. Inténtalo de nuevo.";
}

/** Only autofocus where it won't pop up a virtual keyboard. */
function canAutofocus() {
  return typeof window !== "undefined" && window.matchMedia("(pointer: fine)").matches;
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

  const { setFocus } = form;
  useEffect(() => {
    if (canAutofocus()) setFocus(defaultEmail ? "password" : "email");
  }, [setFocus, defaultEmail]);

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
        form.resetField("password");
        form.setFocus("password");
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

  const credentialsError = error === ERROR_MESSAGES.CredentialsSignin;

  return (
    <div className="flex flex-col gap-5">
      {notice === "registered" && !error && (
        <AuthAlert variant="success">¡Cuenta creada! Inicia sesión con tus credenciales.</AuthAlert>
      )}
      {notice === "reset" && !error && (
        <AuthAlert variant="success">Contraseña actualizada. Ya puedes iniciar sesión con la nueva contraseña.</AuthAlert>
      )}
      {error && (
        <AuthAlert variant="error">
          {error}
          {credentialsError && (
            <>
              {" "}
              <Link href="/forgot-password" className="font-medium underline underline-offset-2">
                ¿Restablecer contraseña?
              </Link>
            </>
          )}
        </AuthAlert>
      )}

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem className="flex flex-col gap-1.5 space-y-0">
                <FormLabel className={authLabelClass}>Email</FormLabel>
                <FormControl>
                  <Input
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    autoCapitalize="none"
                    spellCheck={false}
                    placeholder="nombre@empresa.com"
                    disabled={isLoading}
                    className={authInputClass}
                    {...field}
                  />
                </FormControl>
                <FormMessage className={fieldErrorClass} />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="password"
            render={({ field, fieldState }) => (
              <FormItem className="flex flex-col gap-1.5 space-y-0">
                <div className="flex items-center justify-between">
                  <FormLabel className={authLabelClass}>Contraseña</FormLabel>
                  <Link href="/forgot-password" className={`text-[12.5px] ${authLinkClass}`}>
                    ¿Has olvidado tu contraseña?
                  </Link>
                </div>
                <FormControl>
                  <PasswordInput
                    autoComplete="current-password"
                    placeholder="Tu contraseña"
                    disabled={isLoading}
                    aria-invalid={credentialsError || fieldState.invalid}
                    className={authInputClass}
                    {...field}
                  />
                </FormControl>
                <FormMessage className={fieldErrorClass} />
              </FormItem>
            )}
          />

          <Button type="submit" className={`mt-1 ${authPrimaryButtonClass}`} disabled={isLoading}>
            {isLoading && <Loader2 className="size-4 animate-spin" aria-hidden />}
            {isLoading ? "Iniciando sesión…" : "Iniciar sesión"}
          </Button>
        </form>
      </Form>
    </div>
  );
}

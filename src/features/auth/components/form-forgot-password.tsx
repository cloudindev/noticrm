"use client";

import React, { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import Link from "next/link";
import { ArrowLeft, Loader2, MailCheck } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { requestPasswordResetAction } from "../actions";
import {
  AuthAlert,
  AuthHeader,
  authInputClass,
  authLabelClass,
  authLinkClass,
  authPrimaryButtonClass,
  authSecondaryButtonClass,
  fieldErrorClass,
} from "./auth-ui";

const forgotPasswordSchema = z.object({
  email: z.string().trim().min(1, "Introduce tu email").email("Introduce un email válido"),
});

type FormValues = z.infer<typeof forgotPasswordSchema>;

function canAutofocus() {
  return typeof window !== "undefined" && window.matchMedia("(pointer: fine)").matches;
}

/** Owns the whole forgot-password screen so the header can switch to the "check your inbox" state. */
export function ForgotPasswordForm() {
  const [isLoading, setIsLoading] = useState(false);
  const [sent, setSent] = useState<{ message: string; email: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const form = useForm<FormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  const { setFocus } = form;
  useEffect(() => {
    if (!sent && canAutofocus()) setFocus("email");
  }, [setFocus, sent]);

  async function onSubmit(data: FormValues) {
    setIsLoading(true);
    setError(null);
    try {
      const res = await requestPasswordResetAction(data.email);
      if ("error" in res) setError(res.error);
      else setSent({ message: res.message, email: data.email.trim() });
    } catch {
      setError("Algo ha ido mal. Inténtalo de nuevo.");
    } finally {
      setIsLoading(false);
    }
  }

  const backToLogin = (
    <Link href="/login" className={`inline-flex items-center gap-1.5 text-[13px] ${authLinkClass}`}>
      <ArrowLeft className="size-3.5" aria-hidden />
      Volver a iniciar sesión
    </Link>
  );

  if (sent) {
    return (
      <div className="flex flex-col gap-7">
        <AuthHeader
          icon={<MailCheck />}
          title="Revisa tu correo"
          description={
            <>
              Si existe una cuenta para <span className="font-medium text-foreground">{sent.email}</span>, recibirás un
              enlace para elegir una nueva contraseña.
            </>
          }
        />
        <AuthAlert variant="success">{sent.message}</AuthAlert>
        <div className="flex flex-col gap-3">
          <p className="text-[13px] leading-relaxed text-muted-foreground">
            El enlace caduca en 1 hora. Si no lo ves en unos minutos, revisa la carpeta de spam o correo no deseado.
          </p>
          <Button
            variant="outline"
            className={authSecondaryButtonClass}
            onClick={() => {
              setSent(null);
              form.reset();
            }}
          >
            Probar con otro email
          </Button>
        </div>
        {backToLogin}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-7">
      <AuthHeader
        title="Recupera tu contraseña"
        description="Introduce el email de tu cuenta y te enviaremos un enlace para restablecerla."
      />

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
          {error && <AuthAlert variant="error">{error}</AuthAlert>}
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

          <Button type="submit" className={`mt-1 ${authPrimaryButtonClass}`} disabled={isLoading}>
            {isLoading && <Loader2 className="size-4 animate-spin" aria-hidden />}
            {isLoading ? "Enviando enlace…" : "Enviar enlace de recuperación"}
          </Button>
        </form>
      </Form>

      {backToLogin}
    </div>
  );
}

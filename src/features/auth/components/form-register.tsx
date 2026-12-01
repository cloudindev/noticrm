"use client";

import React, { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { Loader2, Lock } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { cn } from "@/lib/utils";
import { registerAction } from "../actions";
import { AuthAlert, authInputClass, authLabelClass, authPrimaryButtonClass, fieldErrorClass } from "./auth-ui";
import { MIN_PASSWORD_LENGTH, PasswordInput, PasswordStrength } from "./password-input";

const registerSchema = z.object({
  name: z.string().trim().min(1, "Introduce tu nombre").max(100, "El nombre es demasiado largo"),
  email: z.string().trim().min(1, "Introduce tu email").email("Introduce un email válido"),
  password: z
    .string()
    .min(MIN_PASSWORD_LENGTH, `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres`)
    .max(200, "La contraseña es demasiado larga"),
});

type FormValues = z.infer<typeof registerSchema>;

function canAutofocus() {
  return typeof window !== "undefined" && window.matchMedia("(pointer: fine)").matches;
}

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
  /** Set when the email already has an account: we offer a link to sign in with it. */
  const [takenEmail, setTakenEmail] = useState<string | null>(null);

  const form = useForm<FormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: "", email: lockedEmail ?? "", password: "" },
  });
  const password = useWatch({ control: form.control, name: "password" });

  const { setFocus } = form;
  useEffect(() => {
    if (canAutofocus()) setFocus("name");
  }, [setFocus]);

  function loginHrefFor(email: string) {
    const params = new URLSearchParams({ email });
    const next = inviteToken ? `/invite?token=${inviteToken}` : callbackUrl;
    if (next) params.set("callbackUrl", next);
    return `/login?${params.toString()}`;
  }

  async function onSubmit(data: FormValues) {
    setIsLoading(true);
    setError(null);
    setTakenEmail(null);

    const email = lockedEmail ?? data.email.trim();
    const formData = new FormData();
    formData.append("name", data.name.trim());
    formData.append("email", email);
    formData.append("password", data.password);
    if (inviteToken) formData.append("inviteToken", inviteToken);

    try {
      const result = await registerAction(formData);
      if ("error" in result) {
        if (result.code === "EMAIL_TAKEN") {
          setTakenEmail(email.toLowerCase());
          form.setError("email", { type: "server", message: "Este email ya está registrado" });
        } else {
          setError(result.error);
        }
        setIsLoading(false);
        return;
      }

      const signInResult = await signIn("credentials", {
        redirect: false,
        email: result.email,
        password: data.password,
      });
      if (!signInResult || signInResult.error) {
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- auth state changed: full reload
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
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
        {error && <AuthAlert variant="error">{error}</AuthAlert>}
        {takenEmail && (
          <AuthAlert variant="error">
            Ya existe una cuenta con <span className="font-medium">{takenEmail}</span>.{" "}
            <Link href={loginHrefFor(takenEmail)} className="font-medium underline underline-offset-2">
              Inicia sesión
            </Link>{" "}
            o{" "}
            <Link href="/forgot-password" className="font-medium underline underline-offset-2">
              restablece la contraseña
            </Link>
            .
          </AuthAlert>
        )}

        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem className="flex flex-col gap-1.5 space-y-0">
              <FormLabel className={authLabelClass}>Nombre completo</FormLabel>
              <FormControl>
                <Input
                  autoComplete="name"
                  placeholder="Ana García"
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
          name="email"
          render={({ field }) => (
            <FormItem className="flex flex-col gap-1.5 space-y-0">
              <FormLabel className={authLabelClass}>Email de trabajo</FormLabel>
              <div className="relative">
                <FormControl>
                  <Input
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    autoCapitalize="none"
                    spellCheck={false}
                    placeholder="nombre@empresa.com"
                    disabled={isLoading}
                    readOnly={!!lockedEmail}
                    className={cn(authInputClass, lockedEmail && "bg-muted/60 pr-9 text-muted-foreground")}
                    {...field}
                    onChange={(e) => {
                      if (takenEmail) setTakenEmail(null);
                      field.onChange(e);
                    }}
                  />
                </FormControl>
                {lockedEmail && (
                  <Lock className="pointer-events-none absolute top-1/2 right-3 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden />
                )}
              </div>
              {lockedEmail && (
                <p className="text-[12px] text-muted-foreground">La invitación se envió a este email.</p>
              )}
              <FormMessage className={fieldErrorClass} />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="password"
          render={({ field }) => (
            <FormItem className="flex flex-col gap-1.5 space-y-0">
              <FormLabel className={authLabelClass}>Contraseña</FormLabel>
              <FormControl>
                <PasswordInput
                  autoComplete="new-password"
                  placeholder={`Mínimo ${MIN_PASSWORD_LENGTH} caracteres`}
                  disabled={isLoading}
                  className={authInputClass}
                  {...field}
                />
              </FormControl>
              <PasswordStrength password={password ?? ""} />
              <FormMessage className={fieldErrorClass} />
            </FormItem>
          )}
        />

        <Button type="submit" className={`mt-1 ${authPrimaryButtonClass}`} disabled={isLoading}>
          {isLoading && <Loader2 className="size-4 animate-spin" aria-hidden />}
          {isLoading ? "Creando cuenta…" : inviteToken ? "Crear cuenta y unirme" : "Crear cuenta gratis"}
        </Button>

        {!inviteToken && (
          <p className="text-center text-[12px] text-muted-foreground">
            14 días gratis · sin tarjeta · cancela cuando quieras
          </p>
        )}
      </form>
    </Form>
  );
}

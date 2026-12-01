"use client";

import React, { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { toast } from "sonner";
import { resetPasswordAction } from "../actions";
import { AuthAlert, authInputClass, authLabelClass, authPrimaryButtonClass, fieldErrorClass } from "./auth-ui";
import { MIN_PASSWORD_LENGTH, PasswordInput, PasswordStrength } from "./password-input";

const schema = z
  .object({
    password: z
      .string()
      .min(MIN_PASSWORD_LENGTH, `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres`)
      .max(200, "La contraseña es demasiado larga"),
    confirmPassword: z.string().min(1, "Repite la contraseña"),
  })
  .refine((d) => d.password === d.confirmPassword, { message: "Las contraseñas no coinciden", path: ["confirmPassword"] });

type FormValues = z.infer<typeof schema>;

export function ResetPasswordForm({ token, email }: { token: string; email: string }) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { password: "", confirmPassword: "" },
  });
  const password = useWatch({ control: form.control, name: "password" });

  const { setFocus } = form;
  useEffect(() => {
    if (window.matchMedia("(pointer: fine)").matches) setFocus("password");
  }, [setFocus]);

  async function onSubmit(data: FormValues) {
    setIsLoading(true);
    setError(null);
    try {
      const res = await resetPasswordAction({ token, ...data });
      if ("error" in res) {
        setError(res.error);
        setIsLoading(false);
        return;
      }
      toast.success("Contraseña actualizada");
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- auth state changed: full reload
      window.location.assign(`/login?reset=1&email=${encodeURIComponent(email)}`);
    } catch {
      setError("Algo ha ido mal. Inténtalo de nuevo.");
      setIsLoading(false);
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
        {error && <AuthAlert variant="error">{error}</AuthAlert>}
        {/* Hidden username helps password managers associate the new password. */}
        <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
        <FormField
          control={form.control}
          name="password"
          render={({ field }) => (
            <FormItem className="flex flex-col gap-1.5 space-y-0">
              <FormLabel className={authLabelClass}>Nueva contraseña</FormLabel>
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
        <FormField
          control={form.control}
          name="confirmPassword"
          render={({ field }) => (
            <FormItem className="flex flex-col gap-1.5 space-y-0">
              <FormLabel className={authLabelClass}>Repite la contraseña</FormLabel>
              <FormControl>
                <PasswordInput autoComplete="new-password" disabled={isLoading} className={authInputClass} {...field} />
              </FormControl>
              <FormMessage className={fieldErrorClass} />
            </FormItem>
          )}
        />
        <Button type="submit" className={`mt-1 ${authPrimaryButtonClass}`} disabled={isLoading}>
          {isLoading && <Loader2 className="size-4 animate-spin" aria-hidden />}
          {isLoading ? "Guardando…" : "Guardar nueva contraseña"}
        </Button>
      </form>
    </Form>
  );
}

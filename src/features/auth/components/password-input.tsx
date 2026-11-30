"use client";

import React, { useState } from "react";
import { Check, Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** Password field with a show/hide toggle. Extra props (id, aria-*, ref…) go to the <input>. */
export function PasswordInput({ className, ...props }: Omit<React.ComponentProps<"input">, "type">) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <Input {...props} type={visible ? "text" : "password"} className={cn("pr-10", className)} />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        disabled={props.disabled}
        aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
        aria-pressed={visible}
        title={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-lg text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:text-foreground focus-visible:ring-3 focus-visible:ring-[#2f6bff]/25 disabled:pointer-events-none disabled:opacity-50"
      >
        {visible ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
      </button>
    </div>
  );
}

export const MIN_PASSWORD_LENGTH = 8;

/** 0 = empty, 1 = below the minimum, 2–4 = increasingly strong (length first, then character variety). */
export function passwordScore(pw: string) {
  if (!pw) return 0;
  if (pw.length < MIN_PASSWORD_LENGTH) return 1;
  const variety = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(pw)).length;
  let score = 2;
  if (pw.length >= 12 || variety >= 3) score++;
  if ((pw.length >= 12 && variety >= 3) || pw.length >= 16 || (variety === 4 && pw.length >= 10)) score++;
  return Math.min(score, 4);
}

const LEVELS = [
  { label: "", bar: "bg-border", text: "text-muted-foreground" },
  { label: "Demasiado corta", bar: "bg-red-500", text: "text-red-600 dark:text-red-400" },
  { label: "Mejorable", bar: "bg-amber-500", text: "text-amber-600 dark:text-amber-400" },
  { label: "Buena", bar: "bg-[#2f6bff]", text: "text-[#2f6bff] dark:text-[#6f9bff]" },
  { label: "Fuerte", bar: "bg-emerald-500", text: "text-emerald-600 dark:text-emerald-400" },
];

export function PasswordStrength({ password, id }: { password: string; id?: string }) {
  const score = passwordScore(password);
  const level = LEVELS[score];
  const longEnough = password.length >= MIN_PASSWORD_LENGTH;

  return (
    <div id={id} className="flex flex-col gap-1.5 pt-0.5">
      <div className="flex gap-1" aria-hidden>
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className={cn("h-1 flex-1 rounded-full transition-colors duration-300", i <= score ? level.bar : "bg-border")}
          />
        ))}
      </div>
      <div className="flex items-center justify-between gap-3 text-[12px]">
        <span
          className={cn(
            "flex items-center gap-1 transition-colors",
            longEnough ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground"
          )}
        >
          <Check className={cn("size-3.5", longEnough ? "opacity-100" : "opacity-40")} aria-hidden />
          Mínimo {MIN_PASSWORD_LENGTH} caracteres
        </span>
        <span aria-live="polite" className={cn("font-medium", level.text)}>
          {password ? `Seguridad: ${level.label.toLowerCase()}` : null}
        </span>
      </div>
    </div>
  );
}

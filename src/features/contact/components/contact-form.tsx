"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { ArrowRight, Check, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { submitContactForm, type ContactFormResult } from "../actions";
import { CONTACT_LIMITS, CONTACT_TOPICS, type ContactTopic } from "../topics";

type Field = "name" | "email" | "topic" | "message";

const inputClass =
  "w-full rounded-lg border border-border bg-background px-3 text-[14.5px] text-foreground shadow-xs outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-[#2f6bff]/60 focus-visible:ring-3 focus-visible:ring-[#2f6bff]/20 aria-[invalid=true]:border-red-500/60 aria-[invalid=true]:ring-red-500/15";

function Label({ htmlFor, children, optional }: { htmlFor: string; children: React.ReactNode; optional?: boolean }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 flex items-center justify-between text-[13.5px] font-medium text-foreground">
      {children}
      {optional && <span className="text-[12px] font-normal text-muted-foreground">Opcional</span>}
    </label>
  );
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-1.5 text-[12.5px] text-red-600 dark:text-red-400">
      {message}
    </p>
  );
}

export function ContactForm({ defaultTopic }: { defaultTopic?: ContactTopic }) {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<ContactFormResult | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  const fieldError = (f: Field) => (result && !result.ok && result.field === f ? result.error : undefined);
  const generalError = result && !result.ok && !result.field ? result.error : null;

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const input = {
      name: String(fd.get("name") ?? ""),
      email: String(fd.get("email") ?? ""),
      company: String(fd.get("company") ?? ""),
      topic: String(fd.get("topic") ?? ""),
      message: String(fd.get("message") ?? ""),
      website: String(fd.get("website") ?? ""),
    };
    startTransition(async () => {
      const res = await submitContactForm(input);
      setResult(res);
      if (res.ok) setSentTo(input.email.trim());
      else if (res.field) document.getElementById(`contact-${res.field}`)?.focus();
    });
  }

  if (result?.ok) {
    return (
      <div role="status" className="flex flex-col items-center px-4 py-10 text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
          <Check className="size-6" strokeWidth={2.5} />
        </span>
        <h2 className="mt-5 text-[20px] font-semibold tracking-[-0.02em] text-foreground">¡Mensaje enviado!</h2>
        <p className="mt-2 max-w-[380px] text-[14.5px] leading-relaxed text-muted-foreground">
          Gracias por escribirnos. Te responderemos{sentTo ? <> a <span className="font-medium text-foreground">{sentTo}</span></> : null} lo
          antes posible.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Link
            href="/ayuda"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-background px-3.5 text-[13.5px] font-medium text-foreground shadow-xs transition-colors hover:bg-muted"
          >
            Visitar el centro de ayuda
          </Link>
          <button
            type="button"
            onClick={() => {
              setResult(null);
              setMessage("");
            }}
            className="inline-flex h-9 items-center rounded-lg px-3.5 text-[13.5px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            Enviar otro mensaje
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="contact-name">Nombre</Label>
          <input
            id="contact-name"
            name="name"
            autoComplete="name"
            required
            maxLength={CONTACT_LIMITS.name}
            aria-invalid={!!fieldError("name")}
            aria-describedby={fieldError("name") ? "contact-name-error" : undefined}
            className={cn(inputClass, "h-10")}
            placeholder="Laura García"
          />
          <FieldError id="contact-name-error" message={fieldError("name")} />
        </div>
        <div>
          <Label htmlFor="contact-email">Email</Label>
          <input
            id="contact-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            maxLength={CONTACT_LIMITS.email}
            aria-invalid={!!fieldError("email")}
            aria-describedby={fieldError("email") ? "contact-email-error" : undefined}
            className={cn(inputClass, "h-10")}
            placeholder="laura@tuempresa.com"
          />
          <FieldError id="contact-email-error" message={fieldError("email")} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="contact-company" optional>
            Empresa
          </Label>
          <input
            id="contact-company"
            name="company"
            autoComplete="organization"
            maxLength={CONTACT_LIMITS.company}
            className={cn(inputClass, "h-10")}
            placeholder="Estudio Norte"
          />
        </div>
        <div>
          <Label htmlFor="contact-topic">Motivo</Label>
          <select
            id="contact-topic"
            name="topic"
            required
            defaultValue={defaultTopic ?? ""}
            aria-invalid={!!fieldError("topic")}
            className={cn(inputClass, "h-10 appearance-none bg-[url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='16' height='16' fill='none' stroke='%2371717a' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='m4 6 4 4 4-4'/></svg>\")] bg-[length:16px] bg-[right_10px_center] bg-no-repeat pr-9")}
          >
            <option value="" disabled>
              Elige un motivo
            </option>
            {CONTACT_TOPICS.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
          <FieldError id="contact-topic-error" message={fieldError("topic")} />
        </div>
      </div>

      <div>
        <Label htmlFor="contact-message">Mensaje</Label>
        <textarea
          id="contact-message"
          name="message"
          required
          rows={6}
          maxLength={CONTACT_LIMITS.message}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          aria-invalid={!!fieldError("message")}
          aria-describedby={fieldError("message") ? "contact-message-error" : undefined}
          className={cn(inputClass, "resize-y py-2.5 leading-relaxed")}
          placeholder="Cuéntanos en qué podemos ayudarte…"
        />
        <div className="mt-1.5 flex items-start justify-between gap-3">
          <FieldError id="contact-message-error" message={fieldError("message")} />
          <span className="ml-auto shrink-0 text-[12px] tabular-nums text-muted-foreground">
            {message.length.toLocaleString("es-ES")} / {CONTACT_LIMITS.message.toLocaleString("es-ES")}
          </span>
        </div>
      </div>

      {/* Honeypot: invisible to people and screen readers. */}
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="contact-website">Web</label>
        <input id="contact-website" name="website" tabIndex={-1} autoComplete="off" />
      </div>

      {generalError && (
        <p role="alert" className="rounded-lg border border-red-500/25 bg-red-500/[0.06] px-3 py-2 text-[13.5px] text-red-700 dark:text-red-400">
          {generalError}
        </p>
      )}

      <div className="flex flex-col-reverse gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[12.5px] leading-relaxed text-muted-foreground">
          Usaremos tus datos solo para responderte. Más información en la{" "}
          <Link href="/privacy" className="font-medium text-foreground underline underline-offset-4">
            política de privacidad
          </Link>
          .
        </p>
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#2f6bff] px-4 text-[14px] font-medium text-white shadow-[0_1px_2px_rgb(16_24_40/0.12),inset_0_1px_0_rgb(255_255_255/0.14)] transition-colors hover:bg-[#1f5af0] disabled:opacity-60"
        >
          {pending ? <Loader2 className="size-4 animate-spin" /> : null}
          Enviar mensaje
          {!pending && <ArrowRight className="size-4" />}
        </button>
      </div>
    </form>
  );
}

"use client";

import React, { useState } from "react";
import { toast } from "sonner";
import { Mail, Send, NotebookPen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { sendOrLogEmail } from "../actions";
import { ClientDate } from "./client-date";

const listDate = (d: Date) => d.toLocaleString("es-ES", { dateStyle: "medium", timeStyle: "short" });

export interface EmailComposerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tenantSlug: string;
  defaultTo?: string | null;
  personId?: string | null;
  companyId?: string | null;
  leadId?: string | null;
  onDone?: () => void;
}

export function EmailComposer({ open, onOpenChange, tenantSlug, defaultTo, personId, companyId, leadId, onDone }: EmailComposerProps) {
  const [to, setTo] = useState(defaultTo ?? "");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [direction, setDirection] = useState<"OUTBOUND" | "INBOUND">("OUTBOUND");
  const [busy, setBusy] = useState<null | "send" | "log">(null);

  // Start from a blank draft whenever the composer opens (or its recipient changes while open).
  // Adjusts state during render instead of in an effect.
  const [synced, setSynced] = useState({ open, defaultTo });
  if (synced.open !== open || synced.defaultTo !== defaultTo) {
    setSynced({ open, defaultTo });
    if (open) {
      setTo(defaultTo ?? "");
      setSubject("");
      setBody("");
      setDirection("OUTBOUND");
    }
  }

  const submit = async (mode: "send" | "log") => {
    setBusy(mode);
    const res = await sendOrLogEmail(tenantSlug, { to, subject, body, mode, personId, companyId, leadId, direction });
    setBusy(null);
    if ("error" in res) return toast.error(res.error);
    toast.success(mode === "send" ? "Email enviado" : "Email registrado");
    onOpenChange(false);
    onDone?.();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Mail size={18} className="text-muted-foreground" /> Nuevo email
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="flex gap-1 rounded-lg bg-muted/50 p-1 text-xs w-fit">
            {(["OUTBOUND", "INBOUND"] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDirection(d)}
                className={`px-2.5 py-1 rounded-md ${direction === d ? "bg-background shadow-sm font-medium" : "text-muted-foreground"}`}
              >
                {d === "OUTBOUND" ? "Enviado / a enviar" : "Recibido"}
              </button>
            ))}
          </div>
          <Input value={to} onChange={(e) => setTo(e.target.value)} placeholder={direction === "INBOUND" ? "Remitente" : "Para"} type="email" />
          <Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Asunto" />
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Escribe tu mensaje…"
            rows={9}
            className="w-full rounded-lg border border-input bg-transparent p-3 text-sm outline-none focus:ring-2 focus:ring-ring/30 resize-y"
          />
          <div className="flex items-center justify-between gap-2 pt-1">
            <p className="text-[11px] text-muted-foreground max-w-[55%]">
              «Registrar» guarda el email en el historial sin enviarlo (p. ej. si lo enviaste desde tu correo).
            </p>
            <div className="flex gap-2">
              <Button variant="outline" disabled={!!busy} onClick={() => submit("log")} className="gap-1.5">
                <NotebookPen size={14} /> {busy === "log" ? "Guardando…" : "Registrar"}
              </Button>
              {direction === "OUTBOUND" && (
                <Button disabled={!!busy} onClick={() => submit("send")} className="gap-1.5 bg-[#2f6bff] hover:bg-[#1a55e8] text-white">
                  <Send size={14} /> {busy === "send" ? "Enviando…" : "Enviar"}
                </Button>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export type EmailDTO = {
  id: string;
  subject: string;
  body: string;
  direction: string;
  status: string;
  sentAt: string;
  toEmail: string | null;
  fromEmail: string | null;
};

export function EmailList({ emails, empty = "Sin emails registrados." }: { emails: EmailDTO[]; empty?: string }) {
  const [openId, setOpenId] = useState<string | null>(null);
  if (emails.length === 0) return <p className="text-sm text-muted-foreground py-8 text-center">{empty}</p>;
  return (
    <div className="border border-border/50 rounded-xl divide-y divide-border/40 overflow-hidden">
      {emails.map((e) => (
        <button
          key={e.id}
          type="button"
          onClick={() => setOpenId(openId === e.id ? null : e.id)}
          className="w-full text-left px-4 py-3 hover:bg-muted/30 transition-colors block"
        >
          <div className="flex items-center gap-2">
            <span
              className={`text-[10px] font-semibold uppercase rounded px-1.5 py-0.5 ${
                e.direction === "INBOUND"
                  ? "bg-sky-100 dark:bg-sky-500/15 text-sky-700 dark:text-sky-400"
                  : e.status === "SENT"
                    ? "bg-green-100 dark:bg-green-500/15 text-green-700 dark:text-green-400"
                    : e.status === "FAILED"
                      ? "bg-red-100 dark:bg-red-500/15 text-red-700 dark:text-red-400"
                      : "bg-muted text-muted-foreground"
              }`}
            >
              {e.direction === "INBOUND" ? "Recibido" : e.status === "SENT" ? "Enviado" : e.status === "FAILED" ? "Error" : "Registrado"}
            </span>
            <span className="text-[13px] font-semibold truncate flex-1">{e.subject}</span>
            <ClientDate iso={e.sentAt} format={listDate} className="text-xs text-muted-foreground shrink-0" />
          </div>
          <div className="text-xs text-muted-foreground mt-1 truncate">
            {e.direction === "INBOUND" ? `De: ${e.fromEmail ?? "—"}` : `Para: ${e.toEmail ?? "—"}`}
          </div>
          {openId === e.id ? (
            <p className="text-sm whitespace-pre-wrap mt-3 leading-relaxed">{e.body}</p>
          ) : (
            <p className="text-xs text-muted-foreground mt-1 line-clamp-1">{e.body}</p>
          )}
        </button>
      ))}
    </div>
  );
}

"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { BellRing, Check, Copy, Download, ExternalLink, FileCheck2, History, Loader2, RefreshCw, ShieldCheck, Smartphone, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { fmtDate } from "@/features/invoicing/calc";
import { Card } from "@/features/invoicing/components/ui";
import { cn } from "@/lib/utils";
import { cancelSignature, getInPersonSigningUrl, getSignatureEvents, remindSignature, syncSignatureRequest } from "../actions";
import { DF, SIGNER_STATUS_LABEL } from "../messages";
import { isActiveSignature, type SignatureRequestDTO } from "../types";
import { SignatureBadge } from "./signature-badge";

type HistoryItem = { key: string; label: string; at: string | null; who: string | null; description: string | null };

const dateTime = (d: string | null) =>
  d
    ? new Intl.DateTimeFormat("es-ES", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" }).format(new Date(d))
    : "—";

export function SignaturePanel({
  tenantSlug,
  current,
  previous,
  canSend,
  live,
}: {
  tenantSlug: string;
  current: SignatureRequestDTO;
  previous: SignatureRequestDTO[];
  canSend: boolean;
  /** False when the module is off: read-only view of the stored result, no DocuFirma calls. */
  live: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryItem[] | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const active = live && isActiveSignature(current.status);

  const run = async (key: string, fn: () => Promise<{ error: string } | { success: true }>, ok?: string) => {
    setBusy(key);
    const res = await fn();
    setBusy(null);
    if ("error" in res) return toast.error(res.error);
    if (ok) toast.success(ok);
    router.refresh();
  };

  const openHistory = async () => {
    setHistory(null);
    setHistoryOpen(true);
    const res = await getSignatureEvents(tenantSlug, current.id);
    if ("error" in res) {
      setHistoryOpen(false);
      return toast.error(res.error);
    }
    setHistory(res.events);
  };

  const openInPerson = async (signerId: string) => {
    const tab = window.open("about:blank", "_blank");
    setBusy(`ip:${signerId}`);
    const res = await getInPersonSigningUrl(tenantSlug, current.id, signerId);
    setBusy(null);
    if ("error" in res) {
      tab?.close();
      return toast.error(res.error);
    }
    if (tab) tab.location.assign(res.url);
    else window.location.assign(res.url);
  };

  const copyCode = async () => {
    if (!current.verificationCode) return;
    await navigator.clipboard?.writeText(current.verificationCode).catch(() => undefined);
    toast.success("Código copiado");
  };

  return (
    <Card
      title={
        <span className="flex items-center gap-1.5">
          <FileCheck2 size={14} className="text-[#2f6bff]" /> {DF.panelTitle}
        </span>
      }
      action={<SignatureBadge display={current.display} />}
    >
      <div className="space-y-3 text-[13px]">
        <ul className="space-y-1.5">
          {current.signers.map((s) => (
            <li key={s.id} className="flex items-start justify-between gap-2">
              <span className="min-w-0">
                <span className="block truncate font-medium">{s.name}</span>
                {s.email && <span className="block truncate text-[11px] text-muted-foreground">{s.email}</span>}
                {s.declineReason && <span className="block text-[11px] text-red-600">{DF.declinedReason(s.declineReason)}</span>}
              </span>
              <span className="flex shrink-0 flex-col items-end gap-1">
                <span
                  className={cn(
                    "text-[11px]",
                    s.status === "signed" ? "text-emerald-600" : s.status === "declined" ? "text-red-600" : "text-muted-foreground"
                  )}
                >
                  {s.status === "signed" && <Check size={11} className="mr-0.5 inline" />}
                  {SIGNER_STATUS_LABEL[s.status] ?? s.status}
                  {s.signedAt ? ` · ${fmtDate(s.signedAt)}` : ""}
                </span>
                {active && canSend && s.delivery === "in_person" && s.status !== "signed" && s.status !== "declined" && (
                  <button
                    type="button"
                    onClick={() => openInPerson(s.id)}
                    disabled={!!busy}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2f6bff] hover:text-[#1a55e8]"
                  >
                    {busy === `ip:${s.id}` ? <Loader2 size={11} className="animate-spin" /> : <Smartphone size={11} />} {DF.openInPerson}
                  </button>
                )}
              </span>
            </li>
          ))}
        </ul>

        <dl className="space-y-1 border-t border-border/40 pt-2 text-[12px] text-muted-foreground">
          {current.sentAt && <div>{DF.sentOn(dateTime(current.sentAt))}</div>}
          {active && current.expiresAt && <div>{DF.expiresOn(fmtDate(current.expiresAt))}</div>}
          {current.completedAt && <div className="text-emerald-700 dark:text-emerald-400">{DF.completedOn(dateTime(current.completedAt))}</div>}
        </dl>

        {current.verificationCode && (
          <div className="rounded-md border border-border/60 bg-muted/20 px-2.5 py-2">
            <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{DF.verificationCode}</div>
            <div className="mt-0.5 flex items-center justify-between gap-2">
              <button type="button" onClick={copyCode} className="flex items-center gap-1.5 font-mono text-[13px] font-semibold" title="Copiar">
                {current.verificationCode} <Copy size={11} className="text-muted-foreground" />
              </button>
              <a href={DF.verifyUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[12px] font-medium text-[#2f6bff] hover:text-[#1a55e8]">
                <ShieldCheck size={12} /> {DF.verify}
              </a>
            </div>
          </div>
        )}

        {current.status === "completed" && (
          <div className="space-y-1.5">
            {current.signedFileId ? (
              <>
                <a href={`/api/files/${current.signedFileId}`} className="flex items-center gap-2 rounded-md border border-border/60 px-2.5 py-1.5 hover:bg-muted/50">
                  <Download size={13} className="text-[#2f6bff]" /> {DF.downloadSigned}
                </a>
                {current.evidenceFileId && (
                  <a href={`/api/files/${current.evidenceFileId}`} className="flex items-center gap-2 rounded-md border border-border/60 px-2.5 py-1.5 hover:bg-muted/50">
                    <Download size={13} className="text-[#2f6bff]" /> {DF.downloadEvidence}
                  </a>
                )}
              </>
            ) : (
              <div className="flex items-center justify-between gap-2 rounded-md bg-amber-50 px-2.5 py-2 text-[12px] text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
                <span>{current.filesError || !live ? DF.filesError : DF.filesPending}</span>
                {live && (
                  <button type="button" className="shrink-0 font-medium underline" disabled={!!busy} onClick={() => run("sync", () => syncSignatureRequest(tenantSlug, current.id))}>
                    {DF.filesRetry}
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {live && (
          <div className="flex flex-wrap gap-1.5 border-t border-border/40 pt-3">
            {active && canSend && (
              <>
                <Button variant="outline" size="xs" className="gap-1" disabled={!!busy} onClick={() => run("remind", () => remindSignature(tenantSlug, current.id), DF.reminded)}>
                  {busy === "remind" ? <Loader2 className="animate-spin" /> : <BellRing />} {DF.remind}
                </Button>
                <Button
                  variant="outline"
                  size="xs"
                  className="gap-1 text-red-600 hover:text-red-700"
                  disabled={!!busy}
                  onClick={() => confirm(DF.cancelConfirm) && run("cancel", () => cancelSignature(tenantSlug, current.id), DF.canceled)}
                >
                  {busy === "cancel" ? <Loader2 className="animate-spin" /> : <XCircle />} {DF.cancel}
                </Button>
              </>
          )}
          <Button variant="ghost" size="xs" className="gap-1" disabled={!!busy} onClick={openHistory}>
            <History /> {DF.history}
          </Button>
          <Button variant="ghost" size="xs" className="gap-1" disabled={!!busy} onClick={() => run("sync", () => syncSignatureRequest(tenantSlug, current.id), DF.synced)}>
            {busy === "sync" ? <Loader2 className="animate-spin" /> : <RefreshCw />} {DF.sync}
          </Button>
        </div>
        )}

        {previous.length > 0 && (
          <details className="border-t border-border/40 pt-2 text-[12px]">
            <summary className="cursor-pointer text-muted-foreground">
              {DF.previous} ({previous.length})
            </summary>
            <ul className="mt-1.5 space-y-1.5">
              {previous.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-2">
                  <span className="truncate text-muted-foreground">{dateTime(r.sentAt ?? r.createdAt)}</span>
                  <span className="flex items-center gap-1.5">
                    {r.signedFileId && (
                      <a href={`/api/files/${r.signedFileId}`} title={DF.downloadSigned} className="text-[#2f6bff]">
                        <Download size={12} />
                      </a>
                    )}
                    <SignatureBadge display={r.display} />
                  </span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>

      <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{DF.historyTitle}</DialogTitle>
          </DialogHeader>
          {history === null ? (
            <div className="flex items-center gap-2 py-6 text-[13px] text-muted-foreground">
              <Loader2 size={14} className="animate-spin" /> Cargando…
            </div>
          ) : history.length === 0 ? (
            <p className="py-4 text-[13px] text-muted-foreground">{DF.historyEmpty}</p>
          ) : (
            <ol className="max-h-[60vh] space-y-2.5 overflow-y-auto border-l border-border/60 pl-4 text-[13px]">
              {history.map((e) => (
                <li key={e.key} className="relative">
                  <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-[#2f6bff]" />
                  <div className="font-medium">{e.label}</div>
                  <div className="text-[11px] text-muted-foreground">
                    {dateTime(e.at)}
                    {e.who ? ` · ${e.who}` : ""}
                  </div>
                  {e.description && <div className="text-[12px] text-muted-foreground">{e.description}</div>}
                </li>
              ))}
            </ol>
          )}
          <a href={DF.verifyUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[12px] text-muted-foreground hover:text-foreground">
            <ExternalLink size={12} /> docufirma.es/es/verificar
          </a>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

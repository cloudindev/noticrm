"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Ban,
  Building2,
  Check,
  ChevronDown,
  ChevronLeft,
  Copy,
  FileDown,
  FileText,
  Mail,
  MoreHorizontal,
  PenLine,
  Plus,
  Receipt,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import type { Permissions } from "@/lib/tenant";
import { IRPF_RATES, PAYMENT_METHODS, VAT_RATES, computeTotals, dateInput, docLabel, fmtDate, lineAmounts, madridDay, money, round2 } from "../calc";
import type { ClientInput, CompanyOption, DocDTO, DocInput, EditorSettings, LeadOption } from "../types";
import {
  convertQuoteToInvoice,
  createDocument,
  createRectifying,
  deleteDocument,
  deletePayment,
  duplicateDocument,
  issueInvoice,
  registerPayment,
  sendDocumentEmail,
  setQuoteStatus,
  updateDocument,
} from "../actions";
import { Card, Field, StatusBadge, inputCls, numStr, parseNum, primaryBtn, selectCls, textareaCls } from "./ui";
import { CoverPreview } from "./cover-preview";
import { DF } from "@/features/docufirma/messages";
import { isActiveSignature, type QuoteSignatureState } from "@/features/docufirma/types";
import { SendToSignDialog } from "@/features/docufirma/components/send-to-sign-dialog";
import { SignaturePanel } from "@/features/docufirma/components/signature-panel";
import { SignatureBadge } from "@/features/docufirma/components/signature-badge";

type LineDraft = { key: string; description: string; quantity: string; unitPrice: string; discountPct: string; vatRate: number };


interface Props {
  tenantSlug: string;
  kind: "INVOICE" | "QUOTE";
  doc: DocDTO | null;
  initial: DocInput;
  companies: CompanyOption[];
  leads: LeadOption[];
  settings: EditorSettings;
  permissions: Permissions;
  /** DocuFirma e-signature state (null when the module is not active for the workspace). */
  esign?: QuoteSignatureState | null;
}

let keySeq = 0;
const newKey = () => `l${++keySeq}`;
const toDraft = (l: DocInput["lines"][number]): LineDraft => ({
  key: newKey(),
  description: l.description,
  quantity: numStr(l.quantity),
  unitPrice: numStr(l.unitPrice),
  discountPct: l.discountPct ? numStr(l.discountPct) : "",
  vatRate: l.vatRate,
});

const EMPTY_CLIENT: ClientInput = { name: "", taxId: "", address: "", zip: "", city: "", province: "", country: "España", email: "" };

export function DocumentEditor(p: Props) {
  const router = useRouter();
  const { doc, kind } = p;
  const isQuote = kind === "QUOTE";
  const isRect = doc?.type === "RECTIFYING";
  const base = `/${p.tenantSlug}/billing`;

  const [form, setForm] = useState<Omit<DocInput, "lines">>(() => {
    const { lines: _lines, ...rest } = p.initial;
    void _lines;
    return rest;
  });
  const [lines, setLines] = useState<LineDraft[]>(() =>
    p.initial.lines.length ? p.initial.lines.map(toDraft) : [toDraft({ description: "", quantity: 1, unitPrice: 0, discountPct: 0, vatRate: p.settings.defaultVatRate })]
  );
  const [dirty, setDirty] = useState(!doc);
  const [busy, setBusy] = useState<string | null>(null);
  const [rectOpen, setRectOpen] = useState(false);
  const [emailOpen, setEmailOpen] = useState(false);
  const [signOpen, setSignOpen] = useState(false);

  const esign = p.esign ?? null;
  // A quote out for signature is frozen: the signed PDF must match the stored quote.
  const signatureActive = !!esign?.enabled && !!esign.current && isActiveSignature(esign.current.status);
  const statusEditable = !doc || (isQuote ? ["DRAFT", "SENT", "REJECTED"].includes(doc.status) && !signatureActive : doc.status === "DRAFT");
  const editable = statusEditable && (doc ? p.permissions.canEdit : p.permissions.canCreate);

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    if (!dirty || !editable) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty, editable]);

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setDirty(true);
  };
  const setClient = (k: keyof ClientInput, v: string) => set("client", { ...form.client, [k]: v });
  const setCover = (k: keyof DocInput["cover"], v: string | boolean) => set("cover", { ...form.cover, [k]: v });
  const setLine = (key: string, patch: Partial<LineDraft>) => {
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
    setDirty(true);
  };
  const addLine = () => {
    setLines((ls) => [...ls, toDraft({ description: "", quantity: isRect ? -1 : 1, unitPrice: 0, discountPct: 0, vatRate: ls.at(-1)?.vatRate ?? p.settings.defaultVatRate })]);
    setDirty(true);
  };
  const removeLine = (key: string) => {
    setLines((ls) => (ls.length > 1 ? ls.filter((l) => l.key !== key) : ls));
    setDirty(true);
  };

  const parsedLines = useMemo(
    () =>
      lines.map((l) => ({
        description: l.description,
        quantity: parseNum(l.quantity),
        unitPrice: parseNum(l.unitPrice),
        discountPct: parseNum(l.discountPct || "0"),
        vatRate: l.vatRate,
      })),
    [lines]
  );
  const invalidNumbers = parsedLines.some((l) => [l.quantity, l.unitPrice, l.discountPct].some((n) => !Number.isFinite(n)));
  const totals = useMemo(
    () => computeTotals(parsedLines.map((l) => ({ ...l, quantity: l.quantity || 0, unitPrice: l.unitPrice || 0, discountPct: l.discountPct || 0 })), form.irpfRate),
    [parsedLines, form.irpfRate]
  );

  const payload = (): DocInput => ({ ...form, lines: parsedLines });

  /** Persists the editor. Returns the document id (new or existing) or null on error. */
  const save = async (opts: { silent?: boolean } = {}): Promise<string | null> => {
    if (invalidNumbers) {
      toast.error("Revisa las cantidades y precios: hay números no válidos");
      return null;
    }
    if (doc && !dirty) return doc.id;
    setBusy("save");
    const res = doc ? await updateDocument(p.tenantSlug, doc.id, payload()) : await createDocument(p.tenantSlug, kind, payload());
    setBusy(null);
    if ("error" in res) {
      toast.error(res.error);
      return null;
    }
    setDirty(false);
    if (!opts.silent) toast.success(doc ? "Cambios guardados" : isQuote ? "Presupuesto creado" : "Borrador creado");
    if (!doc) router.replace(`${base}/${res.id}`);
    else router.refresh();
    return res.id;
  };

  const run = async (label: string, fn: () => Promise<{ error: string } | { success: true }>, okMsg?: string) => {
    setBusy(label);
    const res = await fn();
    setBusy(null);
    if ("error" in res) {
      toast.error(res.error);
      return false;
    }
    if (okMsg) toast.success(okMsg);
    router.refresh();
    return true;
  };

  const issue = async () => {
    if (!p.settings.issuerReady) {
      toast.error("Completa la razón social, el NIF y el domicilio del emisor en Ajustes de facturación antes de emitir");
      return;
    }
    if (!confirm("Al emitir se asigna el número definitivo y la factura ya no podrá modificarse ni eliminarse. ¿Continuar?")) return;
    const id = await save({ silent: true });
    if (!id) return;
    setBusy("issue");
    const res = await issueInvoice(p.tenantSlug, id);
    setBusy(null);
    if ("error" in res) return toast.error(res.error);
    toast.success(`Factura ${res.fullNumber} emitida`);
    if (!doc) router.replace(`${base}/${id}`);
    router.refresh();
  };

  const openPdf = async () => {
    let id = doc?.id ?? null;
    if (editable && (dirty || !doc)) id = await save({ silent: true });
    if (!id) return;
    // Popup blockers may refuse windows opened after an await: fall back to same-tab navigation.
    const w = window.open(`${base}/${id}/print`, "_blank");
    if (!w) router.push(`${base}/${id}/print`);
  };

  const openSign = () => {
    if (editable && dirty) return toast.error(DF.pendingChangesFirst);
    setSignOpen(true);
  };

  const remove = async () => {
    if (!doc || !confirm(`¿Eliminar este ${isQuote ? "presupuesto" : "borrador"}? Esta acción no se puede deshacer.`)) return;
    const res = await deleteDocument(p.tenantSlug, doc.id);
    if ("error" in res) return toast.error(res.error);
    toast.success("Documento eliminado");
    router.push(`${base}${isQuote ? "?tab=quotes" : ""}`);
  };

  const duplicate = async () => {
    if (!doc) return;
    setBusy("dup");
    const res = await duplicateDocument(p.tenantSlug, doc.id);
    setBusy(null);
    if ("error" in res) return toast.error(res.error);
    toast.success("Documento duplicado");
    router.push(`${base}/${res.id}`);
  };

  const convert = async () => {
    if (!doc) return;
    const id = editable && dirty ? await save({ silent: true }) : doc.id;
    if (!id) return;
    setBusy("convert");
    const res = await convertQuoteToInvoice(p.tenantSlug, id);
    setBusy(null);
    if ("error" in res) return toast.error(res.error);
    toast.success("Factura creada a partir del presupuesto");
    router.push(`${base}/${res.id}`);
  };

  const quoteStatus = (s: "DRAFT" | "SENT" | "ACCEPTED" | "REJECTED", msg: string) =>
    doc && run("status", () => setQuoteStatus(p.tenantSlug, doc.id, s), msg);

  const pickCompany = (c: CompanyOption | null) => {
    setForm((f) => ({
      ...f,
      companyId: c?.id ?? null,
      client: c ? { ...EMPTY_CLIENT, ...c.client } : f.client,
      leadId: c && f.leadId && p.leads.find((l) => l.id === f.leadId)?.companyId !== c.id ? null : f.leadId,
    }));
    setDirty(true);
  };

  const title = doc ? `${docLabel(doc)} ${doc.fullNumber ?? ""}`.trim() : isQuote ? "Nuevo presupuesto" : "Nueva factura";
  const pending = doc ? round2(doc.total - doc.paidAmount) : 0;
  const isIssued = !isQuote && doc && ["ISSUED", "PAID", "CANCELLED"].includes(doc.status);
  const company = p.companies.find((c) => c.id === form.companyId) ?? null;
  const lead = p.leads.find((l) => l.id === form.leadId) ?? null;

  return (
    <div className="flex h-full flex-col bg-background">
      {/* Top bar */}
      {/* Wraps on narrow screens so every action stays reachable (no hidden overflow). */}
      <div className="flex min-h-12 shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-border/40 px-4 py-2 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <Link href={`${base}${isQuote ? "?tab=quotes" : ""}`} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ChevronLeft size={16} /> Facturación
          </Link>
          <span className="text-muted-foreground/40">/</span>
          <span className="truncate text-sm font-medium">{title}</span>
          {doc && <StatusBadge doc={doc} />}
          {esign?.current && <SignatureBadge display={esign.current.display} />}
          {editable && dirty && doc && <span className="text-[11px] text-amber-600">Cambios sin guardar</span>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {doc && (
            <Button variant="outline" size="sm" className="gap-1.5" onClick={openPdf} disabled={!!busy}>
              <FileDown size={14} /> PDF
            </Button>
          )}
          {isQuote && doc && esign?.enabled && esign.canSend && !signatureActive && esign.current?.status !== "completed" && doc.status !== "INVOICED" && (
            <Button variant="outline" size="sm" className="gap-1.5" onClick={openSign} disabled={!!busy}>
              <PenLine size={14} /> {DF.sendToSign}
            </Button>
          )}
          {doc && (isQuote || isIssued) && doc.status !== "CANCELLED" && p.permissions.canEdit && (
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setEmailOpen(true)} disabled={!!busy}>
              <Mail size={14} /> Enviar
            </Button>
          )}
          {isQuote && doc && doc.status !== "INVOICED" && doc.status !== "REJECTED" && p.permissions.canCreate && (
            <Button variant="outline" size="sm" className="gap-1.5" onClick={convert} disabled={!!busy}>
              <Receipt size={14} /> Convertir en factura
            </Button>
          )}
          {doc && !isQuote && ["ISSUED", "PAID"].includes(doc.status) && doc.type === "ORDINARY" && p.permissions.canCreate && (
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setRectOpen(true)} disabled={!!busy}>
              <Ban size={14} /> Rectificar / anular
            </Button>
          )}
          {editable && (
            <Button
              size="sm"
              variant={!isQuote ? "outline" : "default"}
              className={cn("gap-1.5", isQuote && primaryBtn)}
              onClick={() => save()}
              disabled={!!busy || (!!doc && !dirty)}
            >
              <Check size={14} /> {doc ? "Guardar" : isQuote ? "Crear presupuesto" : "Guardar borrador"}
            </Button>
          )}
          {editable && !isQuote && (
            <Button size="sm" className={cn("gap-1.5", primaryBtn)} onClick={issue} disabled={!!busy}>
              <Send size={14} /> Emitir factura
            </Button>
          )}
          {doc && (
            <DropdownMenu>
              <DropdownMenuTrigger className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border/60 text-muted-foreground hover:bg-muted/50">
                <MoreHorizontal size={14} />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                {isQuote && doc.status !== "INVOICED" && p.permissions.canEdit && (
                  <>
                    {doc.status !== "SENT" && (
                      <DropdownMenuItem className="text-[13px]" onClick={() => quoteStatus("SENT", "Marcado como enviado")}>
                        <Send size={14} /> Marcar como enviado
                      </DropdownMenuItem>
                    )}
                    {doc.status !== "ACCEPTED" && (
                      <DropdownMenuItem className="text-[13px]" onClick={() => quoteStatus("ACCEPTED", "Presupuesto aceptado")}>
                        <Check size={14} /> Marcar como aceptado
                      </DropdownMenuItem>
                    )}
                    {doc.status !== "REJECTED" && (
                      <DropdownMenuItem className="text-[13px]" onClick={() => quoteStatus("REJECTED", "Presupuesto rechazado")}>
                        <XCircle size={14} /> Marcar como rechazado
                      </DropdownMenuItem>
                    )}
                    {doc.status !== "DRAFT" && (
                      <DropdownMenuItem className="text-[13px]" onClick={() => quoteStatus("DRAFT", "Vuelto a borrador")}>
                        <FileText size={14} /> Volver a borrador
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuSeparator />
                  </>
                )}
                {/* eslint-disable-next-line @next/next/no-location-assign-relative-destination -- route handler (PDF download), not a page */}
                <DropdownMenuItem className="text-[13px]" onClick={() => (window.location.href = `${base}/${doc.id}/pdf`)}>
                  <FileDown size={14} /> {DF.downloadPdf}
                </DropdownMenuItem>
                {p.permissions.canCreate && !isRect && (
                  <DropdownMenuItem className="text-[13px]" onClick={duplicate}>
                    <Copy size={14} /> Duplicar
                  </DropdownMenuItem>
                )}
                {p.permissions.canDelete && (isQuote ? doc.status !== "INVOICED" : doc.status === "DRAFT") && (
                  <DropdownMenuItem variant="destructive" className="text-[13px]" onClick={remove}>
                    <Trash2 size={14} /> Eliminar
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto grid max-w-[1240px] gap-6 px-6 py-6 xl:grid-cols-[minmax(0,1fr)_320px]">
          {/* Main column */}
          <div className="min-w-0 space-y-6">
            {!editable && doc && statusEditable === false && !isQuote && doc.status !== "DRAFT" && (
              <div className="flex items-start gap-2 rounded-lg border border-border/60 bg-muted/20 px-3 py-2.5 text-[12px] text-muted-foreground">
                <ShieldCheck size={14} className="mt-0.5 shrink-0 text-emerald-600" />
                Factura emitida: es inalterable. Para corregirla o anularla emite una factura rectificativa.
              </div>
            )}
            {signatureActive && (
              <div className="flex items-start gap-2 rounded-lg border border-[#2f6bff]/20 bg-[#2f6bff]/5 px-3 py-2.5 text-[12px] text-muted-foreground">
                <PenLine size={14} className="mt-0.5 shrink-0 text-[#2f6bff]" />
                {DF.lockedWhileSigning}
              </div>
            )}
            {isRect && doc?.rectifies && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-[12px] text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
                Factura rectificativa de{" "}
                <Link href={`${base}/${doc.rectifies.id}`} className="font-semibold underline">
                  {doc.rectifies.fullNumber}
                </Link>
                {doc.rectifies.issueDate && <> (emitida el {fmtDate(doc.rectifies.issueDate)})</>}. Las cantidades negativas restan del importe original.
              </div>
            )}

            {/* Client */}
            <Card
              title="Cliente"
              action={
                editable && !isRect ? (
                  <CompanyPicker companies={p.companies} value={company} onChange={pickCompany} tenantSlug={p.tenantSlug} />
                ) : company ? (
                  <Link href={`/${p.tenantSlug}/companies/${company.id}`} className="flex items-center gap-1 text-[12px] text-muted-foreground hover:text-foreground">
                    <Building2 size={12} /> {company.name}
                  </Link>
                ) : null
              }
            >
              <div className="grid gap-3 sm:grid-cols-6">
                <Field label="Nombre o razón social" className="sm:col-span-4">
                  <input className={inputCls} value={form.client.name} disabled={!editable} onChange={(e) => setClient("name", e.target.value)} placeholder="Cliente S.L." />
                </Field>
                <Field label="NIF / CIF" className="sm:col-span-2">
                  <input className={inputCls} value={form.client.taxId} disabled={!editable} onChange={(e) => setClient("taxId", e.target.value)} placeholder="B12345678" />
                </Field>
                <Field label="Domicilio" className="sm:col-span-6">
                  <input className={inputCls} value={form.client.address} disabled={!editable} onChange={(e) => setClient("address", e.target.value)} placeholder="Calle, número, piso" />
                </Field>
                <Field label="C.P." className="sm:col-span-1">
                  <input className={inputCls} value={form.client.zip} disabled={!editable} onChange={(e) => setClient("zip", e.target.value)} />
                </Field>
                <Field label="Ciudad" className="sm:col-span-2">
                  <input className={inputCls} value={form.client.city} disabled={!editable} onChange={(e) => setClient("city", e.target.value)} />
                </Field>
                <Field label="Provincia" className="sm:col-span-2">
                  <input className={inputCls} value={form.client.province} disabled={!editable} onChange={(e) => setClient("province", e.target.value)} />
                </Field>
                <Field label="País" className="sm:col-span-1">
                  <input className={inputCls} value={form.client.country} disabled={!editable} onChange={(e) => setClient("country", e.target.value)} />
                </Field>
                <Field label="Email de facturación" className="sm:col-span-3">
                  <input className={inputCls} type="email" value={form.client.email} disabled={!editable} onChange={(e) => setClient("email", e.target.value)} />
                </Field>
                {isQuote && (
                  <Field label="Oportunidad" className="sm:col-span-3">
                    <select className={selectCls} value={form.leadId ?? ""} disabled={!editable} onChange={(e) => set("leadId", e.target.value || null)}>
                      <option value="">Sin oportunidad</option>
                      {p.leads
                        .filter((l) => !form.companyId || !l.companyId || l.companyId === form.companyId || l.id === form.leadId)
                        .map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.name}
                          </option>
                        ))}
                    </select>
                  </Field>
                )}
                {!isQuote && lead && (
                  <div className="sm:col-span-3 flex items-end text-[12px] text-muted-foreground">
                    Oportunidad:&nbsp;
                    <Link href={`/${p.tenantSlug}/leads/${lead.id}`} className="font-medium text-foreground hover:underline">
                      {lead.name}
                    </Link>
                  </div>
                )}
              </div>
            </Card>

            {/* Lines */}
            <Card
              title="Conceptos"
              action={
                <input
                  className="h-7 w-72 max-w-full rounded-md border border-transparent bg-transparent px-2 text-right text-[12px] text-muted-foreground outline-none hover:border-border/60 focus:border-border/60 disabled:hover:border-transparent"
                  placeholder={isQuote ? "Título del presupuesto (opcional)" : "Concepto general (opcional)"}
                  value={form.title}
                  disabled={!editable}
                  onChange={(e) => set("title", e.target.value)}
                />
              }
              className="overflow-hidden"
            >
              <div className="-mx-4 -mt-4 overflow-x-auto">
                <table className="w-full min-w-[720px] border-separate border-spacing-0 text-[13px]">
                  <thead>
                    <tr className="text-[11px] uppercase tracking-wide text-muted-foreground">
                      <th className="border-b border-border/40 px-4 py-2 text-left font-medium">Descripción</th>
                      <th className="w-20 border-b border-border/40 px-2 py-2 text-right font-medium">Cant.</th>
                      <th className="w-28 border-b border-border/40 px-2 py-2 text-right font-medium">Precio</th>
                      <th className="w-20 border-b border-border/40 px-2 py-2 text-right font-medium">Dto. %</th>
                      <th className="w-24 border-b border-border/40 px-2 py-2 text-right font-medium">IVA</th>
                      <th className="w-28 border-b border-border/40 px-4 py-2 text-right font-medium">Importe</th>
                      {editable && <th className="w-8 border-b border-border/40" />}
                    </tr>
                  </thead>
                  <tbody>
                    {lines.map((l, i) => {
                      const pl = parsedLines[i];
                      const amount = lineAmounts({ quantity: pl.quantity || 0, unitPrice: pl.unitPrice || 0, discountPct: pl.discountPct || 0, vatRate: l.vatRate }).net / 100;
                      const bad = (n: number) => !Number.isFinite(n) && "border-red-400 focus:border-red-400 focus:ring-red-200";
                      return (
                        <tr key={l.key} className="group align-top">
                          <td className="border-b border-border/30 px-4 py-1.5">
                            <textarea
                              // Grows with its content (field-sizing), with a rows estimate as fallback for older browsers.
                              rows={Math.max(1, l.description.split("\n").length, Math.ceil(l.description.length / 48))}
                              className={cn(textareaCls, "min-h-8 resize-y py-1.5 [field-sizing:content] disabled:resize-none")}
                              value={l.description}
                              disabled={!editable}
                              placeholder="Descripción del producto o servicio"
                              onChange={(e) => setLine(l.key, { description: e.target.value })}
                            />
                          </td>
                          <td className="border-b border-border/30 px-2 py-1.5">
                            <input inputMode="decimal" className={cn(inputCls, "text-right", bad(pl.quantity))} value={l.quantity} disabled={!editable} onChange={(e) => setLine(l.key, { quantity: e.target.value })} />
                          </td>
                          <td className="border-b border-border/30 px-2 py-1.5">
                            <input inputMode="decimal" className={cn(inputCls, "text-right", bad(pl.unitPrice))} value={l.unitPrice} disabled={!editable} onChange={(e) => setLine(l.key, { unitPrice: e.target.value })} />
                          </td>
                          <td className="border-b border-border/30 px-2 py-1.5">
                            <input inputMode="decimal" className={cn(inputCls, "text-right", bad(pl.discountPct))} value={l.discountPct} placeholder="0" disabled={!editable} onChange={(e) => setLine(l.key, { discountPct: e.target.value })} />
                          </td>
                          <td className="border-b border-border/30 px-2 py-1.5">
                            <select className={cn(selectCls, "text-right")} value={l.vatRate} disabled={!editable} onChange={(e) => setLine(l.key, { vatRate: Number(e.target.value) })}>
                              {VAT_RATES.map((r) => (
                                <option key={r} value={r}>
                                  {r} %
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="border-b border-border/30 px-4 py-1.5 text-right tabular-nums leading-8">{money(amount)}</td>
                          {editable && (
                            <td className="border-b border-border/30 py-1.5 pr-2">
                              <button
                                type="button"
                                onClick={() => removeLine(l.key)}
                                className="flex h-8 w-6 items-center justify-center text-muted-foreground/50 opacity-0 hover:text-red-600 group-hover:opacity-100"
                                title="Quitar línea"
                              >
                                <X size={14} />
                              </button>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {editable && (
                <button type="button" onClick={addLine} className="mt-3 inline-flex items-center gap-1 text-[13px] font-medium text-[#2f6bff] hover:text-[#1a55e8]">
                  <Plus size={14} /> Añadir línea
                </button>
              )}

              {/* Totals */}
              <div className="mt-5 flex justify-end">
                <dl className="w-full max-w-xs space-y-1.5 text-[13px]">
                  {totals.discountTotal !== 0 && (
                    <>
                      <Row label="Suma" value={money(totals.subtotal)} />
                      <Row label="Descuentos" value={money(-totals.discountTotal)} />
                    </>
                  )}
                  <Row label="Base imponible" value={money(totals.taxBase)} />
                  {totals.vatBreakdown.map((b) => (
                    <Row key={b.rate} label={`IVA ${b.rate} % s/ ${money(b.base)}`} value={money(b.vat)} muted />
                  ))}
                  <div className="flex items-center justify-between gap-3">
                    <dt className="flex items-center gap-2 text-muted-foreground">
                      Retención IRPF
                      <select
                        className="h-6 rounded border border-border/60 bg-background px-1 text-[12px] disabled:opacity-70"
                        value={form.irpfRate}
                        disabled={!editable}
                        onChange={(e) => set("irpfRate", Number(e.target.value))}
                      >
                        {IRPF_RATES.map((r) => (
                          <option key={r} value={r}>
                            {r} %
                          </option>
                        ))}
                      </select>
                    </dt>
                    <dd className="tabular-nums">{totals.irpfTotal ? money(-totals.irpfTotal) : "—"}</dd>
                  </div>
                  <div className="flex items-center justify-between border-t border-border/60 pt-2 text-[15px] font-semibold">
                    <dt>Total</dt>
                    <dd className="tabular-nums">{money(totals.total)}</dd>
                  </div>
                </dl>
              </div>
            </Card>

            {/* Conditions */}
            <Card title={isQuote ? "Condiciones" : "Pago y notas"}>
              <div className="grid gap-3 sm:grid-cols-2">
                {isQuote ? (
                  <Field label="Válido hasta">
                    <input type="date" className={inputCls} value={form.validUntil ?? ""} disabled={!editable} onChange={(e) => set("validUntil", e.target.value || null)} />
                  </Field>
                ) : (
                  <Field label="Vencimiento" hint={isIssued ? undefined : `Si lo dejas vacío: ${p.settings.paymentTermsDays} días desde la emisión`}>
                    <input
                      type="date"
                      className={inputCls}
                      value={isIssued ? dateInput(doc?.dueDate) : (form.dueDate ?? "")}
                      disabled={!editable}
                      onChange={(e) => set("dueDate", e.target.value || null)}
                    />
                  </Field>
                )}
                <Field label="Forma de pago">
                  <input className={inputCls} list="billing-payment-methods" value={form.paymentMethod} disabled={!editable} onChange={(e) => set("paymentMethod", e.target.value)} />
                  <datalist id="billing-payment-methods">
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m} />
                    ))}
                  </datalist>
                </Field>
                {isRect && (
                  <Field label="Motivo de la rectificación" className="sm:col-span-2">
                    <textarea rows={2} className={textareaCls} value={form.rectificationReason} disabled={!editable} onChange={(e) => set("rectificationReason", e.target.value)} />
                  </Field>
                )}
                {isQuote && (
                  <Field label="Condiciones del presupuesto" className="sm:col-span-2">
                    <textarea rows={4} className={textareaCls} value={form.terms} disabled={!editable} onChange={(e) => set("terms", e.target.value)} placeholder="Plazos de entrega, forma de pago, garantías…" />
                  </Field>
                )}
                <Field label={isQuote ? "Notas para el cliente" : "Notas en la factura"} className="sm:col-span-2">
                  <textarea rows={2} className={textareaCls} value={form.notes} disabled={!editable} onChange={(e) => set("notes", e.target.value)} />
                </Field>
                <Field label="Notas internas" hint="No se muestran en el documento" className="sm:col-span-2">
                  <textarea rows={2} className={textareaCls} value={form.internalNotes} disabled={!editable} onChange={(e) => set("internalNotes", e.target.value)} />
                </Field>
              </div>
            </Card>

            {/* Quote cover */}
            {isQuote && (
              <Card
                title="Portada"
                action={
                  <label className="flex items-center gap-2 text-[12px] text-muted-foreground">
                    Mostrar portada
                    <Switch checked={form.cover.showCover} disabled={!editable} onCheckedChange={(v) => setCover("showCover", v)} />
                  </label>
                }
              >
                {form.cover.showCover ? (
                  <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_200px]">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field label="Título" className="sm:col-span-2">
                        <input className={inputCls} value={form.cover.title} disabled={!editable} onChange={(e) => setCover("title", e.target.value)} />
                      </Field>
                      <Field label="Subtítulo" className="sm:col-span-2">
                        <input className={inputCls} value={form.cover.subtitle} disabled={!editable} onChange={(e) => setCover("subtitle", e.target.value)} />
                      </Field>
                      <Field label="Imagen (URL)">
                        <input className={inputCls} value={form.cover.imageUrl} disabled={!editable} onChange={(e) => setCover("imageUrl", e.target.value)} placeholder="https://…" />
                      </Field>
                      <Field label="Color">
                        <div className="flex gap-2">
                          <input type="color" className="h-8 w-10 shrink-0 cursor-pointer rounded-md border border-border/60 bg-background p-0.5" value={form.cover.color} disabled={!editable} onChange={(e) => setCover("color", e.target.value)} />
                          <input className={inputCls} value={form.cover.color} disabled={!editable} onChange={(e) => setCover("color", e.target.value)} />
                        </div>
                      </Field>
                      <Field label="Texto de introducción" className="sm:col-span-2">
                        <textarea rows={4} className={textareaCls} value={form.cover.intro} disabled={!editable} onChange={(e) => setCover("intro", e.target.value)} />
                      </Field>
                    </div>
                    <CoverPreview
                      cover={form.cover}
                      issuerName={p.settings.issuerName}
                      logoUrl={p.settings.logoUrl}
                      clientName={form.client.name}
                      number={doc?.fullNumber ?? null}
                    />
                  </div>
                ) : (
                  <p className="text-[13px] text-muted-foreground">El PDF empezará directamente por el detalle del presupuesto.</p>
                )}
              </Card>
            )}
          </div>

          {/* Side column */}
          <aside className="space-y-4">
            <Card title="Resumen">
              <dl className="space-y-2 text-[13px]">
                <Row label="Número" value={doc?.fullNumber ?? (isQuote ? "—" : "Se asigna al emitir")} />
                {doc?.issueDate && <Row label={isQuote ? "Fecha" : "Fecha de expedición"} value={fmtDate(doc.issueDate)} />}
                {!isQuote && doc?.dueDate && <Row label="Vencimiento" value={fmtDate(doc.dueDate)} />}
                {isQuote && doc?.validUntil && <Row label="Válido hasta" value={fmtDate(doc.validUntil)} />}
                {doc?.sentAt && <Row label="Enviado" value={fmtDate(doc.sentAt)} />}
                <div className="flex items-center justify-between border-t border-border/40 pt-2 font-semibold">
                  <dt>Total</dt>
                  <dd className="tabular-nums">{money(doc && !editable ? doc.total : totals.total)}</dd>
                </div>
                {isIssued && doc && (
                  <>
                    <Row label="Cobrado" value={money(doc.paidAmount)} />
                    <Row label="Pendiente" value={money(Math.max(pending, 0))} strong={pending > 0} />
                  </>
                )}
              </dl>
              {!p.settings.issuerReady && !isIssued && (
                <p className="mt-3 rounded-md bg-amber-50 px-2.5 py-2 text-[12px] text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
                  Faltan los datos fiscales del emisor.{" "}
                  {p.settings.canManageSettings ? (
                    <Link href={`${base}/settings`} className="font-medium underline">
                      Completar ajustes
                    </Link>
                  ) : (
                    "Pide a un administrador que complete los ajustes de facturación."
                  )}
                </p>
              )}
            </Card>

            {doc && esign?.current && <SignaturePanel tenantSlug={p.tenantSlug} current={esign.current} previous={esign.previous} canSend={esign.canSend} live={esign.enabled} />}

            {isIssued && doc && doc.status !== "CANCELLED" && (
              <PaymentsCard tenantSlug={p.tenantSlug} doc={doc} pending={pending} canEdit={p.permissions.canEdit} />
            )}

            {(doc?.rectifiedBy.length || doc?.sourceQuote || doc?.invoicesFromQuote.length) ? (
              <Card title="Documentos relacionados">
                <ul className="space-y-1.5 text-[13px]">
                  {doc.sourceQuote && (
                    <li>
                      Presupuesto{" "}
                      <Link className="font-medium text-[#2f6bff] hover:underline" href={`${base}/${doc.sourceQuote.id}`}>
                        {doc.sourceQuote.fullNumber}
                      </Link>
                    </li>
                  )}
                  {doc.invoicesFromQuote.map((i) => (
                    <li key={i.id} className="flex items-center justify-between gap-2">
                      <Link className="font-medium text-[#2f6bff] hover:underline" href={`${base}/${i.id}`}>
                        Factura {i.fullNumber ?? "(borrador)"}
                      </Link>
                      <StatusBadge doc={{ kind: "INVOICE", status: i.status }} />
                    </li>
                  ))}
                  {doc.rectifiedBy.map((r) => (
                    <li key={r.id} className="flex items-center justify-between gap-2">
                      <Link className="font-medium text-[#2f6bff] hover:underline" href={`${base}/${r.id}`}>
                        Rectificativa {r.fullNumber ?? "(borrador)"}
                      </Link>
                      <span className="tabular-nums text-muted-foreground">{money(r.total)}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            ) : null}

            {doc?.hash && (
              <Card title={<span className="flex items-center gap-1.5"><ShieldCheck size={14} className="text-emerald-600" /> Registro encadenado</span>}>
                <dl className="space-y-2 text-[12px]">
                  <div>
                    <dt className="text-muted-foreground">Huella (SHA-256)</dt>
                    <dd className="break-all font-mono text-[11px]">{doc.hash}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Huella anterior</dt>
                    <dd className="break-all font-mono text-[11px]">{doc.previousHash ?? "Primer registro de la cadena"}</dd>
                  </div>
                </dl>
              </Card>
            )}
          </aside>
        </div>
      </div>

      {doc && (
        <RectifyDialog
          open={rectOpen}
          onOpenChange={setRectOpen}
          onConfirm={async (reason) => {
            const res = await createRectifying(p.tenantSlug, doc.id, reason);
            if ("error" in res) return toast.error(res.error);
            setRectOpen(false);
            toast.success("Rectificativa creada como borrador. Revísala y emítela.");
            router.push(`${base}/${res.id}`);
          }}
        />
      )}
      {doc && esign?.enabled && esign.canSend && (
        <SendToSignDialog tenantSlug={p.tenantSlug} quoteId={doc.id} state={esign} open={signOpen} onOpenChange={setSignOpen} />
      )}
      {doc && (
        <EmailDialog
          open={emailOpen}
          onOpenChange={setEmailOpen}
          defaultTo={form.client.email}
          subject={`${docLabel(doc)} ${doc.fullNumber ?? ""}`.trim() + (p.settings.issuerName ? ` · ${p.settings.issuerName}` : "")}
          body={
            `Hola${form.client.name ? ` ${form.client.name}` : ""},\n\n` +
            (isQuote
              ? `Te enviamos el presupuesto ${doc.fullNumber ?? ""} por importe de ${money(doc.total)}.`
              : `Te enviamos la factura ${doc.fullNumber ?? ""} por importe de ${money(doc.total)}${doc.dueDate ? `, con vencimiento el ${fmtDate(doc.dueDate)}` : ""}.`) +
            `\n\nPuedes consultarlo aquí: ${typeof window !== "undefined" ? window.location.origin : ""}${base}/${doc.id}/print\n\nUn saludo,\n${p.settings.issuerName ?? ""}`
          }
          onSend={async (v) => {
            const res = await sendDocumentEmail(p.tenantSlug, doc.id, v);
            if ("error" in res) {
              toast.error(res.error);
              return false;
            }
            toast.success(v.mode === "send" ? "Email enviado" : "Envío registrado");
            router.refresh();
            return true;
          }}
        />
      )}
    </div>
  );
}

function Row({ label, value, muted, strong }: { label: string; value: React.ReactNode; muted?: boolean; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={cn("text-right tabular-nums", muted && "text-muted-foreground", strong && "font-semibold text-foreground")}>{value}</dd>
    </div>
  );
}

function CompanyPicker({
  companies,
  value,
  onChange,
  tenantSlug,
}: {
  companies: CompanyOption[];
  value: CompanyOption | null;
  onChange: (c: CompanyOption | null) => void;
  tenantSlug: string;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [open]);
  const filtered = companies
    .filter((c) => {
      const t = q.trim().toLowerCase();
      return !t || c.name.toLowerCase().includes(t) || c.client.name.toLowerCase().includes(t) || c.client.taxId.toLowerCase().includes(t);
    })
    .slice(0, 50);
  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="inline-flex h-7 max-w-64 items-center gap-1.5 rounded-md border border-border/60 px-2 text-[12px] font-medium hover:bg-muted/50"
      >
        <Building2 size={12} className="shrink-0 text-muted-foreground" />
        <span className="truncate">{value ? value.name : "Elegir empresa del CRM"}</span>
        <ChevronDown size={12} className="shrink-0 text-muted-foreground" />
      </button>
      {open && (
        <div className="absolute right-0 top-8 z-30 w-80 rounded-lg border border-border/60 bg-popover p-1.5 shadow-lg">
          <div className="relative mb-1">
            <Search size={13} className="absolute left-2 top-2 text-muted-foreground" />
            <input autoFocus className={cn(inputCls, "h-7 pl-7")} placeholder="Buscar por nombre o NIF…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="max-h-64 overflow-y-auto">
            {value && (
              <button type="button" className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-[12px] text-muted-foreground hover:bg-muted" onClick={() => { onChange(null); setOpen(false); }}>
                <X size={12} /> Desvincular empresa (mantiene los datos)
              </button>
            )}
            {filtered.map((c) => (
              <button
                key={c.id}
                type="button"
                className={cn("flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left hover:bg-muted", value?.id === c.id && "bg-muted")}
                onClick={() => {
                  onChange(c);
                  setOpen(false);
                }}
              >
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-medium">{c.name}</span>
                  {c.client.name !== c.name && <span className="block truncate text-[11px] text-muted-foreground">{c.client.name}</span>}
                </span>
                <span className={cn("shrink-0 text-[11px]", c.client.taxId ? "text-muted-foreground" : "text-amber-600")}>{c.client.taxId || "Sin NIF"}</span>
              </button>
            ))}
            {filtered.length === 0 && (
              <div className="px-2 py-4 text-center text-[12px] text-muted-foreground">
                Sin resultados.{" "}
                <Link href={`/${tenantSlug}/companies`} className="text-[#2f6bff] hover:underline">
                  Crear empresa
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function PaymentsCard({ tenantSlug, doc, pending, canEdit }: { tenantSlug: string; doc: DocDTO; pending: number; canEdit: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(() => madridDay());
  const [method, setMethod] = useState(doc.input.paymentMethod || "Transferencia bancaria");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const n = parseNum(amount);
    if (!Number.isFinite(n) || n <= 0) return toast.error("Importe no válido");
    setBusy(true);
    const res = await registerPayment(tenantSlug, doc.id, { amount: n, date, method });
    setBusy(false);
    if ("error" in res) return toast.error(res.error);
    toast.success("Cobro registrado");
    setOpen(false);
    router.refresh();
  };

  const remove = async (id: string) => {
    if (!confirm("¿Eliminar este cobro?")) return;
    const res = await deletePayment(tenantSlug, id);
    if ("error" in res) return toast.error(res.error);
    router.refresh();
  };

  return (
    <Card
      title="Cobros"
      action={
        canEdit && doc.total > 0 && pending > 0 && !open ? (
          <button
            type="button"
            className="inline-flex items-center gap-1 text-[12px] font-medium text-[#2f6bff] hover:text-[#1a55e8]"
            onClick={() => {
              setAmount(String(pending).replace(".", ","));
              setOpen(true);
            }}
          >
            <Plus size={12} /> Registrar cobro
          </button>
        ) : null
      }
    >
      {open && (
        <div className="mb-3 space-y-2 rounded-lg border border-border/60 bg-muted/20 p-3">
          <div className="grid grid-cols-2 gap-2">
            <Field label="Importe">
              <input inputMode="decimal" className={cn(inputCls, "text-right")} value={amount} onChange={(e) => setAmount(e.target.value)} />
            </Field>
            <Field label="Fecha">
              <input type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} />
            </Field>
          </div>
          <Field label="Método">
            <select className={selectCls} value={method} onChange={(e) => setMethod(e.target.value)}>
              {[...new Set([method, ...PAYMENT_METHODS])].map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </Field>
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button size="sm" className={primaryBtn} onClick={submit} disabled={busy}>
              Guardar cobro
            </Button>
          </div>
        </div>
      )}
      {doc.payments.length === 0 ? (
        <p className="text-[12px] text-muted-foreground">Sin cobros registrados.</p>
      ) : (
        <ul className="divide-y divide-border/40 text-[13px]">
          {doc.payments.map((pay) => (
            <li key={pay.id} className="group flex items-center justify-between gap-2 py-1.5">
              <span className="min-w-0">
                <span className="block tabular-nums font-medium">{money(pay.amount)}</span>
                <span className="block truncate text-[11px] text-muted-foreground">
                  {fmtDate(pay.date)}
                  {pay.method ? ` · ${pay.method}` : ""}
                </span>
              </span>
              {canEdit && (
                <button type="button" onClick={() => remove(pay.id)} className="text-muted-foreground/50 opacity-0 hover:text-red-600 group-hover:opacity-100" title="Eliminar cobro">
                  <Trash2 size={13} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function RectifyDialog({ open, onOpenChange, onConfirm }: { open: boolean; onOpenChange: (o: boolean) => void; onConfirm: (reason: string) => Promise<unknown> }) {
  const [reason, setReason] = useState("Anulación de la factura");
  const [busy, setBusy] = useState(false);
  const presets = ["Anulación de la factura", "Error en los datos del destinatario", "Error en importes o tipos impositivos", "Devolución de mercancía / descuento posterior"];
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Factura rectificativa</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 text-[13px]">
          <p className="text-muted-foreground">
            Una factura emitida no puede modificarse ni borrarse. Se creará un borrador de factura rectificativa con las líneas en negativo
            (anulación total). Puedes ajustarlas antes de emitirla para una rectificación parcial.
          </p>
          <div className="flex flex-wrap gap-1.5">
            {presets.map((x) => (
              <button
                key={x}
                type="button"
                onClick={() => setReason(x)}
                className={cn("rounded-full border px-2.5 py-1 text-[12px]", reason === x ? "border-[#2f6bff] bg-[#2f6bff]/10 text-[#2f6bff]" : "border-border/60 hover:bg-muted")}
              >
                {x}
              </button>
            ))}
          </div>
          <Field label="Motivo">
            <textarea rows={3} className={textareaCls} value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
        </div>
        <DialogFooter>
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            size="sm"
            className={primaryBtn}
            disabled={busy || !reason.trim()}
            onClick={async () => {
              setBusy(true);
              await onConfirm(reason);
              setBusy(false);
            }}
          >
            Crear rectificativa
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function EmailDialog(props: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  defaultTo: string;
  subject: string;
  body: string;
  onSend: (v: { to: string; subject: string; body: string; mode: "send" | "log"; attachPdf: boolean }) => Promise<boolean>;
}) {
  const [to, setTo] = useState(props.defaultTo);
  // Off by default: the PDF is attached only when the user asks for it.
  const [attachPdf, setAttachPdf] = useState(false);
  const [subject, setSubject] = useState(props.subject);
  const [body, setBody] = useState(props.body);
  const [busy, setBusy] = useState(false);
  // Reset the fields each time the dialog opens (adjust state during render, not in an effect).
  const [wasOpen, setWasOpen] = useState(props.open);
  if (props.open !== wasOpen) {
    setWasOpen(props.open);
    if (props.open) {
      setTo(props.defaultTo);
      setSubject(props.subject);
      setBody(props.body);
      setAttachPdf(false);
    }
  }
  const go = async (mode: "send" | "log") => {
    setBusy(true);
    const ok = await props.onSend({ to, subject, body, mode, attachPdf });
    setBusy(false);
    if (ok) props.onOpenChange(false);
  };
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Enviar por email</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <Field label="Para">
            <input className={inputCls} type="email" value={to} onChange={(e) => setTo(e.target.value)} />
          </Field>
          <Field label="Asunto">
            <input className={inputCls} value={subject} onChange={(e) => setSubject(e.target.value)} />
          </Field>
          <Field label="Mensaje" hint="El enlace requiere iniciar sesión en el CRM: si el cliente no tiene acceso, adjunta el PDF.">
            <textarea rows={8} className={textareaCls} value={body} onChange={(e) => setBody(e.target.value)} />
          </Field>
          <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
            <Checkbox checked={attachPdf} onCheckedChange={(v) => setAttachPdf(v === true)} className="h-4 w-4" />
            Adjuntar el PDF
          </label>
        </div>
        <DialogFooter>
          <Button variant="outline" size="sm" disabled={busy} onClick={() => go("log")}>
            Solo registrar envío
          </Button>
          <Button size="sm" className={cn("gap-1.5", primaryBtn)} disabled={busy} onClick={() => go("send")}>
            <Send size={14} /> Enviar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

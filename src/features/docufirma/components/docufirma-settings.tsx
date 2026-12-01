"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import { AlertTriangle, Check, CreditCard, ExternalLink, Loader2, MessageSquare, PenLine, Plus, Receipt, RefreshCw, ShieldCheck, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { Field, inputCls, primaryBtn, selectCls } from "@/features/invoicing/components/ui";
import {
  activateDocuFirma,
  deactivateDocuFirma,
  openDocuFirmaBillingPortal,
  refreshDocuFirmaAccount,
  saveDocuFirmaAutoRecharge,
  saveDocuFirmaBehaviour,
} from "../actions";
import { DF } from "../messages";
import { formatPrice, type PackDTO } from "../types";
import { PackList, useCheckout } from "./payment-dialog";

type RechargeView = { enabled: boolean; threshold: number; pack: string };

export type AccountView = {
  email: string | null;
  planActive: boolean;
  planName: string | null;
  planStatus: string | null;
  planPeriodEnd: string | null;
  planCancelAtPeriodEnd: boolean;
  signaturesAvailable: number | null;
  signaturesReserved: number | null;
  smsAvailable: number | null;
  autoRecharge: { signatures: RechargeView; sms: RechargeView };
  syncedAt: string | null;
  autoAcceptOnSigned: boolean;
  autoRejectOnDeclined: boolean;
};

type Props = {
  tenantSlug: string;
  configured: boolean;
  billingInstalled: boolean;
  account: AccountView | null;
  packs: PackDTO[];
  packsError: string | null;
  syncError: string | null;
  checkout: "success" | "cancel" | null;
  defaults: { email: string; firstName: string; lastName: string; companyName: string; taxId: string };
};

const longDate = (d: string) => new Date(d).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" });
const dateTime = (d: string) => new Date(d).toLocaleString("es-ES", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

const Section = ({ title, children, action, className }: { title: string; children: React.ReactNode; action?: React.ReactNode; className?: string }) => (
  <section className={cn("rounded-xl border border-border/60", className)}>
    <div className="flex h-11 items-center justify-between gap-2 border-b border-border/40 px-4">
      <h2 className="text-[13px] font-semibold">{title}</h2>
      {action}
    </div>
    <div className="p-4">{children}</div>
  </section>
);

const Notice = ({ tone, children }: { tone: "info" | "success" | "warn" | "error"; children: React.ReactNode }) => (
  <p
    className={cn(
      "rounded-lg border px-3 py-2.5 text-[13px]",
      tone === "success" && "border-green-200 bg-green-50 text-green-800 dark:border-green-900/50 dark:bg-green-950/30 dark:text-green-300",
      tone === "info" && "border-border/60 bg-muted/30",
      tone === "warn" && "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300",
      tone === "error" && "border-red-200 bg-red-50 text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
    )}
  >
    {children}
  </p>
);

export function DocuFirmaSettings(p: Props) {
  if (!p.configured) {
    return (
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-xl border border-border/60 p-5">
          <AlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-500" />
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-[14px] font-semibold">{DF.moduleName}</h2>
              <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">{DF.notConfigured}</span>
            </div>
            <p className="mt-1 text-[13px] text-muted-foreground">{DF.notConfiguredHelp}</p>
          </div>
        </div>
        <Intro />
      </div>
    );
  }
  return (
    <div className="space-y-6">
      <CheckoutNotice checkout={p.checkout} />
      {p.syncError && <Notice tone="warn">{p.syncError}</Notice>}
      {!p.billingInstalled && (
        <Notice tone="info">
          Para enviar presupuestos a firmar instala también el módulo{" "}
          <Link href={`/${p.tenantSlug}/marketplace`} className="font-medium underline">
            Facturación
          </Link>
          .
        </Notice>
      )}
      {p.account ? <AccountPanel {...p} account={p.account} /> : <ActivatePanel {...p} />}
    </div>
  );
}

function CheckoutNotice({ checkout }: { checkout: Props["checkout"] }) {
  const router = useRouter();
  const pathname = usePathname();
  const [round, setRound] = useState(0);
  const polling = checkout === "success" && round < 3;
  // DocuFirma's webhook can lag a few seconds behind Stripe: re-read the account a few times.
  useEffect(() => {
    if (checkout !== "success") return;
    const t = setTimeout(() => {
      if (round < 3) {
        router.refresh();
        setRound((r) => r + 1);
      } else {
        router.replace(pathname);
      }
    }, 3500);
    return () => clearTimeout(t);
  }, [checkout, round, router, pathname]);
  if (checkout === "cancel") return <Notice tone="info">{DF.checkoutCancel}</Notice>;
  if (checkout === "success")
    return (
      <Notice tone="success">
        <span className="flex items-center gap-2">
          {polling ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
          {polling ? DF.checkoutSuccess : DF.checkoutSuccessDone}
        </span>
      </Notice>
    );
  return null;
}

function Intro({ packs }: { packs?: PackDTO[] }) {
  const sig = (packs ?? []).filter((x) => x.kind === "signatures").sort((a, b) => a.credits - b.credits);
  const sms = (packs ?? []).filter((x) => x.kind === "sms").sort((a, b) => a.credits - b.credits);
  return (
    <Section title={`${DF.moduleName} con ${DF.provider}`}>
      <ul className="space-y-1.5 text-[13px]">
        {DF.whatIs.map((x) => (
          <li key={x} className="flex items-start gap-2">
            <Check size={14} className="mt-0.5 shrink-0 text-[#2f6bff]" /> {x}
          </li>
        ))}
      </ul>
      {packs && (
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-border/60 p-3">
            <div className="flex items-center gap-1.5 text-[13px] font-semibold">
              <ShieldCheck size={14} className="text-[#2f6bff]" /> {DF.planProLabel}
            </div>
            <p className="mt-1 text-[12px] text-muted-foreground">{DF.planProHelp}</p>
            <a href={DF.pricingUrl} target="_blank" rel="noopener noreferrer" className="mt-1.5 inline-flex items-center gap-1 text-[12px] font-medium text-[#2f6bff]">
              Ver precios <ExternalLink size={11} />
            </a>
          </div>
          <PriceList title="Packs de firmas" icon={<PenLine size={14} className="text-[#2f6bff]" />} items={sig} unit="firmas" />
          <PriceList title="Packs de SMS" icon={<MessageSquare size={14} className="text-[#2f6bff]" />} items={sms} unit="SMS" />
        </div>
      )}
      <p className="mt-4 text-[12px] text-muted-foreground">{DF.billingNote}</p>
    </Section>
  );
}

function PriceList({ title, icon, items, unit }: { title: string; icon: React.ReactNode; items: PackDTO[]; unit: string }) {
  return (
    <div className="rounded-lg border border-border/60 p-3">
      <div className="flex items-center gap-1.5 text-[13px] font-semibold">
        {icon} {title}
      </div>
      {items.length === 0 ? (
        <p className="mt-1 text-[12px] text-muted-foreground">—</p>
      ) : (
        <ul className="mt-1 space-y-0.5 text-[12px]">
          {items.map((x) => (
            <li key={x.slug} className="flex justify-between gap-2">
              <span className="text-muted-foreground">
                {x.credits} {unit}
              </span>
              <span className="font-medium tabular-nums">{formatPrice(x.priceCents, x.currency)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Activation
// ---------------------------------------------------------------------------

function ActivatePanel(p: Props) {
  const router = useRouter();
  const [form, setForm] = useState(p.defaults);
  const [busy, setBusy] = useState(false);
  const [emailInUse, setEmailInUse] = useState<string | null>(null);
  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const res = await activateDocuFirma(p.tenantSlug, form);
    setBusy(false);
    if ("error" in res) {
      if (res.code === "email_in_use") return setEmailInUse(form.email);
      return toast.error(res.error);
    }
    toast.success(DF.activated);
    router.refresh();
  };

  return (
    <>
      <Intro packs={p.packs} />
      {p.packsError && <Notice tone="warn">{p.packsError}</Notice>}
      <Section title={DF.activate}>
        <form onSubmit={submit} className="space-y-3">
          {emailInUse && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-[13px] text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
              <div className="font-semibold">{DF.emailInUseTitle}</div>
              <p className="mt-0.5">
                <span className="font-mono">{emailInUse}</span> · {DF.emailInUseHelp}
              </p>
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Email de contacto de la cuenta" className="sm:col-span-2" hint="DocuFirma enviará a este email las facturas y avisos de la cuenta.">
              <input
                className={cn(inputCls, emailInUse && emailInUse === form.email && "border-amber-400")}
                type="email"
                required
                value={form.email}
                onChange={(e) => set("email", e.target.value)}
              />
            </Field>
            <Field label={DF.firstName}>
              <input className={inputCls} required value={form.firstName} onChange={(e) => set("firstName", e.target.value)} maxLength={80} />
            </Field>
            <Field label={DF.lastName}>
              <input className={inputCls} required value={form.lastName} onChange={(e) => set("lastName", e.target.value)} maxLength={120} />
            </Field>
            <Field label="Razón social">
              <input className={inputCls} value={form.companyName} onChange={(e) => set("companyName", e.target.value)} maxLength={200} />
            </Field>
            <Field label="NIF / CIF">
              <input className={inputCls} value={form.taxId} onChange={(e) => set("taxId", e.target.value)} maxLength={30} />
            </Field>
          </div>
          <div className="flex items-center justify-between gap-3 pt-1">
            <span className="text-[12px] text-muted-foreground">{DF.welcome}</span>
            <Button type="submit" size="sm" className={cn("gap-1.5", primaryBtn)} disabled={busy || (!!emailInUse && emailInUse === form.email)}>
              {busy ? <Loader2 size={14} className="animate-spin" /> : <PenLine size={14} />} {busy ? DF.activating : DF.activate}
            </Button>
          </div>
        </form>
      </Section>
    </>
  );
}

// ---------------------------------------------------------------------------
// Active account
// ---------------------------------------------------------------------------

function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string | null }) {
  return (
    <div className="rounded-lg border border-border/60 px-3 py-2.5">
      <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-0.5 text-xl font-semibold tabular-nums">{value}</div>
      {hint && <div className="text-[11px] text-muted-foreground">{hint}</div>}
    </div>
  );
}

function AccountPanel(p: Props & { account: AccountView }) {
  const a = p.account;
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [buy, setBuy] = useState<"signatures" | "sms" | null>(null);
  // Embedded payment replaces the pack picker instead of stacking a second modal on top.
  const { busy: checkoutBusy, go, dialog: checkoutDialog } = useCheckout(p.tenantSlug, undefined, { onEmbeddedOpen: () => setBuy(null) });

  const refresh = async () => {
    setBusy("refresh");
    const res = await refreshDocuFirmaAccount(p.tenantSlug);
    setBusy(null);
    if ("error" in res) return toast.error(res.error);
    router.refresh();
  };
  const portal = async () => {
    setBusy("portal");
    const res = await openDocuFirmaBillingPortal(p.tenantSlug);
    if ("error" in res) {
      setBusy(null);
      return toast.error(res.error);
    }
    window.location.assign(res.url);
  };

  const periodText = a.planPeriodEnd ? (a.planCancelAtPeriodEnd ? DF.endsOn(longDate(a.planPeriodEnd)) : DF.renewsOn(longDate(a.planPeriodEnd))) : null;

  return (
    <>
      <Section
        title={`Cuenta ${DF.provider}`}
        action={
          <button type="button" onClick={refresh} disabled={!!busy} className="inline-flex items-center gap-1 text-[12px] text-muted-foreground hover:text-foreground">
            <RefreshCw size={12} className={cn(busy === "refresh" && "animate-spin")} /> {DF.refresh}
          </button>
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[14px] font-semibold">{a.planActive ? DF.planActive : DF.planInactive}</span>
              <span
                className={cn(
                  "rounded px-1.5 py-0.5 text-[11px] font-medium",
                  a.planActive ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400" : "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400"
                )}
              >
                {a.planActive ? "Activo" : "Necesario para enviar"}
              </span>
            </div>
            <p className="mt-0.5 text-[12px] text-muted-foreground">
              {[a.email, periodText, a.syncedAt ? DF.syncedAt(dateTime(a.syncedAt)) : null].filter(Boolean).join(" · ")}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {!a.planActive && (
              <Button size="sm" className={cn("gap-1.5", primaryBtn)} disabled={!!checkoutBusy} onClick={() => go({ type: "subscription" })}>
                {checkoutBusy === "subscription" ? <Loader2 size={14} className="animate-spin" /> : <ShieldCheck size={14} />} {DF.activatePro}
              </Button>
            )}
            <Button variant="outline" size="sm" className="gap-1.5" disabled={!!busy} onClick={portal}>
              {busy === "portal" ? <Loader2 size={14} className="animate-spin" /> : <Receipt size={14} />} {DF.billingPortal}
            </Button>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Stat label={DF.signatures} value={a.signaturesAvailable ?? "—"} hint={a.signaturesReserved ? DF.reserved(a.signaturesReserved) : null} />
          <Stat label={DF.sms} value={a.smsAvailable ?? "—"} />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setBuy("signatures")}>
            <Plus size={14} /> {DF.buySignatures}
          </Button>
          <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setBuy("sms")}>
            <Plus size={14} /> {DF.buySms}
          </Button>
        </div>
        {p.packsError && <p className="mt-2 text-[12px] text-amber-700">{p.packsError}</p>}
      </Section>

      <Section title={DF.autoRecharge}>
        <p className="mb-3 text-[12px] text-muted-foreground">{DF.autoRechargeHelp}</p>
        <div className="space-y-3">
          <AutoRechargeRow tenantSlug={p.tenantSlug} kind="signatures" label="Firmas" initial={a.autoRecharge.signatures} packs={p.packs} />
          <AutoRechargeRow tenantSlug={p.tenantSlug} kind="sms" label="SMS" initial={a.autoRecharge.sms} packs={p.packs} />
        </div>
      </Section>

      <BehaviourSection tenantSlug={p.tenantSlug} initial={{ autoAcceptOnSigned: a.autoAcceptOnSigned, autoRejectOnDeclined: a.autoRejectOnDeclined }} />

      <DangerZone tenantSlug={p.tenantSlug} />

      <Dialog open={!!buy} onOpenChange={(o) => !o && setBuy(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CreditCard size={16} className="text-[#2f6bff]" /> {buy === "sms" ? DF.buySms : DF.buySignatures}
            </DialogTitle>
            <DialogDescription className="text-[12px]">{DF.billingNote}</DialogDescription>
          </DialogHeader>
          {buy && <PackList packs={p.packs} kind={buy} busy={checkoutBusy} onBuy={(pack) => go({ type: "pack", pack }, buy === "sms" ? DF.buySms : DF.buySignatures)} />}
        </DialogContent>
      </Dialog>
      {checkoutDialog}
    </>
  );
}

function AutoRechargeRow({ tenantSlug, kind, label, initial, packs }: { tenantSlug: string; kind: "signatures" | "sms"; label: string; initial: RechargeView; packs: PackDTO[] }) {
  const router = useRouter();
  const options = packs.filter((x) => x.kind === kind).sort((a, b) => a.credits - b.credits);
  const [enabled, setEnabled] = useState(initial.enabled);
  const [threshold, setThreshold] = useState(String(initial.threshold));
  const [pack, setPack] = useState(initial.pack || options[0]?.slug || "");
  const [busy, setBusy] = useState(false);
  const dirty = enabled !== initial.enabled || threshold !== String(initial.threshold) || pack !== (initial.pack || options[0]?.slug || "");

  const save = async () => {
    const n = Number(threshold);
    if (!Number.isInteger(n) || n < 0 || n > 1000) return toast.error("El mínimo debe ser un número entero entre 0 y 1000");
    setBusy(true);
    const res = await saveDocuFirmaAutoRecharge(tenantSlug, { kind, enabled, threshold: n, pack });
    setBusy(false);
    if ("error" in res) return toast.error(res.error);
    toast.success(DF.autoRechargeSaved);
    router.refresh();
  };

  return (
    <div className="flex flex-wrap items-end gap-3 rounded-lg border border-border/60 px-3 py-2.5">
      <label className="flex min-w-[120px] items-center gap-2 pb-1.5 text-[13px] font-medium">
        <Switch checked={enabled} onCheckedChange={setEnabled} /> {label}
      </label>
      <Field label={DF.minimum} className="w-24">
        <input className={inputCls} inputMode="numeric" value={threshold} disabled={!enabled} onChange={(e) => setThreshold(e.target.value.replace(/\D/g, ""))} />
      </Field>
      <Field label={DF.pack} className="min-w-[180px] flex-1">
        <select className={selectCls} value={pack} disabled={!enabled || options.length === 0} onChange={(e) => setPack(e.target.value)}>
          {options.map((o) => (
            <option key={o.slug} value={o.slug}>
              {o.credits} {kind === "sms" ? "SMS" : "firmas"} · {formatPrice(o.priceCents, o.currency)}
            </option>
          ))}
        </select>
      </Field>
      <Button size="sm" variant="outline" disabled={busy || !dirty || (enabled && !pack)} onClick={save}>
        {busy ? <Loader2 size={14} className="animate-spin" /> : "Guardar"}
      </Button>
    </div>
  );
}

function BehaviourSection({ tenantSlug, initial }: { tenantSlug: string; initial: { autoAcceptOnSigned: boolean; autoRejectOnDeclined: boolean } }) {
  const [v, setV] = useState(initial);
  const update = async (patch: Partial<typeof v>) => {
    const next = { ...v, ...patch };
    setV(next);
    const res = await saveDocuFirmaBehaviour(tenantSlug, next);
    if ("error" in res) {
      setV(v);
      toast.error(res.error);
    }
  };
  return (
    <Section title={DF.behaviour}>
      <div className="space-y-2.5 text-[13px]">
        <label className="flex items-center justify-between gap-3">
          {DF.autoAccept}
          <Switch checked={v.autoAcceptOnSigned} onCheckedChange={(x) => update({ autoAcceptOnSigned: x })} />
        </label>
        <label className="flex items-center justify-between gap-3">
          {DF.autoReject}
          <Switch checked={v.autoRejectOnDeclined} onCheckedChange={(x) => update({ autoRejectOnDeclined: x })} />
        </label>
      </div>
    </Section>
  );
}

function DangerZone({ tenantSlug }: { tenantSlug: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [word, setWord] = useState("");
  const [busy, setBusy] = useState(false);
  const confirmOk = word.trim().toUpperCase() === DF.deactivateConfirmWord;

  const go = async () => {
    setBusy(true);
    const res = await deactivateDocuFirma(tenantSlug, word);
    setBusy(false);
    if ("error" in res) return toast.error(res.error);
    toast.success(DF.deactivated);
    setOpen(false);
    router.refresh();
  };

  return (
    <section className="rounded-xl border border-red-200 dark:border-red-500/30">
      <div className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="min-w-0">
          <h2 className="text-[13px] font-semibold text-red-700 dark:text-red-400">{DF.deactivate}</h2>
          <p className="mt-0.5 max-w-xl text-[12px] text-muted-foreground">{DF.deactivateWarning}</p>
        </div>
        <Button variant="destructive" size="sm" className="gap-1.5" onClick={() => setOpen(true)}>
          <Trash2 size={14} /> {DF.deactivate}
        </Button>
      </div>
      <Dialog
        open={open}
        onOpenChange={(o) => {
          setOpen(o);
          if (!o) setWord("");
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-700 dark:text-red-400">
              <AlertTriangle size={16} /> {DF.deactivate}
            </DialogTitle>
            <DialogDescription className="text-[13px]">{DF.deactivateWarning}</DialogDescription>
          </DialogHeader>
          <Field label={`Escribe ${DF.deactivateConfirmWord} para confirmar`}>
            <input className={inputCls} value={word} onChange={(e) => setWord(e.target.value)} autoComplete="off" />
          </Field>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setOpen(false)} disabled={busy}>
              Cancelar
            </Button>
            <Button variant="destructive" size="sm" className="gap-1.5" disabled={!confirmOk || busy} onClick={go}>
              {busy ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />} Borrar cuenta y desactivar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

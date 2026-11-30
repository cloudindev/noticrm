"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, PenLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { Field, inputCls, primaryBtn, selectCls, textareaCls } from "@/features/invoicing/components/ui";
import { getDocuFirmaPacks, sendQuoteForSignature } from "../actions";
import { DF } from "../messages";
import { normalizePhone } from "../signers";
import type { PackDTO, QuoteSignatureState, SignerCandidate } from "../types";
import { PaymentNeededDialog, type PaymentNeed } from "./payment-dialog";

const EXPIRY_OPTIONS = [7, 15, 30, 45, 60, 90, 120];
const REMINDER_OPTIONS = [0, 1, 2, 3, 5, 7];

type Props = {
  tenantSlug: string;
  quoteId: string;
  state: QuoteSignatureState;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function SendToSignDialog(p: Props) {
  const [need, setNeed] = useState<PaymentNeed | null>(null);
  const [packs, setPacks] = useState<PackDTO[] | null>(null);

  /** Plan/balance errors open the payment dialog with the right checkout instead of a generic error. */
  const onPaymentNeeded = async (n: PaymentNeed) => {
    p.onOpenChange(false);
    setNeed(n);
    if (n.kind !== "pro" && p.state.isAdmin) {
      setPacks(null);
      const res = await getDocuFirmaPacks(p.tenantSlug);
      setPacks("error" in res ? [] : res.packs);
    }
  };

  return (
    <>
      <Dialog open={p.open} onOpenChange={p.onOpenChange}>
        <DialogContent className="sm:max-w-lg">
          {/* Mounted only while open, so every opening starts from fresh defaults. */}
          {p.open && <SendForm {...p} onPaymentNeeded={onPaymentNeeded} />}
        </DialogContent>
      </Dialog>
      <PaymentNeededDialog
        tenantSlug={p.tenantSlug}
        quoteId={p.quoteId}
        need={need}
        packs={packs}
        isAdmin={p.state.isAdmin}
        onOpenChange={(o) => !o && setNeed(null)}
      />
    </>
  );
}

function SendForm({ tenantSlug, quoteId, state, onOpenChange, onPaymentNeeded }: Props & { onPaymentNeeded: (n: PaymentNeed) => void }) {
  const router = useRouter();
  const first: SignerCandidate | undefined = state.contacts[0];
  const [contactKey, setContactKey] = useState(first?.key ?? "");
  const [firstName, setFirstName] = useState(first?.firstName ?? "");
  const [lastName, setLastName] = useState(first?.lastName ?? "");
  const [email, setEmail] = useState(first?.email ?? "");
  const [phone, setPhone] = useState(first?.phone ?? "");
  const [requireSms, setRequireSms] = useState(false);
  const [inPerson, setInPerson] = useState(false);
  const [message, setMessage] = useState(state.defaultMessage);
  const [expiryDays, setExpiryDays] = useState(state.defaultExpiryDays);
  const [reminderDays, setReminderDays] = useState(3);
  const [busy, setBusy] = useState(false);

  const pick = (key: string) => {
    setContactKey(key);
    const c = state.contacts.find((x) => x.key === key);
    if (!c) return;
    setFirstName(c.firstName);
    setLastName(c.lastName);
    setEmail(c.email);
    setPhone(c.phone);
    if (!c.phone) setRequireSms(false);
  };

  const phoneOk = !phone.trim() || !!normalizePhone(phone);
  const expiryChoices = [...new Set([...EXPIRY_OPTIONS, expiryDays])].sort((a, b) => a - b);

  const submit = async () => {
    // Opened before the await so popup blockers allow the in-person signing tab.
    const tab = inPerson ? window.open("about:blank", "_blank") : null;
    setBusy(true);
    const res = await sendQuoteForSignature(tenantSlug, quoteId, { firstName, lastName, email, phone, requireSms, inPerson, message, expiryDays, reminderDays });
    setBusy(false);
    if ("error" in res) {
      tab?.close();
      if (res.code === "subscription_required") return onPaymentNeeded({ kind: "pro" });
      if (res.code === "insufficient_credits") {
        const d = (res.details ?? {}) as { needed?: number | null; available?: number | null };
        return onPaymentNeeded({ kind: "signatures", needed: d.needed ?? null, available: d.available ?? null });
      }
      if (res.code === "sms_no_credits") return onPaymentNeeded({ kind: "sms" });
      toast.error(res.error);
      return;
    }
    toast.success(DF.sent);
    if (tab && res.signingUrl) tab.location.assign(res.signingUrl);
    else tab?.close();
    onOpenChange(false);
    router.refresh();
  };

  const b = state.balance;
  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <PenLine size={16} className="text-[#2f6bff]" /> {DF.sendDialogTitle}
        </DialogTitle>
        <DialogDescription className="text-[12px]">
          {b ? DF.balanceLine(b.signatures, b.sms) : null}
          {b && !b.planActive ? ` · ${DF.planInactive}` : ""}
        </DialogDescription>
      </DialogHeader>

      <div className="max-h-[65vh] space-y-3 overflow-y-auto pr-1">
        {state.contacts.length > 0 && (
          <Field label={DF.contactPick}>
            <select className={selectCls} value={contactKey} onChange={(e) => pick(e.target.value)}>
              {state.contacts.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
              <option value="">{DF.contactManual}</option>
            </select>
          </Field>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Field label={DF.firstName}>
            <input className={inputCls} value={firstName} onChange={(e) => setFirstName(e.target.value)} maxLength={80} />
          </Field>
          <Field label={DF.lastName}>
            <input className={inputCls} value={lastName} onChange={(e) => setLastName(e.target.value)} maxLength={120} />
          </Field>
          <Field label={DF.email} className="col-span-2">
            <input className={inputCls} type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field label={DF.phone} hint={phoneOk ? DF.phoneHint : "Número no válido"} className="col-span-2">
            <input className={cn(inputCls, !phoneOk && "border-red-400")} type="tel" value={phone} placeholder="+34600123456" onChange={(e) => setPhone(e.target.value)} />
          </Field>
        </div>
        <label className="flex items-center justify-between gap-3 text-[13px]">
          <span>{DF.requireSms}</span>
          <Switch checked={requireSms} disabled={!phone.trim() || !phoneOk} onCheckedChange={setRequireSms} />
        </label>
        <label className="flex items-start justify-between gap-3 text-[13px]">
          <span>
            {DF.inPerson}
            <span className="block text-[11px] text-muted-foreground">{DF.inPersonHint}</span>
          </span>
          <Switch checked={inPerson} onCheckedChange={setInPerson} />
        </label>
        <Field label={DF.message}>
          <textarea rows={4} className={textareaCls} value={message} maxLength={2000} onChange={(e) => setMessage(e.target.value)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={DF.expiry}>
            <select className={selectCls} value={expiryDays} onChange={(e) => setExpiryDays(Number(e.target.value))}>
              {expiryChoices.map((n) => (
                <option key={n} value={n}>
                  {DF.days(n)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={DF.reminders}>
            <select className={selectCls} value={reminderDays} onChange={(e) => setReminderDays(Number(e.target.value))}>
              {REMINDER_OPTIONS.map((n) => (
                <option key={n} value={n}>
                  {DF.remindEvery(n)}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </div>

      <DialogFooter>
        <Button variant="outline" size="sm" onClick={() => onOpenChange(false)} disabled={busy}>
          Cancelar
        </Button>
        <Button size="sm" className={cn("gap-1.5", primaryBtn)} onClick={submit} disabled={busy || !firstName.trim() || !lastName.trim() || !email.trim() || !phoneOk}>
          {busy ? <Loader2 size={14} className="animate-spin" /> : <PenLine size={14} />} {busy ? DF.sending : DF.sendToSign}
        </Button>
      </DialogFooter>
    </>
  );
}

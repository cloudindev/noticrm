"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, ChevronLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { IRPF_RATES, PAYMENT_METHODS, VAT_RATES } from "../calc";
import { saveBillingSettings, type BillingSettingsInput } from "../actions";
import { Card, Field, inputCls, primaryBtn, selectCls, textareaCls } from "./ui";
import { CoverPreview } from "./cover-preview";

export function BillingSettingsForm({ tenantSlug, initial }: { tenantSlug: string; initial: BillingSettingsInput }) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const set = <K extends keyof BillingSettingsInput>(k: K, val: BillingSettingsInput[K]) => {
    setV((x) => ({ ...x, [k]: val }));
    setDirty(true);
  };
  const text = (k: keyof BillingSettingsInput, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <input className={inputCls} value={String(v[k] ?? "")} onChange={(e) => set(k, e.target.value as never)} {...props} />
  );

  const save = async () => {
    setSaving(true);
    const res = await saveBillingSettings(tenantSlug, v);
    setSaving(false);
    if ("error" in res) return toast.error(res.error);
    setDirty(false);
    toast.success("Ajustes de facturación guardados");
    router.refresh();
  };

  return (
    <div className="flex h-full flex-col bg-background">
      <div className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-border/40 px-6">
        <div className="flex items-center gap-3">
          <Link href={`/${tenantSlug}/billing`} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ChevronLeft size={16} /> Facturación
          </Link>
          <span className="text-muted-foreground/40">/</span>
          <span className="text-sm font-medium">Ajustes</span>
        </div>
        <Button size="sm" className={cn("gap-1.5", primaryBtn)} onClick={save} disabled={saving || !dirty}>
          <Check size={14} /> Guardar ajustes
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-[960px] space-y-6 px-6 py-6">
          <Card title="Datos del emisor">
            <p className="mb-4 text-[12px] text-muted-foreground">Aparecen en todas las facturas. La razón social, el NIF y la dirección son obligatorios para emitir.</p>
            <div className="grid gap-3 sm:grid-cols-6">
              <Field label="Razón social" className="sm:col-span-4">{text("legalName", { placeholder: "Mi Empresa S.L." })}</Field>
              <Field label="NIF / CIF" className="sm:col-span-2">{text("taxId", { placeholder: "B12345678" })}</Field>
              <Field label="Dirección" className="sm:col-span-6">{text("address")}</Field>
              <Field label="C.P." className="sm:col-span-1">{text("zip")}</Field>
              <Field label="Ciudad" className="sm:col-span-2">{text("city")}</Field>
              <Field label="Provincia" className="sm:col-span-2">{text("province")}</Field>
              <Field label="País" className="sm:col-span-1">{text("country")}</Field>
              <Field label="Email" className="sm:col-span-2">{text("email", { type: "email" })}</Field>
              <Field label="Teléfono" className="sm:col-span-2">{text("phone")}</Field>
              <Field label="Web" className="sm:col-span-2">{text("website")}</Field>
              <Field label="IBAN" className="sm:col-span-3">{text("iban", { placeholder: "ES00 0000 0000 0000 0000 0000" })}</Field>
              <Field label="Logo (URL)" className="sm:col-span-3">{text("logoUrl", { placeholder: "https://…" })}</Field>
            </div>
          </Card>

          <Card title="Numeración e impuestos">
            <div className="grid gap-3 sm:grid-cols-6">
              <Field label="Serie facturas" className="sm:col-span-2" hint="Ej. F2026-0001">{text("invoiceSeries")}</Field>
              <Field label="Serie rectificativas" className="sm:col-span-2" hint="Ej. R2026-0001">{text("rectifyingSeries")}</Field>
              <Field label="Serie presupuestos" className="sm:col-span-2" hint="Ej. P2026-0001">{text("quoteSeries")}</Field>
              <Field label="IVA por defecto" className="sm:col-span-2">
                <select className={selectCls} value={v.defaultVatRate} onChange={(e) => set("defaultVatRate", Number(e.target.value))}>
                  {VAT_RATES.map((r) => (
                    <option key={r} value={r}>
                      {r} %
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="IRPF por defecto" className="sm:col-span-2">
                <select className={selectCls} value={v.defaultIrpfRate} onChange={(e) => set("defaultIrpfRate", Number(e.target.value))}>
                  {IRPF_RATES.map((r) => (
                    <option key={r} value={r}>
                      {r} %
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Días de vencimiento" className="sm:col-span-2">
                <input type="number" min={0} max={365} className={inputCls} value={v.paymentTermsDays} onChange={(e) => set("paymentTermsDays", Number(e.target.value))} />
              </Field>
              <Field label="Forma de pago" className="sm:col-span-3">
                <input className={inputCls} list="settings-payment-methods" value={v.paymentMethod} onChange={(e) => set("paymentMethod", e.target.value)} />
                <datalist id="settings-payment-methods">
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m} />
                  ))}
                </datalist>
              </Field>
              <Field label="Validez del presupuesto (días)" className="sm:col-span-3">
                <input type="number" min={1} max={365} className={inputCls} value={v.quoteValidityDays} onChange={(e) => set("quoteValidityDays", Number(e.target.value))} />
              </Field>
              <Field label="Pie de factura" className="sm:col-span-6" hint="Texto legal o registro mercantil, condiciones de pago…">
                <textarea rows={3} className={textareaCls} value={v.invoiceFooter} onChange={(e) => set("invoiceFooter", e.target.value)} />
              </Field>
              <Field label="Condiciones de presupuesto" className="sm:col-span-6">
                <textarea rows={4} className={textareaCls} value={v.quoteTerms} onChange={(e) => set("quoteTerms", e.target.value)} />
              </Field>
            </div>
          </Card>

          <Card title="Portada de presupuesto por defecto">
            <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_220px]">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Título" className="sm:col-span-2">{text("coverTitle")}</Field>
                <Field label="Subtítulo" className="sm:col-span-2">{text("coverSubtitle")}</Field>
                <Field label="Imagen (URL)">{text("coverImageUrl", { placeholder: "https://…" })}</Field>
                <Field label="Color">
                  <div className="flex gap-2">
                    <input type="color" className="h-8 w-10 shrink-0 cursor-pointer rounded-md border border-border/60 bg-background p-0.5" value={v.coverColor} onChange={(e) => set("coverColor", e.target.value)} />
                    {text("coverColor")}
                  </div>
                </Field>
                <Field label="Texto de introducción" className="sm:col-span-2">
                  <textarea rows={5} className={textareaCls} value={v.coverIntro} onChange={(e) => set("coverIntro", e.target.value)} />
                </Field>
              </div>
              <CoverPreview
                cover={{ title: v.coverTitle, subtitle: v.coverSubtitle, imageUrl: v.coverImageUrl, color: v.coverColor, intro: v.coverIntro }}
                issuerName={v.legalName || "Tu empresa"}
                logoUrl={v.logoUrl || null}
                clientName="Cliente de ejemplo S.L."
                number={`${v.quoteSeries || "P"}${new Date().getFullYear()}-0001`}
              />
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

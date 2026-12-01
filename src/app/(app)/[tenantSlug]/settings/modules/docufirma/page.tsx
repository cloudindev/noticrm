import React from "react";
import { PenLine } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { isAdmin, requirePageContext } from "@/lib/tenant";
import { isDocuFirmaConfigured } from "@/lib/docufirma/config";
import { isDocuFirmaError } from "@/lib/docufirma/errors";
import { SettingsPage } from "@/features/settings/components/settings-page";
import { getBillingSettings, isBillingInstalled } from "@/features/invoicing/server";
import { getDocuFirmaRow, isAccountCacheStale, isDocuFirmaActive, listPacks, refreshAccountCache } from "@/features/docufirma/server";
import { DF, docufirmaErrorMessage } from "@/features/docufirma/messages";
import { splitName } from "@/features/docufirma/signers";
import type { PackDTO } from "@/features/docufirma/types";
import { DocuFirmaSettings, type AccountView } from "@/features/docufirma/components/docufirma-settings";

export const metadata = { title: "Firma electrónica | Ajustes | NotiCRM" };
// Activation/checkout server actions call DocuFirma.
export const maxDuration = 60;

const errMessage = (e: unknown) => (isDocuFirmaError(e) ? docufirmaErrorMessage(e) : "No se ha podido conectar con DocuFirma.");

type RechargeJson = { enabled?: boolean; threshold?: number | null; pack?: string | null } | null;
type AutoRechargeJson = { signatures?: RechargeJson; sms?: RechargeJson } | null;

export default async function DocuFirmaSettingsPage({
  params,
  searchParams,
}: {
  params: Promise<{ tenantSlug: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { tenantSlug } = await params;
  const ctx = await requirePageContext(tenantSlug);
  const frame = (children: React.ReactNode) => (
    <SettingsPage icon={<PenLine size={16} />} title={DF.moduleName} description={DF.tagline}>
      {children}
    </SettingsPage>
  );
  if (!isAdmin(ctx.membership)) return frame(<p className="text-[13px] text-muted-foreground">{DF.adminOnly}</p>);

  const tenantId = ctx.tenant.id;
  const configured = isDocuFirmaConfigured();
  const { checkout } = await searchParams;
  let row = await getDocuFirmaRow(tenantId);
  let syncError: string | null = null;

  if (configured && isDocuFirmaActive(row)) {
    if (checkout === "success" || isAccountCacheStale(row)) {
      try {
        row = await refreshAccountCache(tenantId);
      } catch (e) {
        syncError = errMessage(e);
      }
    }
  }

  let packs: PackDTO[] = [];
  let packsError: string | null = null;
  if (configured) {
    try {
      packs = await listPacks();
    } catch (e) {
      // The partner catalogue answering 404 means DocuFirma's partner API isn't live yet, not a user error.
      packsError = isDocuFirmaError(e) && e.status === 404 ? DF.partnerUnavailable : errMessage(e);
    }
  }

  const [settings, user] = await Promise.all([getBillingSettings(tenantId), prisma.user.findUnique({ where: { id: ctx.userId }, select: { name: true, email: true } })]);
  const name = splitName(user?.name ?? "");
  const ar = (row?.autoRecharge ?? null) as AutoRechargeJson;

  const account: AccountView | null =
    configured && isDocuFirmaActive(row)
      ? {
          email: row.email,
          planActive: row.planActive,
          planName: row.planName,
          planStatus: row.planStatus,
          planPeriodEnd: row.planPeriodEnd?.toISOString() ?? null,
          planCancelAtPeriodEnd: row.planCancelAtPeriodEnd,
          signaturesAvailable: row.signaturesAvailable,
          signaturesReserved: row.signaturesReserved,
          smsAvailable: row.smsAvailable,
          autoRecharge: {
            signatures: { enabled: !!ar?.signatures?.enabled, threshold: ar?.signatures?.threshold ?? 5, pack: ar?.signatures?.pack ?? "" },
            sms: { enabled: !!ar?.sms?.enabled, threshold: ar?.sms?.threshold ?? 20, pack: ar?.sms?.pack ?? "" },
          },
          syncedAt: row.syncedAt?.toISOString() ?? null,
          autoAcceptOnSigned: row.autoAcceptOnSigned,
          autoRejectOnDeclined: row.autoRejectOnDeclined,
        }
      : null;

  return frame(
    <DocuFirmaSettings
      tenantSlug={tenantSlug}
      configured={configured}
      billingInstalled={isBillingInstalled(ctx.tenant)}
      account={account}
      packs={packs}
      packsError={packsError}
      syncError={syncError}
      checkout={checkout === "success" || checkout === "cancel" ? checkout : null}
      defaults={{
        email: settings.email || user?.email || "",
        firstName: name.firstName,
        lastName: name.lastName,
        companyName: settings.legalName || ctx.tenant.name,
        taxId: settings.taxId || "",
      }}
    />
  );
}

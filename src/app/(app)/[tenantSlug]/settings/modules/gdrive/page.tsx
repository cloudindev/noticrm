import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { isAdmin, requirePageContext } from "@/lib/tenant";
import { SettingsPage } from "@/features/settings/components/settings-page";
import { GoogleDriveLogo } from "@/components/brand-logos";
import { isGDriveConfigured, isGDriveInstalled } from "@/features/gdrive/config";
import { GDriveSettings } from "@/features/gdrive/components/gdrive-settings";

export const metadata = { title: "Google Drive | Ajustes | NotiCRM" };

async function appOrigin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "www.noticrm.com";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export default async function GDriveSettingsPage({ params, searchParams }: { params: Promise<{ tenantSlug: string }>; searchParams: Promise<{ gdrive?: string }> }) {
  const { tenantSlug } = await params;
  const { gdrive } = await searchParams;
  const ctx = await requirePageContext(tenantSlug);
  const origin = await appOrigin();
  const installed = isGDriveInstalled(ctx.tenant);
  const [connection, files, folders, members] = await Promise.all([
    prisma.googleDriveConnection.findUnique({ where: { tenantId_userId: { tenantId: ctx.tenant.id, userId: ctx.userId } }, select: { googleEmail: true } }),
    prisma.driveFile.count({ where: { tenantId: ctx.tenant.id } }),
    prisma.driveFolder.count({ where: { tenantId: ctx.tenant.id } }),
    prisma.googleDriveConnection.count({ where: { tenantId: ctx.tenant.id } }),
  ]);
  return (
    <SettingsPage icon={<GoogleDriveLogo className="size-4" />} title="Google Drive" description="Vincula archivos y carpetas de Google Drive a tus empresas y oportunidades." wide>
      <GDriveSettings
        tenantSlug={tenantSlug}
        configured={isGDriveConfigured()}
        installed={installed}
        isAdmin={isAdmin(ctx.membership)}
        connection={connection ? { email: connection.googleEmail } : null}
        connectHref={`/api/google/drive/connect?tenant=${encodeURIComponent(tenantSlug)}&return=${encodeURIComponent(`/${tenantSlug}/settings/modules/gdrive`)}`}
        redirectUri={`${origin}/api/google/drive/callback`}
        origin={origin}
        flash={gdrive ?? null}
        stats={{ files, folders, members }}
      />
    </SettingsPage>
  );
}

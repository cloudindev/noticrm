import { Download, FileText } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getStripe } from "@/lib/stripe";
import { isAdmin, requirePageContext } from "@/lib/tenant";
import { SettingsPage } from "@/features/settings/components/settings-page";
import { syncPlatformInvoices } from "@/features/platform-billing/server";
import { formatCents, KIND_LABEL } from "@/features/platform-billing/invoice";

export const metadata = { title: "Facturas | Ajustes | NotiCRM" };

const day = (d: Date) => d.toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Madrid" });

export default async function InvoicesSettingsPage({ params }: { params: Promise<{ tenantSlug: string }> }) {
  const { tenantSlug } = await params;
  const ctx = await requirePageContext(tenantSlug);
  const description = "Facturas de tu suscripción a NotiCRM y de los packs de espacio, emitidas por Cloudin Hosting S.L.";
  if (!isAdmin(ctx.membership)) {
    return (
      <SettingsPage icon={<FileText size={16} />} title="Facturas" description={description}>
        <p className="text-[13px] text-muted-foreground">Solo los administradores del espacio de trabajo pueden ver las facturas.</p>
      </SettingsPage>
    );
  }
  const stripe = getStripe();
  if (stripe) await syncPlatformInvoices(stripe, ctx.tenant);
  const invoices = await prisma.platformInvoice.findMany({
    where: { tenantId: ctx.tenant.id },
    orderBy: { number: "desc" },
    select: { id: true, fullNumber: true, issueDate: true, kind: true, taxBaseCents: true, vatCents: true, totalCents: true, currency: true },
  });

  return (
    <SettingsPage icon={<FileText size={16} />} title="Facturas" description={description} wide>
      {invoices.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border/60 p-8 text-center text-[13px] text-muted-foreground">
          Todavía no hay facturas. Aparecerán aquí después de cada pago de la suscripción.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border/60">
          <table className="w-full text-[13px]">
            <thead className="border-b border-border/60 bg-muted/30 text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 font-medium">Número</th>
                <th className="px-4 py-2.5 font-medium">Fecha</th>
                <th className="px-4 py-2.5 font-medium">Concepto</th>
                <th className="px-4 py-2.5 text-right font-medium">Base</th>
                <th className="px-4 py-2.5 text-right font-medium">IVA</th>
                <th className="px-4 py-2.5 text-right font-medium">Total</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {invoices.map((i) => (
                <tr key={i.id} className="hover:bg-muted/20">
                  <td className="px-4 py-3 font-medium whitespace-nowrap">
                    <a href={`/api/platform-invoices/${i.id}?inline=1`} target="_blank" rel="noopener" className="hover:underline">
                      {i.fullNumber}
                    </a>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">{day(i.issueDate)}</td>
                  <td className="px-4 py-3">{KIND_LABEL[i.kind] ?? i.kind}</td>
                  <td className="px-4 py-3 text-right tabular-nums whitespace-nowrap">{formatCents(i.taxBaseCents, i.currency)}</td>
                  <td className="px-4 py-3 text-right tabular-nums whitespace-nowrap">{formatCents(i.vatCents, i.currency)}</td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums whitespace-nowrap">{formatCents(i.totalCents, i.currency)}</td>
                  <td className="px-4 py-3 text-right">
                    <a
                      href={`/api/platform-invoices/${i.id}`}
                      aria-label={`Descargar ${i.fullNumber}`}
                      title="Descargar PDF"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                    >
                      <Download size={15} />
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </SettingsPage>
  );
}

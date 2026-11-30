import React from "react";
import Link from "next/link";
import { Mail, Inbox, Send, RefreshCw } from "lucide-react";
import { requirePageContext } from "@/lib/tenant";
import { SettingsPage } from "@/features/settings/components/settings-page";

export const metadata = { title: "Cuentas de email | NotiCRM" };

export default async function EmailSettingsPage({ params }: { params: Promise<{ tenantSlug: string }> }) {
  const { tenantSlug } = await params;
  await requirePageContext(tenantSlug);

  return (
    <SettingsPage icon={<Mail size={16} />} title="Cuentas de email" description="Conexión de tu buzón con NotiCRM.">
      <div className="rounded-xl border border-border/60 p-6">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold">Sincronización de buzón</h2>
          <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            Próximamente
          </span>
        </div>
        <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
          Estamos trabajando en la conexión con Gmail y Outlook para que los emails que envías y recibes se asocien automáticamente
          a tus contactos. Todavía no es posible conectar un buzón ni configurar un servidor SMTP propio.
        </p>
      </div>

      <h2 className="text-sm font-semibold mt-10 mb-3">Qué puedes hacer ya</h2>
      <ul className="rounded-xl border border-border/60 divide-y divide-border/40 text-[13px]">
        <li className="flex gap-3 p-4">
          <Send size={16} className="text-muted-foreground shrink-0 mt-0.5" />
          <div>
            <p className="font-medium">Enviar emails desde NotiCRM</p>
            <p className="text-muted-foreground mt-0.5">
              Se envían desde la dirección del sistema con tu email como respuesta (reply-to) y quedan guardados en el historial.
            </p>
          </div>
        </li>
        <li className="flex gap-3 p-4">
          <RefreshCw size={16} className="text-muted-foreground shrink-0 mt-0.5" />
          <div>
            <p className="font-medium">Registrar emails manualmente</p>
            <p className="text-muted-foreground mt-0.5">
              Si escribiste o recibiste un email desde tu correo habitual, regístralo en la ficha del contacto para no perder el contexto.
            </p>
          </div>
        </li>
        <li className="flex gap-3 p-4">
          <Inbox size={16} className="text-muted-foreground shrink-0 mt-0.5" />
          <div>
            <p className="font-medium">Consultar todos los emails</p>
            <p className="text-muted-foreground mt-0.5">
              La sección{" "}
              <Link href={`/${tenantSlug}/emails`} className="text-[#2f6bff] hover:underline">
                Correos
              </Link>{" "}
              reúne los emails enviados y registrados del espacio de trabajo.
            </p>
          </div>
        </li>
      </ul>
    </SettingsPage>
  );
}

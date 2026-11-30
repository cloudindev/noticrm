import Link from "next/link";
import { ArrowLeft, KeyRound, Link2Off } from "lucide-react";
import { ResetPasswordForm } from "@/features/auth/components/form-reset-password";
import { AuthHeader, authLinkClass, authPrimaryLinkClass } from "@/features/auth/components/auth-ui";
import { findValidResetToken } from "@/features/auth/server/password-reset";

export const metadata = { title: "Nueva contraseña - NotiCRM" };

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { token: raw } = await searchParams;
  const token = Array.isArray(raw) ? raw[0] : raw;
  const valid = token ? await findValidResetToken(token) : null;

  if (!token || !valid) {
    return (
      <div className="flex flex-col gap-7">
        <AuthHeader
          icon={<Link2Off />}
          title="Enlace no válido"
          description="El enlace para restablecer la contraseña no es válido o ha caducado. Los enlaces caducan 1 hora después de solicitarlos y solo se pueden usar una vez."
        />
        <Link href="/forgot-password" className={authPrimaryLinkClass}>
          Solicitar un nuevo enlace
        </Link>
        <Link href="/login" className={`inline-flex items-center gap-1.5 text-[13px] ${authLinkClass}`}>
          <ArrowLeft className="size-3.5" aria-hidden />
          Volver a iniciar sesión
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-7">
      <AuthHeader
        icon={<KeyRound />}
        title="Elige una nueva contraseña"
        description={
          <>
            Para la cuenta <span className="font-medium text-foreground">{valid.email}</span>
          </>
        }
      />
      <ResetPasswordForm token={token} email={valid.email} />
    </div>
  );
}

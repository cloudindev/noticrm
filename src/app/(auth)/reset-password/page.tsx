import Link from "next/link";
import { ResetPasswordForm } from "@/features/auth/components/form-reset-password";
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
      <div className="flex w-full flex-col justify-center space-y-6 text-center">
        <div className="flex flex-col space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight">Enlace no válido</h1>
          <p className="text-sm text-muted-foreground">
            El enlace para restablecer la contraseña no es válido o ha caducado.
          </p>
        </div>
        <Link
          href="/forgot-password"
          className="inline-flex h-9 items-center justify-center rounded-md bg-[#2f6bff] px-4 text-sm font-medium text-white hover:bg-[#1a55e8]"
        >
          Solicitar un nuevo enlace
        </Link>
        <p className="text-sm text-muted-foreground">
          <Link href="/login" className="underline underline-offset-4 hover:text-primary">Volver a iniciar sesión</Link>
        </p>
      </div>
    );
  }

  return (
    <div className="flex w-full flex-col justify-center space-y-6">
      <div className="flex flex-col space-y-2 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">Elige una nueva contraseña</h1>
        <p className="text-sm text-muted-foreground">
          Para la cuenta <span className="font-medium text-foreground">{valid.email}</span>
        </p>
      </div>
      <ResetPasswordForm token={token} email={valid.email} />
    </div>
  );
}

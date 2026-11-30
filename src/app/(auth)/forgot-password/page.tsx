import Link from 'next/link';
import { ForgotPasswordForm } from "@/features/auth/components/form-forgot-password";

export const metadata = { title: "Recuperar contraseña - NotiCRM" };

export default function ForgotPasswordPage() {
  return (
    <div className="flex w-full flex-col justify-center space-y-6">
      <div className="flex flex-col space-y-2 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">Recuperar contraseña</h1>
        <p className="text-sm text-muted-foreground">
          Introduce tu email y te enviaremos un enlace para restablecer tu contraseña.
        </p>
      </div>

      <div className="grid gap-6">
        <ForgotPasswordForm />
      </div>

      <p className="px-8 text-center text-sm text-muted-foreground">
        ¿Recuerdas tu contraseña?{" "}
        <Link href="/login" className="underline underline-offset-4 hover:text-primary">
          Volver a iniciar sesión
        </Link>
      </p>
    </div>
  );
}

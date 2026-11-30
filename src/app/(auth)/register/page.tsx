import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { RegisterForm } from "@/features/auth/components/form-register";
import { safeCallbackPath } from "@/features/auth/server/app-url";
import { getHomePathForUser } from "@/features/auth/server/home-path";
import { findInviteByToken, isInviteExpired } from "@/features/auth/server/invites";

export const metadata = { title: "Crear cuenta - NotiCRM" };

function first(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v;
}

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const sp = await searchParams;
  const inviteToken = first(sp.invite);
  const callbackUrl = safeCallbackPath(first(sp.callbackUrl));

  const session = await auth();
  if (session?.user?.id) {
    const home = await getHomePathForUser(session.user.id);
    if (home) redirect(inviteToken ? `/invite?token=${encodeURIComponent(inviteToken)}` : callbackUrl ?? home);
  }

  const invite = inviteToken ? await findInviteByToken(inviteToken) : null;
  const validInvite = invite && invite.status === "PENDING" && !isInviteExpired(invite) ? invite : null;

  const loginHref = validInvite
    ? `/login?callbackUrl=${encodeURIComponent(`/invite?token=${validInvite.token}`)}&email=${encodeURIComponent(validInvite.email)}`
    : callbackUrl
      ? `/login?callbackUrl=${encodeURIComponent(callbackUrl)}`
      : "/login";

  return (
    <div className="flex w-full flex-col justify-center space-y-6">
      <div className="flex flex-col space-y-2 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">Crea tu cuenta</h1>
        <p className="text-sm text-muted-foreground">
          {validInvite
            ? <>Crea tu cuenta para unirte a <span className="font-medium text-foreground">{validInvite.tenant.name}</span></>
            : "Introduce tus datos a continuación para comenzar"}
        </p>
      </div>

      {inviteToken && !validInvite && (
        <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2.5 text-[13px] text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
          La invitación no es válida o ha caducado. Puedes crear una cuenta igualmente.
        </div>
      )}

      <div className="grid gap-6">
        <RegisterForm
          lockedEmail={validInvite?.email}
          inviteToken={validInvite?.token}
          callbackUrl={callbackUrl}
        />
      </div>

      <p className="px-8 text-center text-[13px] text-muted-foreground">
        Al continuar, aceptas nuestros{" "}
        <Link href="/terms" className="underline underline-offset-4 hover:text-primary">Términos de servicio</Link>{" "}
        y nuestra{" "}
        <Link href="/privacy" className="underline underline-offset-4 hover:text-primary">Política de privacidad</Link>.
      </p>

      <p className="px-8 text-center text-sm text-muted-foreground">
        ¿Ya tienes una cuenta?{" "}
        <Link href={loginHref} className="underline underline-offset-4 hover:text-primary">Iniciar sesión</Link>
      </p>
    </div>
  );
}

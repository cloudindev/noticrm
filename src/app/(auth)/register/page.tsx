import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { RegisterForm } from "@/features/auth/components/form-register";
import { AuthAlert, AuthHeader, AuthSwitch, authLinkClass } from "@/features/auth/components/auth-ui";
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
    <div className="flex flex-col gap-7">
      <AuthHeader
        title={validInvite ? <>Únete a {validInvite.tenant.name}</> : "Crea tu cuenta"}
        description={
          validInvite
            ? "Crea tu cuenta para aceptar la invitación y entrar en el espacio de trabajo."
            : "Empieza a gestionar contactos, oportunidades y facturas en minutos."
        }
      />

      {inviteToken && !validInvite && (
        <AuthAlert variant="warning">La invitación no es válida o ha caducado. Puedes crear una cuenta igualmente.</AuthAlert>
      )}

      <RegisterForm lockedEmail={validInvite?.email} inviteToken={validInvite?.token} callbackUrl={callbackUrl} />

      <div className="flex flex-col gap-3">
        <AuthSwitch>
          ¿Ya tienes una cuenta?{" "}
          <Link href={loginHref} className={authLinkClass}>
            Inicia sesión
          </Link>
        </AuthSwitch>
        <p className="text-[12px] leading-relaxed text-muted-foreground">
          Al crear una cuenta aceptas los{" "}
          <Link href="/terms" className="underline underline-offset-2 hover:text-foreground">
            Términos de servicio
          </Link>{" "}
          y la{" "}
          <Link href="/privacy" className="underline underline-offset-2 hover:text-foreground">
            Política de privacidad
          </Link>{" "}
          de NotiCRM.
        </p>
      </div>
    </div>
  );
}

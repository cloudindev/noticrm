import Link from "next/link";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { findInviteByToken, isInviteExpired, normalizeEmail } from "@/features/auth/server/invites";
import { AcceptInviteButton, SignOutToSwitchButton } from "@/features/auth/components/invite-actions";
import { AuthHeader, authPrimaryLinkClass, authSecondaryLinkClass } from "@/features/auth/components/auth-ui";
import { CheckCheck, Clock3, Link2Off } from "lucide-react";

export const metadata = { title: "Invitación - NotiCRM" };

const ROLE_LABELS: Record<string, string> = {
  OWNER: "propietario",
  ADMIN: "administrador",
  MANAGER: "manager",
  MEMBER: "miembro",
  READ_ONLY: "solo lectura",
};

const primaryBtn = authPrimaryLinkClass;
const outlineBtn = authSecondaryLinkClass;

function Message({
  title,
  icon,
  description,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  description: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-7">
      <AuthHeader icon={icon} title={title} description={description} />
      {children}
    </div>
  );
}

export default async function InvitePage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { token: raw } = await searchParams;
  const token = (Array.isArray(raw) ? raw[0] : raw) ?? "";
  const invite = token ? await findInviteByToken(token) : null;

  const session = await auth();
  const sessionUser = session?.user?.id
    ? await prisma.user.findUnique({ where: { id: session.user.id }, select: { id: true, email: true } })
    : null;

  if (!invite) {
    return (
      <Message
        icon={<Link2Off />}
        title="Invitación no válida"
        description="El enlace de invitación no existe o ha sido cancelado. Pide a quien te invitó que te envíe uno nuevo."
      >
        <Link href={sessionUser ? "/onboarding" : "/login"} className={primaryBtn}>
          {sessionUser ? "Ir a mi espacio de trabajo" : "Iniciar sesión"}
        </Link>
      </Message>
    );
  }

  const isRecipient = !!sessionUser?.email && normalizeEmail(sessionUser.email) === normalizeEmail(invite.email);

  if (invite.status !== "PENDING") {
    const member = sessionUser
      ? await prisma.membership.findUnique({
          where: { userId_tenantId: { userId: sessionUser.id, tenantId: invite.tenantId } },
          select: { id: true },
        })
      : null;
    return (
      <Message
        icon={<CheckCheck />}
        title="Invitación ya utilizada"
        description={
          <>
            Esta invitación a <span className="font-medium text-foreground">{invite.tenant.name}</span> ya se ha aceptado.
          </>
        }
      >
        {member ? (
          <Link href={`/${invite.tenant.slug}/home`} className={primaryBtn}>Ir a {invite.tenant.name}</Link>
        ) : (
          <Link href={`/login?email=${encodeURIComponent(invite.email)}`} className={primaryBtn}>Iniciar sesión</Link>
        )}
      </Message>
    );
  }

  if (isInviteExpired(invite)) {
    return (
      <Message
        icon={<Clock3 />}
        title="Invitación caducada"
        description={
          <>
            La invitación a <span className="font-medium text-foreground">{invite.tenant.name}</span> ha caducado.
            Pide a {invite.inviter.name || invite.inviter.email || "un administrador"} que te la reenvíe.
          </>
        }
      >
        <Link href={sessionUser ? "/onboarding" : "/login"} className={outlineBtn}>
          {sessionUser ? "Ir a mi espacio de trabajo" : "Iniciar sesión"}
        </Link>
      </Message>
    );
  }

  const inviterName = invite.inviter.name || invite.inviter.email || "Un compañero";
  const invitePath = `/invite?token=${invite.token}`;
  const existingAccount = !sessionUser
    ? await prisma.user.findFirst({ where: { email: { equals: invite.email, mode: "insensitive" } }, select: { id: true } })
    : null;

  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-col gap-2">
        {invite.tenant.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={invite.tenant.logoUrl} alt="" className="mb-2 size-11 rounded-[10px] border border-border object-cover shadow-xs" />
        ) : (
          <div className="mb-2 flex size-11 items-center justify-center rounded-[10px] bg-[#2f6bff] text-[17px] font-semibold text-white shadow-xs">
            {invite.tenant.name.charAt(0).toUpperCase()}
          </div>
        )}
        <h1 className="text-[24px] leading-[1.2] font-semibold tracking-[-0.022em] sm:text-[26px]">Únete a {invite.tenant.name}</h1>
        <p className="text-[14px] leading-relaxed text-muted-foreground">
          <span className="font-medium text-foreground">{inviterName}</span> te ha invitado a unirte a su espacio de
          trabajo en NotiCRM como <span className="font-medium text-foreground">{ROLE_LABELS[invite.role] ?? "miembro"}</span>.
        </p>
      </div>

      <dl className="divide-y divide-border rounded-lg border border-border bg-muted/30 text-[13px]">
        <div className="flex items-center justify-between gap-4 px-3.5 py-2.5">
          <dt className="shrink-0 text-muted-foreground">Espacio de trabajo</dt>
          <dd className="min-w-0 truncate font-medium">{invite.tenant.name}</dd>
        </div>
        <div className="flex items-center justify-between gap-4 px-3.5 py-2.5">
          <dt className="shrink-0 text-muted-foreground">Invitación para</dt>
          <dd className="min-w-0 truncate font-medium">{invite.email}</dd>
        </div>
      </dl>

      {sessionUser && isRecipient && <AcceptInviteButton token={invite.token} />}

      {sessionUser && !isRecipient && (
        <div className="flex flex-col gap-3">
          <p className="text-center text-[13px] text-muted-foreground">
            Has iniciado sesión como <span className="font-medium text-foreground">{sessionUser.email}</span>, pero esta
            invitación es para <span className="font-medium text-foreground">{invite.email}</span>. Cierra sesión y
            entra con la cuenta correcta.
          </p>
          <SignOutToSwitchButton callbackUrl={invitePath} />
        </div>
      )}

      {!sessionUser && (
        <div className="flex flex-col gap-3">
          {existingAccount ? (
            <>
              <Link
                href={`/login?callbackUrl=${encodeURIComponent(invitePath)}&email=${encodeURIComponent(invite.email)}`}
                className={primaryBtn}
              >
                Iniciar sesión para unirme
              </Link>
              <p className="text-center text-[13px] text-muted-foreground">Ya tienes una cuenta con este email.</p>
            </>
          ) : (
            <>
              <Link href={`/register?invite=${invite.token}`} className={primaryBtn}>Crear cuenta</Link>
              <Link
                href={`/login?callbackUrl=${encodeURIComponent(invitePath)}&email=${encodeURIComponent(invite.email)}`}
                className={outlineBtn}
              >
                Ya tengo cuenta, iniciar sesión
              </Link>
            </>
          )}
        </div>
      )}
    </div>
  );
}

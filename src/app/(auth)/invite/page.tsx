import Link from "next/link";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { findInviteByToken, isInviteExpired, normalizeEmail } from "@/features/auth/server/invites";
import { AcceptInviteButton, SignOutToSwitchButton } from "@/features/auth/components/invite-actions";

export const metadata = { title: "Invitación - NotiCRM" };

const ROLE_LABELS: Record<string, string> = {
  OWNER: "propietario",
  ADMIN: "administrador",
  MANAGER: "manager",
  MEMBER: "miembro",
  READ_ONLY: "solo lectura",
};

const primaryBtn =
  "inline-flex h-9 w-full items-center justify-center rounded-md bg-[#2f6bff] px-4 text-sm font-medium text-white hover:bg-[#1a55e8]";
const outlineBtn =
  "inline-flex h-9 w-full items-center justify-center rounded-md border border-border px-4 text-sm font-medium hover:bg-muted";

function Message({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex w-full flex-col justify-center space-y-6 text-center">
      <div className="flex flex-col space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <div className="text-sm text-muted-foreground">{children}</div>
      </div>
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
      <Message title="Invitación no válida">
        <p>El enlace de invitación no existe o ha sido cancelado. Pide a quien te invitó que te envíe uno nuevo.</p>
        <div className="mt-6">
          <Link href={sessionUser ? "/onboarding" : "/login"} className={primaryBtn}>
            {sessionUser ? "Ir a mi espacio de trabajo" : "Iniciar sesión"}
          </Link>
        </div>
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
      <Message title="Invitación ya utilizada">
        <p>Esta invitación a <span className="font-medium text-foreground">{invite.tenant.name}</span> ya se ha aceptado.</p>
        <div className="mt-6">
          {member ? (
            <Link href={`/${invite.tenant.slug}/home`} className={primaryBtn}>Ir a {invite.tenant.name}</Link>
          ) : (
            <Link href={`/login?email=${encodeURIComponent(invite.email)}`} className={primaryBtn}>Iniciar sesión</Link>
          )}
        </div>
      </Message>
    );
  }

  if (isInviteExpired(invite)) {
    return (
      <Message title="Invitación caducada">
        <p>
          La invitación a <span className="font-medium text-foreground">{invite.tenant.name}</span> ha caducado.
          Pide a {invite.inviter.name || invite.inviter.email || "un administrador"} que te la reenvíe.
        </p>
      </Message>
    );
  }

  const inviterName = invite.inviter.name || invite.inviter.email || "Un compañero";
  const invitePath = `/invite?token=${invite.token}`;
  const existingAccount = !sessionUser
    ? await prisma.user.findFirst({ where: { email: { equals: invite.email, mode: "insensitive" } }, select: { id: true } })
    : null;

  return (
    <div className="flex w-full flex-col justify-center space-y-6">
      <div className="flex flex-col items-center space-y-3 text-center">
        {invite.tenant.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={invite.tenant.logoUrl} alt="" className="h-12 w-12 rounded-lg border border-border/60 object-cover" />
        ) : (
          <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-[#2f6bff]/10 text-lg font-semibold text-[#2f6bff]">
            {invite.tenant.name.charAt(0).toUpperCase()}
          </div>
        )}
        <h1 className="text-2xl font-semibold tracking-tight">Únete a {invite.tenant.name}</h1>
        <p className="text-sm text-muted-foreground">
          <span className="font-medium text-foreground">{inviterName}</span> te ha invitado a unirte como{" "}
          {ROLE_LABELS[invite.role] ?? "miembro"}.
        </p>
      </div>

      <div className="rounded-lg border border-border/60 bg-muted/20 px-3 py-2.5 text-center text-[13px] text-muted-foreground">
        Invitación para <span className="font-medium text-foreground">{invite.email}</span>
      </div>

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

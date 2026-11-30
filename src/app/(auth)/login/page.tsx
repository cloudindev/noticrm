import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { LoginForm } from "@/features/auth/components/form-login";
import { AuthHeader, AuthSwitch, authLinkClass } from "@/features/auth/components/auth-ui";
import { safeCallbackPath } from "@/features/auth/server/app-url";
import { getHomePathForUser } from "@/features/auth/server/home-path";

export const metadata = { title: "Iniciar sesión - NotiCRM" };

function first(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v;
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const sp = await searchParams;
  const callbackUrl = safeCallbackPath(first(sp.callbackUrl));

  const session = await auth();
  if (session?.user?.id) {
    const home = await getHomePathForUser(session.user.id);
    // `home` is null when the JWT points at a deleted user: let them sign in again.
    if (home) redirect(callbackUrl ?? home);
  }

  const registerHref = callbackUrl ? `/register?callbackUrl=${encodeURIComponent(callbackUrl)}` : "/register";

  return (
    <div className="flex flex-col gap-7">
      <AuthHeader title="Bienvenido de nuevo" description="Inicia sesión en tu espacio de trabajo de NotiCRM." />

      <LoginForm
        callbackUrl={callbackUrl}
        defaultEmail={first(sp.email) ?? ""}
        notice={first(sp.reset) ? "reset" : first(sp.registered) ? "registered" : null}
        errorCode={first(sp.error) ?? null}
      />

      <AuthSwitch>
        ¿Aún no tienes cuenta?{" "}
        <Link href={registerHref} className={authLinkClass}>
          Pruébalo gratis 14 días
        </Link>
      </AuthSwitch>
    </div>
  );
}

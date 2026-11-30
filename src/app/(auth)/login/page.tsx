import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { LoginForm } from "@/features/auth/components/form-login";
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
    <div className="flex w-full flex-col justify-center space-y-6">
      <div className="flex flex-col space-y-2 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">Bienvenido de nuevo</h1>
        <p className="text-sm text-muted-foreground">Introduce tus credenciales para continuar</p>
      </div>

      <div className="grid gap-6">
        <LoginForm
          callbackUrl={callbackUrl}
          defaultEmail={first(sp.email) ?? ""}
          notice={first(sp.reset) ? "reset" : first(sp.registered) ? "registered" : null}
          errorCode={first(sp.error) ?? null}
        />
      </div>

      <p className="px-8 text-center text-sm text-muted-foreground">
        ¿No tienes una cuenta?{" "}
        <Link href={registerHref} className="underline underline-offset-4 hover:text-primary">
          Regístrate gratis
        </Link>
      </p>
    </div>
  );
}

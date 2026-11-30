"use client";

import React, { useState } from "react";
import { signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Loader2, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AuthHeader, authPrimaryButtonClass, authSecondaryButtonClass } from "@/features/auth/components/auth-ui";

export default function SignoutPage() {
  const router = useRouter();
  const [isSigningOut, setIsSigningOut] = useState(false);

  const handleSignout = async () => {
    setIsSigningOut(true);
    // next-auth signOut handles the API POST and local storage clearing securely.
    await signOut({ callbackUrl: "/login" });
  };

  return (
    <div className="flex flex-col gap-7">
      <AuthHeader
        icon={<LogOut />}
        title="Cerrar sesión"
        description="¿Seguro que quieres cerrar sesión? Podrás volver a entrar cuando quieras con tu email y contraseña."
      />
      <div className="flex flex-col gap-3">
        <Button onClick={handleSignout} disabled={isSigningOut} className={authPrimaryButtonClass}>
          {isSigningOut && <Loader2 className="size-4 animate-spin" aria-hidden />}
          {isSigningOut ? "Cerrando sesión…" : "Cerrar sesión"}
        </Button>
        <Button variant="outline" onClick={() => router.back()} disabled={isSigningOut} className={authSecondaryButtonClass}>
          Cancelar
        </Button>
      </div>
    </div>
  );
}

"use client";

import React, { useState } from "react";
import { signOut } from "next-auth/react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { acceptInviteAction } from "../actions";
import { AuthAlert, authPrimaryButtonClass, authSecondaryButtonClass } from "./auth-ui";

export function AcceptInviteButton({ token }: { token: string }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function accept() {
    setLoading(true);
    setError(null);
    try {
      const res = await acceptInviteAction(token);
      if ("error" in res) {
        setError(res.error);
        setLoading(false);
        return;
      }
      window.location.assign(res.redirectTo);
    } catch {
      setError("No se pudo aceptar la invitación. Inténtalo de nuevo.");
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {error && <AuthAlert variant="error">{error}</AuthAlert>}
      <Button onClick={accept} disabled={loading} className={authPrimaryButtonClass}>
        {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
        {loading ? "Uniéndote…" : "Aceptar invitación"}
      </Button>
    </div>
  );
}

export function SignOutToSwitchButton({ callbackUrl }: { callbackUrl: string }) {
  const [loading, setLoading] = useState(false);
  return (
    <Button
      variant="outline"
      className={authSecondaryButtonClass}
      disabled={loading}
      onClick={async () => {
        setLoading(true);
        await signOut({ callbackUrl });
      }}
    >
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
      Cerrar sesión y cambiar de cuenta
    </Button>
  );
}

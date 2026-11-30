"use client";

import React, { useState } from "react";
import { signOut } from "next-auth/react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { acceptInviteAction } from "../actions";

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
      {error && (
        <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-[13px] text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </div>
      )}
      <Button onClick={accept} disabled={loading} className="w-full bg-[#2f6bff] text-white hover:bg-[#1a55e8]">
        {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        Unirme
      </Button>
    </div>
  );
}

export function SignOutToSwitchButton({ callbackUrl }: { callbackUrl: string }) {
  const [loading, setLoading] = useState(false);
  return (
    <Button
      variant="outline"
      className="w-full"
      disabled={loading}
      onClick={async () => {
        setLoading(true);
        await signOut({ callbackUrl });
      }}
    >
      {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
      Cerrar sesión
    </Button>
  );
}

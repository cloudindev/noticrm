"use client";

import React, { useEffect, useRef, useState } from "react";
// "pure": Stripe.js is only downloaded when a checkout is actually opened, not on import.
import { loadStripe } from "@stripe/stripe-js/pure";
import type { Stripe } from "@stripe/stripe-js";
import { EmbeddedCheckout, EmbeddedCheckoutProvider } from "@stripe/react-stripe-js";
import { AlertTriangle, ExternalLink, Lock, RotateCw } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

/**
 * Stripe Embedded Checkout inside a NotiCRM modal (the customer never leaves the app).
 * Used for NotiCRM's own subscription (NotiCRM's Stripe account) and for DocuFirma's
 * plan/packs (DocuFirma's Stripe account): each session brings its own publishable key.
 */

/** One Stripe.js instance per publishable key (NotiCRM and DocuFirma use different accounts). */
const stripeByKey = new Map<string, Promise<Stripe | null>>();

function stripeFor(publishableKey: string) {
  let p = stripeByKey.get(publishableKey);
  if (!p) {
    p = loadStripe(publishableKey, { locale: "es" });
    // A failed download (offline, blocked) must be retryable.
    p.catch(() => stripeByKey.delete(publishableKey));
    stripeByKey.set(publishableKey, p);
  }
  return p;
}

/** Without a Stripe iframe after this long, show the error state instead of an endless skeleton. */
const LOAD_TIMEOUT_MS = 20_000;

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clientSecret: string | null;
  publishableKey: string | null;
  title: string;
  description?: string;
  /** Payment finished inside the modal (Stripe `onComplete`). The caller closes the modal. */
  onComplete: () => void;
  /** Hosted payment page, offered in a new tab only when the embedded form can't load. */
  fallbackUrl?: string | null;
};

export function EmbeddedCheckoutDialog({ open, onOpenChange, clientSecret, publishableKey, title, description, onComplete, fallbackUrl }: Props) {
  const [attempt, setAttempt] = useState(0);
  return (
    // No dismissal on backdrop clicks: a stray click must not throw away a half-filled payment.
    <Dialog open={open} onOpenChange={onOpenChange} disablePointerDismissal>
      <DialogContent className="flex max-h-[calc(100dvh-1rem)] max-w-[calc(100%-1rem)] flex-col gap-0 overflow-hidden p-0 sm:max-h-[calc(100dvh-4rem)] sm:max-w-[560px]">
        <DialogHeader className="shrink-0 gap-1 border-b border-border/60 px-4 py-3 pr-12">
          <DialogTitle className="text-[15px] font-semibold">{title}</DialogTitle>
          <DialogDescription className="flex items-center gap-1.5 text-[12px]">
            <Lock size={12} className="shrink-0" /> {description ?? "Pago seguro procesado por Stripe. NotiCRM no ve ni guarda los datos de tu tarjeta."}
          </DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {/* Mounted only while open: Stripe allows a single embedded checkout at a time. */}
          {open && clientSecret && publishableKey && (
            <CheckoutFrame
              key={`${clientSecret}:${attempt}`}
              clientSecret={clientSecret}
              publishableKey={publishableKey}
              onComplete={onComplete}
              fallbackUrl={fallbackUrl ?? null}
              onRetry={() => setAttempt((n) => n + 1)}
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function CheckoutFrame({
  clientSecret,
  publishableKey,
  onComplete,
  fallbackUrl,
  onRetry,
}: {
  clientSecret: string;
  publishableKey: string;
  onComplete: () => void;
  fallbackUrl: string | null;
  onRetry: () => void;
}) {
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [stripePromise] = useState(() => stripeFor(publishableKey));
  const containerRef = useRef<HTMLDivElement>(null);

  // EmbeddedCheckoutProvider's options can't change after mount: keep them stable and call the latest onComplete.
  const onCompleteRef = useRef(onComplete);
  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);
  const [options] = useState(() => ({ clientSecret, onComplete: () => onCompleteRef.current() }));

  useEffect(() => {
    let alive = true;
    stripePromise.then(
      (s) => alive && !s && setStatus("error"),
      () => alive && setStatus("error")
    );

    // Ready once Stripe's iframe has loaded; until then a skeleton keeps the modal from jumping.
    const el = containerRef.current;
    const onLoad = () => alive && setStatus((s) => (s === "loading" ? "ready" : s));
    let frame: HTMLIFrameElement | null = null;
    const attach = () => {
      const f = el?.querySelector("iframe") ?? null;
      if (!f || f === frame) return;
      frame = f;
      f.addEventListener("load", onLoad);
    };
    const observer = new MutationObserver(attach);
    if (el) observer.observe(el, { childList: true, subtree: true });

    // EmbeddedCheckoutProvider doesn't surface init failures (expired/invalid session, wrong key):
    // Stripe.js rejects with an IntegrationError nobody awaits. Show the error state right away instead.
    const onRejection = (e: PromiseRejectionEvent) => {
      const reason = e.reason as { name?: string } | null;
      if (!alive || reason?.name !== "IntegrationError") return;
      e.preventDefault();
      console.warn("[checkout] Stripe embedded checkout could not start:", e.reason);
      setStatus((s) => (s === "loading" ? "error" : s));
    };
    window.addEventListener("unhandledrejection", onRejection);

    const timer = setTimeout(() => alive && setStatus((s) => (s === "loading" ? "error" : s)), LOAD_TIMEOUT_MS);
    return () => {
      alive = false;
      window.removeEventListener("unhandledrejection", onRejection);
      observer.disconnect();
      frame?.removeEventListener("load", onLoad);
      clearTimeout(timer);
    };
  }, [stripePromise]);

  if (status === "error") {
    return (
      <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400">
          <AlertTriangle size={18} />
        </span>
        <div>
          <p className="text-[14px] font-semibold">No se pudo cargar el formulario de pago</p>
          <p className="mx-auto mt-1 max-w-sm text-[13px] text-muted-foreground">
            Revisa tu conexión o desactiva temporalmente los bloqueadores de contenido para este sitio. No se ha realizado ningún cargo.
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          <Button variant="outline" size="sm" className="gap-1.5" onClick={onRetry}>
            <RotateCw size={14} /> Reintentar
          </Button>
          {fallbackUrl && (
            <a
              href={fallbackUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(buttonVariants({ size: "sm" }), "gap-1.5 bg-[#2f6bff] text-white hover:bg-[#2f6bff]/90")}
            >
              Abrir pago en una pestaña nueva <ExternalLink size={13} />
            </a>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="relative">
      {status === "loading" && <CheckoutSkeleton />}
      {/* Stripe's form is always light: give it a white surface so it reads as a card in dark mode too. */}
      <div ref={containerRef} className={cn("bg-white", status === "loading" && "pointer-events-none absolute inset-x-0 top-0 h-0 overflow-hidden opacity-0")}>
        <EmbeddedCheckoutProvider stripe={stripePromise} options={options}>
          <EmbeddedCheckout />
        </EmbeddedCheckoutProvider>
      </div>
    </div>
  );
}

function CheckoutSkeleton() {
  const bar = "animate-pulse rounded-md bg-muted";
  return (
    <div aria-busy="true" aria-label="Cargando el formulario de pago" className="space-y-5 p-5">
      <div className="space-y-2">
        <div className={cn(bar, "h-3 w-24")} />
        <div className={cn(bar, "h-7 w-40")} />
        <div className={cn(bar, "h-3 w-56")} />
      </div>
      <div className="space-y-2">
        <div className={cn(bar, "h-3 w-20")} />
        <div className={cn(bar, "h-10 w-full")} />
      </div>
      <div className="space-y-2">
        <div className={cn(bar, "h-3 w-28")} />
        <div className={cn(bar, "h-10 w-full")} />
        <div className="grid grid-cols-2 gap-2">
          <div className={cn(bar, "h-10")} />
          <div className={cn(bar, "h-10")} />
        </div>
      </div>
      <div className={cn(bar, "h-11 w-full")} />
      <p className="text-center text-[12px] text-muted-foreground">Cargando el pago seguro…</p>
    </div>
  );
}

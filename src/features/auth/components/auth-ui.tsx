import React from "react";
import Link from "next/link";
import { CircleAlert, CircleCheck, Info } from "lucide-react";
import { cn } from "@/lib/utils";

/* Shared building blocks for the auth screens (server- and client-safe: no hooks). */

/** Brand mark + wordmark. */
export function NotiLogo({
  className,
  onClick,
}: {
  className?: string;
  onClick?: React.MouseEventHandler<HTMLAnchorElement>;
}) {
  return (
    <Link
      href="/"
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-2 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-[#2f6bff]/30",
        className
      )}
    >
      <span
        aria-hidden
        className="flex size-7 items-center justify-center rounded-[7px] bg-foreground font-mono text-[11px] font-bold tracking-tight text-background"
      >
        N/
      </span>
      <span className="text-[15px] font-semibold tracking-[-0.01em]">NotiCRM</span>
    </Link>
  );
}

export function AuthHeader({
  title,
  description,
  icon,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      {icon && (
        <div className="mb-2 flex size-10 items-center justify-center rounded-[10px] border border-border bg-card text-foreground shadow-xs [&_svg]:size-[18px]">
          {icon}
        </div>
      )}
      <h1 className="text-[24px] leading-[1.2] font-semibold tracking-[-0.022em] text-foreground sm:text-[26px]">{title}</h1>
      {description && <div className="text-[14px] leading-relaxed text-muted-foreground">{description}</div>}
    </div>
  );
}

const ALERT_STYLES = {
  error:
    "border-red-200 bg-red-50 text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200 [&>svg]:text-red-600 dark:[&>svg]:text-red-400",
  success:
    "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200 [&>svg]:text-emerald-600 dark:[&>svg]:text-emerald-400",
  warning:
    "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200 [&>svg]:text-amber-600 dark:[&>svg]:text-amber-400",
  info: "border-border bg-muted/50 text-foreground [&>svg]:text-muted-foreground",
} as const;

export function AuthAlert({
  variant = "error",
  children,
  className,
}: {
  variant?: keyof typeof ALERT_STYLES;
  children: React.ReactNode;
  className?: string;
}) {
  const Icon = variant === "error" || variant === "warning" ? CircleAlert : variant === "success" ? CircleCheck : Info;
  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-2.5 rounded-lg border px-3 py-2.5 text-[13px] leading-[1.45]",
        ALERT_STYLES[variant],
        className
      )}
    >
      <Icon className="mt-px size-4 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

/** Small footer line under a form ("¿No tienes cuenta? Regístrate"). */
export function AuthSwitch({ children }: { children: React.ReactNode }) {
  return <p className="text-[13px] text-muted-foreground">{children}</p>;
}

export const authLinkClass =
  "font-medium text-[#2f6bff] underline-offset-4 outline-none hover:underline focus-visible:underline dark:text-[#6f9bff]";

/** Input sizing shared by every auth field (taller than the dense in-app inputs). */
export const authInputClass =
  "h-10 rounded-lg bg-background px-3 text-base shadow-xs focus-visible:border-[#2f6bff] focus-visible:ring-[#2f6bff]/20 sm:text-[14px] md:text-[14px] dark:bg-input/30";

export const authLabelClass = "text-[13px] font-medium text-foreground";

export const authPrimaryButtonClass =
  "h-10 w-full gap-2 rounded-lg bg-[#2f6bff] text-[14px] font-medium text-white shadow-[0_1px_2px_rgb(16_24_40/0.08),inset_0_1px_0_rgb(255_255_255/0.12)] hover:bg-[#1f5af0] focus-visible:border-[#2f6bff] focus-visible:ring-[#2f6bff]/30 disabled:opacity-70 [a]:hover:bg-[#1f5af0]";

export const authSecondaryButtonClass =
  "h-10 w-full gap-2 rounded-lg text-[14px] font-medium shadow-xs";

/** Same look as authPrimaryButtonClass for plain <Link>s (server components). */
export const authPrimaryLinkClass =
  "inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#2f6bff] px-4 text-[14px] font-medium text-white shadow-[0_1px_2px_rgb(16_24_40/0.08),inset_0_1px_0_rgb(255_255_255/0.12)] outline-none transition-colors hover:bg-[#1f5af0] focus-visible:ring-3 focus-visible:ring-[#2f6bff]/30";

export const authSecondaryLinkClass =
  "inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-border bg-background px-4 text-[14px] font-medium shadow-xs outline-none transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/40 dark:bg-input/30 dark:hover:bg-input/50";

export const fieldErrorClass = "text-[12.5px] font-normal text-destructive";

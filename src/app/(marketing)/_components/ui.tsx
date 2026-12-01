import React from "react";
import { cn } from "@/lib/utils";

/* Shared building blocks for the public landing (server components, no hooks). */

export const SITE_URL = "https://www.noticrm.com";
export const CONTACT_EMAIL = "hola@noticrm.com";

/** Brand blue (#2f6bff) for fills; the darker shade is used for small text so it keeps AA contrast. */
export const brandText = "text-[#1f5af0] dark:text-[#8eb0ff]";

const focusRing = "outline-none focus-visible:ring-3 focus-visible:ring-[#2f6bff]/35 focus-visible:ring-offset-2 focus-visible:ring-offset-background";

export const primaryLink = cn(
  "inline-flex items-center justify-center gap-2 rounded-lg bg-[#2f6bff] font-medium text-white shadow-[0_1px_2px_rgb(16_24_40/0.12),inset_0_1px_0_rgb(255_255_255/0.14)] transition-colors hover:bg-[#1f5af0]",
  focusRing
);

export const secondaryLink = cn(
  "inline-flex items-center justify-center gap-2 rounded-lg border border-border bg-background font-medium text-foreground shadow-xs transition-colors hover:bg-muted",
  focusRing
);

export const textLink = cn("rounded-sm transition-colors hover:text-foreground", focusRing);

export function Container({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("mx-auto w-full max-w-[1160px] px-4 sm:px-8", className)}>{children}</div>;
}

export function Eyebrow({ icon, children }: { icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <p className={cn("inline-flex items-center gap-1.5 text-[12.5px] font-medium [&_svg]:size-3.5", brandText)}>
      {icon}
      {children}
    </p>
  );
}

export function SectionHeading({
  id,
  eyebrow,
  icon,
  title,
  description,
  align = "left",
  className,
}: {
  id: string;
  eyebrow: string;
  icon?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  align?: "left" | "center";
  className?: string;
}) {
  return (
    <div className={cn("max-w-[640px]", align === "center" && "mx-auto text-center", className)}>
      <Eyebrow icon={icon}>{eyebrow}</Eyebrow>
      <h2
        id={id}
        className="mt-3 text-[28px] leading-[1.12] font-semibold tracking-[-0.03em] text-balance text-foreground sm:text-[36px]"
      >
        {title}
      </h2>
      {description && (
        <p className="mt-4 text-[15px] leading-relaxed text-pretty text-muted-foreground sm:text-[16px]">{description}</p>
      )}
    </div>
  );
}

/** Small square icon tile used in feature lists. */
export function IconTile({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-foreground shadow-xs [&_svg]:size-4",
        className
      )}
    >
      {children}
    </span>
  );
}

/** Mock app window frame (decorative). */
export function WindowFrame({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-xl border border-border bg-background shadow-[0_24px_48px_-16px_rgb(16_24_40/0.16),0_4px_12px_-4px_rgb(16_24_40/0.06)] dark:shadow-[0_24px_48px_-12px_rgb(0_0_0/0.6)]",
        className
      )}
    >
      {children}
    </div>
  );
}

export function Avatar({ initials, tone, className }: { initials: string; tone: string; className?: string }) {
  return (
    <span
      className={cn(
        "flex size-5 shrink-0 items-center justify-center rounded-full text-[8px] font-semibold text-white ring-2 ring-background",
        tone,
        className
      )}
    >
      {initials}
    </span>
  );
}

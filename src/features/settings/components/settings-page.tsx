import React from "react";

/** Shared frame for settings pages: sticky title bar + centred content column. */
export function SettingsPage({
  icon,
  title,
  description,
  children,
  wide,
}: {
  icon: React.ReactNode;
  title: string;
  description?: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <div className="flex flex-col min-h-full w-full">
      <div className="hidden md:flex h-14 items-center px-6 border-b border-border/40 gap-2 shrink-0 bg-background z-10 sticky top-0">
        <span className="text-muted-foreground">{icon}</span>
        <span className="text-sm font-semibold">{title}</span>
      </div>
      <div className={`mx-auto w-full ${wide ? "max-w-[1000px]" : "max-w-3xl"} py-8 md:py-10 px-4 sm:px-8`}>
        <div className="mb-8">
          <h1 className="text-2xl font-semibold mb-1">{title}</h1>
          {description && <p className="text-sm text-muted-foreground">{description}</p>}
        </div>
        {children}
      </div>
    </div>
  );
}

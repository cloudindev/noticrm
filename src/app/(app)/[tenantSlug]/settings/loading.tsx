/** Keeps the settings sidebar in place while a settings page renders. */
export default function SettingsLoading() {
  return (
    <div className="flex h-full flex-col" aria-busy="true" aria-label="Cargando">
      <div className="flex h-14 shrink-0 items-center gap-2.5 border-b border-border/60 px-6">
        <div className="h-4 w-4 rounded bg-muted animate-pulse" />
        <div className="h-4 w-28 rounded bg-muted animate-pulse" />
      </div>
      <div className="mx-auto w-full max-w-3xl space-y-4 px-6 py-10">
        <div className="h-7 w-48 rounded bg-muted animate-pulse" />
        <div className="h-4 w-80 rounded bg-muted/60 animate-pulse" />
        <div className="mt-6 h-40 rounded-xl border border-border/50 bg-muted/30 animate-pulse" />
        <div className="h-28 rounded-xl border border-border/50 bg-muted/20 animate-pulse" />
      </div>
    </div>
  );
}

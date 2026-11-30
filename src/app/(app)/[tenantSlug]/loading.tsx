/**
 * Instant navigation shell: Next prefetches this for every dynamic workspace route, so clicking a
 * link swaps the content area immediately while the server renders the real page.
 */
export default function WorkspaceLoading() {
  return (
    <div className="flex h-full flex-col" aria-busy="true" aria-label="Cargando">
      <div className="flex h-12 shrink-0 items-center gap-2.5 border-b border-border/60 px-6">
        <div className="h-6 w-6 rounded-md bg-muted animate-pulse" />
        <div className="h-4 w-32 rounded bg-muted animate-pulse" />
        <div className="ml-auto flex gap-2">
          <div className="h-7 w-20 rounded-md bg-muted/70 animate-pulse" />
          <div className="h-7 w-28 rounded-md bg-muted animate-pulse" />
        </div>
      </div>
      <div className="flex items-center gap-2 border-b border-border/40 px-6 py-2.5">
        <div className="h-8 w-64 rounded-md bg-muted/60 animate-pulse" />
        <div className="h-8 w-20 rounded-md bg-muted/50 animate-pulse" />
      </div>
      <div className="flex-1 overflow-hidden">
        {Array.from({ length: 12 }).map((_, i) => (
          <div key={i} className="flex h-10 items-center gap-4 border-b border-border/30 px-6">
            <div className="h-5 w-5 shrink-0 rounded-[5px] bg-muted animate-pulse" />
            <div className="h-3.5 rounded bg-muted animate-pulse" style={{ width: `${140 + ((i * 37) % 90)}px` }} />
            <div className="hidden h-3.5 rounded bg-muted/60 animate-pulse sm:block" style={{ width: `${220 + ((i * 53) % 120)}px` }} />
            <div className="hidden h-3.5 w-20 rounded bg-muted/50 animate-pulse md:block" />
            <div className="hidden h-3.5 w-24 rounded bg-muted/40 animate-pulse lg:block" />
          </div>
        ))}
      </div>
    </div>
  );
}

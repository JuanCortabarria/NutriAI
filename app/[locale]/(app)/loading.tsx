/** Content-shaped skeleton for the app shell (mirrors the Plan layout). */
export default function AppLoading() {
  return (
    <div
      className="flex flex-1 animate-pulse flex-col gap-6 px-5 py-6"
      role="status"
      aria-label="Loading"
    >
      {/* Header */}
      <div className="space-y-2">
        <div className="h-4 w-28 rounded-md bg-muted" />
        <div className="h-8 w-40 rounded-md bg-muted" />
        <div className="h-4 w-52 rounded-md bg-muted" />
      </div>

      {/* Summary tiles */}
      <div className="grid grid-cols-3 gap-2">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-[72px] rounded-2xl bg-muted" />
        ))}
      </div>

      {/* Day sections */}
      {[0, 1].map((section) => (
        <div key={section} className="space-y-2.5">
          <div className="h-4 w-32 rounded-md bg-muted" />
          {[0, 1, 2].map((card) => (
            <div key={card} className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3.5">
              <div className="size-12 shrink-0 rounded-xl bg-muted" />
              <div className="flex-1 space-y-2">
                <div className="h-3 w-16 rounded bg-muted" />
                <div className="h-4 w-3/4 rounded bg-muted" />
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

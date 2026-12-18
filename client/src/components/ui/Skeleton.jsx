export function SkeletonBlock({ className = '' }) {
  return <div aria-hidden="true" className={`animate-pulse rounded bg-border/70 ${className}`} />;
}

export function TableSkeleton({ rows = 5, columns = 5 }) {
  return (
    <div
      aria-label="Loading table"
      className="bg-surface border border-border rounded-lg shadow-card overflow-hidden"
    >
      <div className="border-b border-border bg-canvas/70 px-4 py-3 flex gap-4">
        {Array.from({ length: columns }).map((_, idx) => (
          <SkeletonBlock key={idx} className="h-3 w-24" />
        ))}
      </div>
      <div className="divide-y divide-border">
        {Array.from({ length: rows }).map((_, rowIdx) => (
          <div key={rowIdx} className="px-4 py-3.5 flex items-center gap-4">
            {Array.from({ length: columns }).map((_, colIdx) => (
              <SkeletonBlock
                key={colIdx}
                className={`h-3.5 ${colIdx === 0 ? 'w-40' : 'w-24 flex-1'}`}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

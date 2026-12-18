interface TableSkeletonProps {
  rows?: number;
  columns?: number;
}

export function TableSkeleton({ rows = 5, columns = 6 }: TableSkeletonProps) {
  return (
    <div className="divide-y divide-slate-200" aria-busy="true" aria-label="Loading data">
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <div key={rowIndex} className="flex h-12 items-center gap-4 px-4">
          {Array.from({ length: columns }).map((__, colIndex) => {
            const width =
              colIndex === 0
                ? 'w-16'
                : colIndex === 1
                  ? 'w-2/5'
                  : colIndex === columns - 1
                    ? 'ml-auto w-20'
                    : 'w-24';
            return (
              <div
                key={colIndex}
                className={`h-3.5 rounded bg-slate-100 ${width}`}
              />
            );
          })}
        </div>
      ))}
    </div>
  );
}

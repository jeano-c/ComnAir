import type { StageColumnMetric } from "./complaintMetrics";

interface ComplaintByStageCardProps {
  columns: StageColumnMetric[];
  activeCategoryFilter: string | null;
  onSelectColumn?: (col: StageColumnMetric) => void;
}

export default function ComplaintByStageCard({
  columns,
  activeCategoryFilter,
  onSelectColumn,
}: ComplaintByStageCardProps) {
  return (
    <div className="px-5 sm:px-6 py-5 flex flex-col justify-between h-full bg-white">
      {/* Header: keep View Details strictly non-redirecting */}
      <div className="flex items-center justify-between gap-2 mb-5">
        <h2 className="text-[15px] font-medium text-gray-900">
          Complaint by stage
        </h2>
        <button
          type="button"
          className="text-xs font-medium text-gray-800 hover:text-gray-900 cursor-default select-none"
        >
          View Details
        </button>
      </div>

      {/* 5-Column Vertical Accent Breakdown */}
      {columns.length === 0 ? (
        <div className="flex-1 flex items-center justify-center py-10 text-xs text-gray-400">
          No category data available for this period.
        </div>
      ) : (
        <div
          className="grid gap-3 flex-1 items-stretch"
          style={{
            gridTemplateColumns: `repeat(${Math.max(
              1,
              Math.min(columns.length, 5)
            )}, minmax(0, 1fr))`,
          }}
        >
          {columns.map((col) => {
            const isSelected =
              activeCategoryFilter !== null &&
              activeCategoryFilter === col.categoryFilterValue;

            return (
              <button
                key={col.key}
                type="button"
                onClick={() => onSelectColumn?.(col)}
                title={`${col.fullLabel}: ${col.count} (${col.percentage.toFixed(
                  2
                )}%) — click to filter table`}
                className={`group flex flex-col justify-between text-left rounded-md transition-colors cursor-pointer ${
                  isSelected ? "bg-gray-50/90" : "hover:bg-gray-50/60"
                }`}
              >
                {/* Vertical Left Colored Accent Bar + Metrics */}
                <div
                  className="pl-2.5 pr-1 flex flex-col justify-between flex-1 border-l-2 min-h-[132px]"
                  style={{ borderLeftColor: col.color }}
                >
                  <div>
                    <p className="text-xs font-normal text-gray-500 truncate">
                      {col.label}
                    </p>
                    <p className="text-[20px] font-semibold text-gray-900 mt-1 leading-tight tabular-nums">
                      {col.count}
                    </p>
                  </div>

                  <p className="text-xs font-normal text-gray-500 mt-6 tabular-nums">
                    {col.percentage.toFixed(2)}%
                  </p>
                </div>

                {/* Bottom Rounded Horizontal Bar */}
                <div
                  className={`h-1.5 w-full rounded-full mt-2.5 transition-opacity ${
                    isSelected ? "opacity-100" : "opacity-90 group-hover:opacity-100"
                  }`}
                  style={{ backgroundColor: col.color }}
                />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

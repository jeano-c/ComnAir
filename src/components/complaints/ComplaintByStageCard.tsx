import { useState, useEffect } from "react";
import { IoChevronBack, IoChevronForward } from "react-icons/io5";
import type { StageColumnMetric } from "./complaintMetrics";

interface ComplaintByStageCardProps {
  columns: StageColumnMetric[];
  activeCategoryFilter: string | null;
  focusCategoryName?: string | null;
  onFocusCategoryHandled?: () => void;
  onSelectColumn?: (col: StageColumnMetric) => void;
}

const PAGE_SIZE = 5;

export default function ComplaintByStageCard({
  columns,
  activeCategoryFilter,
  focusCategoryName,
  onFocusCategoryHandled,
  onSelectColumn,
}: ComplaintByStageCardProps) {
  const [pageIndex, setPageIndex] = useState(0);

  const totalPages = Math.max(1, Math.ceil(columns.length / PAGE_SIZE));
  const safePage = Math.min(pageIndex, totalPages - 1);

  // Clamp page index cleanly if categories are deleted
  useEffect(() => {
    if (pageIndex > totalPages - 1) {
      setPageIndex(Math.max(0, totalPages - 1));
    }
  }, [pageIndex, totalPages]);

  // Auto-sync page when user filters a category from Complaint Categories
  useEffect(() => {
    if (!activeCategoryFilter) return;
    const targetLower = activeCategoryFilter.toLowerCase();
    const idx = columns.findIndex(
      (col) => col.categoryFilterValue?.toLowerCase() === targetLower
    );
    if (idx >= 0) {
      const targetPage = Math.floor(idx / PAGE_SIZE);
      setPageIndex(targetPage);
    }
  }, [activeCategoryFilter, columns]);

  // Auto-jump to a newly created category so the admin sees immediate confirmation
  useEffect(() => {
    if (!focusCategoryName) return;
    const targetLower = focusCategoryName.toLowerCase();
    const idx = columns.findIndex(
      (col) => col.categoryFilterValue?.toLowerCase() === targetLower
    );
    if (idx >= 0) {
      setPageIndex(Math.floor(idx / PAGE_SIZE));
      onFocusCategoryHandled?.();
    }
  }, [focusCategoryName, columns, onFocusCategoryHandled]);

  const startIdx = safePage * PAGE_SIZE;
  const visibleColumns = columns.slice(startIdx, startIdx + PAGE_SIZE);
  const endIdx = Math.min(startIdx + visibleColumns.length, columns.length);
  const hasMultiplePages = totalPages > 1;
  const gridSlotCount =
    columns.length >= PAGE_SIZE ? PAGE_SIZE : Math.max(1, columns.length);

  return (
    <div className="px-5 sm:px-6 py-5 flex flex-col justify-between h-full bg-white">
      {/* Header: keep View Details strictly non-redirecting */}
      <div className="flex items-center justify-between gap-2 mb-5">
        <h2 className="text-[15px] font-medium text-gray-900 truncate">
           Category distribution
        </h2>

        <div className="flex items-center gap-2.5 shrink-0">
          {hasMultiplePages && (
            <>
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-medium text-gray-400 tabular-nums select-none">
                  {startIdx + 1}–{endIdx} of {columns.length}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setPageIndex((p) => Math.max(0, p - 1))}
                    disabled={safePage === 0}
                    title="Previous categories"
                    aria-label="Previous categories"
                    className="w-6 h-6 rounded-md border border-gray-200 bg-white text-gray-600 hover:bg-gray-50 hover:text-gray-900 disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center transition cursor-pointer"
                  >
                    <IoChevronBack className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPageIndex((p) => Math.min(totalPages - 1, p + 1))
                    }
                    disabled={safePage >= totalPages - 1}
                    title="Next categories"
                    aria-label="Next categories"
                    className="w-6 h-6 rounded-md border border-gray-200 bg-white text-gray-600 hover:bg-gray-50 hover:text-gray-900 disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center transition cursor-pointer"
                  >
                    <IoChevronForward className="w-3 h-3" />
                  </button>
                </div>
              </div>
              <span className="w-px h-3.5 bg-gray-200" aria-hidden="true" />
            </>
          )}

       
        </div>
      </div>

      {/* 5-Column Vertical Accent Breakdown */}
      {columns.length === 0 ? (
        <div className="flex-1 flex items-center justify-center py-10 text-xs text-gray-400">
          No category data available for this period.
        </div>
      ) : (
        <div className="flex flex-col flex-1 justify-between">
          <div
            className="grid gap-3 flex-1 items-stretch"
            style={{
              gridTemplateColumns: `repeat(${gridSlotCount}, minmax(0, 1fr))`,
            }}
          >
            {visibleColumns.map((col) => {
              const isSelected =
                activeCategoryFilter !== null &&
                col.categoryFilterValue !== null &&
                activeCategoryFilter.toLowerCase() ===
                  col.categoryFilterValue.toLowerCase();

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
                      isSelected
                        ? "opacity-100"
                        : "opacity-90 group-hover:opacity-100"
                    }`}
                    style={{ backgroundColor: col.color }}
                  />
                </button>
              );
            })}
          </div>

          {/* Subtle Page Dots (only visible when 6+ categories exist) */}
          {hasMultiplePages && (
            <div
              className="flex items-center justify-center gap-1.5 mt-3.5"
              role="tablist"
              aria-label="Category pages"
            >
              {Array.from({ length: totalPages }, (_, idx) => {
                const isActive = idx === safePage;
                return (
                  <button
                    key={idx}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-label={`Show categories page ${idx + 1}`}
                    onClick={() => setPageIndex(idx)}
                    className={`h-1.5 rounded-full transition-all duration-200 cursor-pointer ${
                      isActive
                        ? "w-4 bg-gray-700"
                        : "w-1.5 bg-gray-300 hover:bg-gray-400"
                    }`}
                  />
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

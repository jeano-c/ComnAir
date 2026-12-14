import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router";
import {
  IoSearchOutline,
  IoChevronBack,
  IoChevronForward,
  IoClose,
} from "react-icons/io5";
import { MdFilterList } from "react-icons/md";
import { BsThreeDots } from "react-icons/bs";
import {
  formatTableDate,
  getComplaintCategoryName,
  normalizeComplaintStatus,
  type ComplaintRecord,
  type NormalizedComplaintStatus,
  type TimeframeKey,
} from "./complaintMetrics";

interface AllComplaintsTableProps {
  reports: ComplaintRecord[];
  totalAllTimeCount: number;
  timeframe: TimeframeKey;
  onSwitchToAllTime: () => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  statusFilter: NormalizedComplaintStatus | "All";
  onStatusFilterChange: (s: NormalizedComplaintStatus | "All") => void;
  categoryFilter: string | null;
  categoryFilterLabel?: string | null;
  availableCategories: string[];
  onCategoryFilterChange: (cat: string | null) => void;
  onClearAllFilters: () => void;
  onExportCsv: () => void;
}

const ITEMS_PER_PAGE = 8;

const STATUS_BADGE_STYLES: Record<NormalizedComplaintStatus, string> = {
  Resolved: "bg-[#E9F9EF] text-[#22A748]",
  "In Review": "bg-amber-50 text-amber-600",
  New: "bg-gray-100 text-gray-600",
};

function getPageNumbers(current: number, total: number): number[] {
  if (total <= 5) return Array.from({ length: total }, (_, i) => i + 1);
  if (current <= 3) return [1, 2, 3, 4, 5];
  if (current >= total - 2)
    return [total - 4, total - 3, total - 2, total - 1, total];
  return [current - 2, current - 1, current, current + 1, current + 2];
}

function getInitials(email?: string, name?: string): string {
  const source = (name || email || "?").trim();
  if (!source) return "?";
  if (name && name.trim().includes(" ")) {
    const parts = name.trim().split(/\s+/);
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export default function AllComplaintsTable({
  reports,
  totalAllTimeCount,
  timeframe,
  onSwitchToAllTime,
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  categoryFilter,
  categoryFilterLabel,
  availableCategories,
  onCategoryFilterChange,
  onClearAllFilters,
  onExportCsv,
}: AllComplaintsTableProps) {
  const navigate = useNavigate();

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const filterRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLDivElement>(null);

  // Reset pagination whenever filters/data change
  useEffect(() => {
    setCurrentPage(1);
  }, [reports.length, searchQuery, statusFilter, categoryFilter, timeframe]);

  useEffect(() => {
    if (isSearchOpen) {
      searchInputRef.current?.focus();
    }
  }, [isSearchOpen]);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      const target = e.target as Node;
      if (filterRef.current && !filterRef.current.contains(target)) {
        setIsFilterOpen(false);
      }
      if (moreRef.current && !moreRef.current.contains(target)) {
        setIsMoreOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const totalPages = Math.max(1, Math.ceil(reports.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRows = reports.slice(
    (safePage - 1) * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE
  );

  const hasActiveFilters =
    statusFilter !== "All" ||
    categoryFilter !== null ||
    searchQuery.trim().length > 0;

  return (
    <div className="bg-white">
      {/* Section Header Bar */}
      <div className="px-6 sm:px-8 py-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="text-[15px] font-semibold text-gray-900">
            All Complaints
          </h2>

          {/* Active Cross-Filter Chips */}
          {statusFilter !== "All" && (
            <button
              type="button"
              onClick={() => onStatusFilterChange("All")}
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-[#1F8F22] text-[11px] font-medium hover:bg-emerald-100 transition cursor-pointer"
            >
              <span>Status: {statusFilter}</span>
              <IoClose className="w-3 h-3" />
            </button>
          )}

          {categoryFilter !== null && (
            <button
              type="button"
              onClick={() => onCategoryFilterChange(null)}
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-700 text-[11px] font-medium hover:bg-gray-200 transition cursor-pointer"
            >
              <span>Category: {categoryFilterLabel || categoryFilter}</span>
              <IoClose className="w-3 h-3" />
            </button>
          )}
        </div>

        {/* Right Controls: Search · Filter · More */}
        <div className="flex items-center gap-1.5">
          {isSearchOpen && (
            <div className="relative flex items-center mr-1">
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search email, category..."
                className="w-44 sm:w-56 pl-3 pr-7 py-1.5 text-xs rounded-lg border border-gray-200 bg-gray-50/70 text-gray-800 placeholder-gray-400 focus:outline-none focus:bg-white focus:border-[#2BC155] focus:ring-2 focus:ring-[#2BC155]/20 transition"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange("")}
                  className="absolute right-2 text-gray-400 hover:text-gray-600 cursor-pointer"
                  aria-label="Clear search"
                >
                  <IoClose className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          {/* Search Icon */}
          <button
            type="button"
            onClick={() => setIsSearchOpen((prev) => !prev)}
            title="Search complaints"
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition cursor-pointer ${
              isSearchOpen || searchQuery
                ? "bg-gray-100 text-gray-900"
                : "text-gray-500 hover:text-gray-900 hover:bg-gray-100"
            }`}
          >
            <IoSearchOutline className="w-4 h-4" />
          </button>

          {/* Filter Icon + Popover */}
          <div className="relative" ref={filterRef}>
            <button
              type="button"
              onClick={() => setIsFilterOpen((prev) => !prev)}
              title="Filter complaints"
              className={`w-8 h-8 rounded-lg flex items-center justify-center transition cursor-pointer relative ${
                isFilterOpen || statusFilter !== "All" || categoryFilter !== null
                  ? "bg-gray-100 text-gray-900"
                  : "text-gray-500 hover:text-gray-900 hover:bg-gray-100"
              }`}
            >
              <MdFilterList className="w-[18px] h-[18px]" />
              {(statusFilter !== "All" || categoryFilter !== null) && (
                <span className="w-1.5 h-1.5 rounded-full bg-[#2BC155] absolute top-1.5 right-1.5" />
              )}
            </button>

            {isFilterOpen && (
              <div className="absolute right-0 mt-1.5 w-60 bg-white rounded-xl border border-gray-200 shadow-lg p-3.5 z-30 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-gray-800">
                    Filter Complaints
                  </span>
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={() => {
                        onClearAllFilters();
                        setIsFilterOpen(false);
                      }}
                      className="text-[11px] font-medium text-[#1F8F22] hover:underline cursor-pointer"
                    >
                      Reset
                    </button>
                  )}
                </div>

                {/* Status Filter */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-medium text-gray-500 block">
                    Status
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(["All", "New", "In Review", "Resolved"] as const).map(
                      (st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => onStatusFilterChange(st)}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition cursor-pointer ${
                            statusFilter === st
                              ? "bg-[#E9F9EF] border-[#2BC155]/40 text-[#1F8F22]"
                              : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
                          }`}
                        >
                          {st}
                        </button>
                      )
                    )}
                  </div>
                </div>

                {/* Category Filter */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="complaints-category-filter"
                    className="text-[11px] font-medium text-gray-500 block"
                  >
                    Category
                  </label>
                  <select
                    id="complaints-category-filter"
                    value={
                      categoryFilter && categoryFilter !== "__others__"
                        ? categoryFilter
                        : ""
                    }
                    onChange={(e) =>
                      onCategoryFilterChange(e.target.value || null)
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-gray-200 text-xs text-gray-700 bg-white focus:outline-none focus:border-[#2BC155]"
                  >
                    <option value="">All Categories</option>
                    {availableCategories.map((catName) => (
                      <option key={catName} value={catName}>
                        {catName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </div>

          {/* More (...) Icon + Menu */}
          <div className="relative" ref={moreRef}>
            <button
              type="button"
              onClick={() => setIsMoreOpen((prev) => !prev)}
              title="More table options"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-gray-500 hover:text-gray-900 hover:bg-gray-100 transition cursor-pointer"
            >
              <BsThreeDots className="w-4 h-4" />
            </button>

            {isMoreOpen && (
              <div className="absolute right-0 mt-1.5 w-44 bg-white rounded-xl border border-gray-200 shadow-lg py-1 z-30">
                <button
                  type="button"
                  onClick={() => {
                    onExportCsv();
                    setIsMoreOpen(false);
                  }}
                  disabled={reports.length === 0}
                  className="w-full px-3.5 py-2 text-left text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-40 cursor-pointer"
                >
                  Export filtered CSV
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClearAllFilters();
                    setIsMoreOpen(false);
                  }}
                  disabled={!hasActiveFilters}
                  className="w-full px-3.5 py-2 text-left text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-40 cursor-pointer"
                >
                  Clear all filters
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Table Wrapper */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[720px]">
          <thead>
            <tr className="border-b border-gray-100 text-xs font-medium text-gray-500">
              <th className="py-3 pl-6 sm:pl-8 pr-4 font-medium">Email</th>
              <th className="py-3 px-4 font-medium">Category</th>
              <th className="py-3 px-4 font-medium">Status</th>
              <th className="py-3 px-4 font-medium">Location</th>
              <th className="py-3 pl-4 pr-6 sm:pr-8 font-medium text-right">
                Date Created
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-gray-100">
            {paginatedRows.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-14 px-6 text-center">
                  <p className="text-sm font-medium text-gray-500">
                    No complaints match the current view.
                  </p>
                  <div className="mt-3 flex items-center justify-center gap-2.5 flex-wrap">
                    {timeframe !== "all" && totalAllTimeCount > 0 && (
                      <button
                        type="button"
                        onClick={onSwitchToAllTime}
                        className="px-3.5 py-1.5 rounded-lg bg-[#E9F9EF] text-[#1F8F22] text-xs font-medium hover:bg-emerald-100 transition cursor-pointer"
                      >
                        Switch to All time ({totalAllTimeCount} total)
                      </button>
                    )}
                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={onClearAllFilters}
                        className="px-3.5 py-1.5 rounded-lg border border-gray-200 text-gray-600 text-xs font-medium hover:bg-gray-50 transition cursor-pointer"
                      >
                        Clear filters
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              paginatedRows.map((item) => {
                const status = normalizeComplaintStatus(item);
                const categoryName = getComplaintCategoryName(item);
                const emailText = item.email || "Anonymous";
                const subtitle = item.reporterName || `Report #${item.id}`;
                const locationText = item.location || item.address || "—";

                return (
                  <tr
                    key={item.id}
                    onClick={() => navigate(`/reports/${item.id}`)}
                    className="hover:bg-gray-50/80 transition-colors cursor-pointer group"
                  >
                    {/* Email + Avatar + Subtitle */}
                    <td className="py-4 pl-6 sm:pl-8 pr-4">
                      <div className="flex items-center gap-3 min-w-0">
                        {item.avatarUrl ? (
                          <img
                            src={item.avatarUrl}
                            alt={emailText}
                            className="w-9 h-9 rounded-full object-cover shrink-0 border border-gray-100"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-full bg-[linear-gradient(135deg,#2BC155_0%,#146c2e_100%)] text-white flex items-center justify-center font-semibold text-xs shrink-0">
                            {getInitials(item.email, item.reporterName)}
                          </div>
                        )}

                        <div className="min-w-0">
                          <p className="text-[13px] font-medium text-gray-900 truncate group-hover:text-[#1F8F22] transition-colors">
                            {emailText}
                          </p>
                          <p className="text-xs text-gray-400 truncate mt-0.5">
                            {subtitle}
                          </p>
                        </div>
                      </div>
                    </td>

                    {/* Category */}
                    <td className="py-4 px-4 text-[13px] text-gray-600 whitespace-nowrap">
                      {categoryName}
                    </td>

                    {/* Status Pill */}
                    <td className="py-4 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-3 py-1 rounded-md text-xs font-medium ${STATUS_BADGE_STYLES[status]}`}
                      >
                        {status}
                      </span>
                    </td>

                    {/* Location */}
                    <td
                      className="py-4 px-4 text-[13px] text-gray-600 max-w-[260px]"
                      title={locationText !== "—" ? locationText : "Location not provided"}
                    >
                      <span className="line-clamp-2 leading-snug">
                        {locationText}
                      </span>
                    </td>

                    {/* Date Created */}
                    <td className="py-4 pl-4 pr-6 sm:pr-8 text-[13px] text-gray-600 text-right tabular-nums whitespace-nowrap">
                      {formatTableDate(item.createdAt)}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      {reports.length > ITEMS_PER_PAGE && (
        <div className="px-6 sm:px-8 py-4 border-t border-gray-100 flex flex-col sm:flex-row items-center justify-between gap-3">
          <span className="text-xs text-gray-500">
            Showing {(safePage - 1) * ITEMS_PER_PAGE + 1}–
            {Math.min(safePage * ITEMS_PER_PAGE, reports.length)} of{" "}
            {reports.length} complaints
          </span>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={safePage === 1}
              className="w-8 h-8 rounded-lg border border-gray-200 bg-white text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center transition cursor-pointer"
              title="Previous page"
            >
              <IoChevronBack className="w-3.5 h-3.5" />
            </button>

            {getPageNumbers(safePage, totalPages).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setCurrentPage(p)}
                className={`w-8 h-8 rounded-lg text-xs font-medium flex items-center justify-center transition cursor-pointer ${
                  safePage === p
                    ? "bg-[#2BC155] text-white"
                    : "bg-white border border-gray-200 text-gray-700 hover:bg-gray-50"
                }`}
              >
                {p}
              </button>
            ))}

            <button
              type="button"
              onClick={() =>
                setCurrentPage((p) => Math.min(totalPages, p + 1))
              }
              disabled={safePage === totalPages}
              className="w-8 h-8 rounded-lg border border-gray-200 bg-white text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center transition cursor-pointer"
              title="Next page"
            >
              <IoChevronForward className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

import { useState, useRef, useEffect } from "react";
import { FiUpload } from "react-icons/fi";
import { LuCalendar, LuChevronDown, LuPlus } from "react-icons/lu";
import { TIMEFRAME_OPTIONS, type TimeframeKey } from "./complaintMetrics";

interface ComplaintsHeaderProps {
  dateRangeLabel: string;
  timeframe: TimeframeKey;
  onTimeframeChange: (tf: TimeframeKey) => void;
  onAddCategoryClick: () => void;
  onExportClick: () => void;
  exportDisabled?: boolean;
}

export default function ComplaintsHeader({
  dateRangeLabel,
  timeframe,
  onTimeframeChange,
  onAddCategoryClick,
  onExportClick,
  exportDisabled = false,
}: ComplaintsHeaderProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const activeOption =
    TIMEFRAME_OPTIONS.find((opt) => opt.key === timeframe) ||
    TIMEFRAME_OPTIONS[1];

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setIsMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  return (
    <div className="px-6 sm:px-8 py-5 sm:py-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white">
      <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-tight text-gray-900 leading-tight">
        Complaints
      </h1>

      <div className="flex flex-wrap items-center gap-2.5">
        {/* Export Icon Button */}
        <button
          type="button"
          onClick={onExportClick}
          disabled={exportDisabled}
          title="Export filtered complaints as CSV"
          className="w-9 h-9 rounded-lg flex items-center justify-center text-gray-600 hover:text-gray-900 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
        >
          <FiUpload className="w-[17px] h-[17px]" />
        </button>

        {/* Date Range Pill */}
        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-gray-200 bg-white text-xs font-medium text-gray-600 select-none">
          <LuCalendar className="w-3.5 h-3.5 text-gray-500 shrink-0" />
          <span className="whitespace-nowrap">{dateRangeLabel}</span>
        </div>

        {/* Timeframe Dropdown */}
        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => setIsMenuOpen((prev) => !prev)}
            className="inline-flex items-center justify-between gap-2 px-3.5 py-2 rounded-lg border border-gray-200 bg-white text-xs font-medium text-gray-700 hover:bg-gray-50 transition cursor-pointer min-w-[126px]"
          >
            <span className="whitespace-nowrap">{activeOption.label}</span>
            <LuChevronDown
              className={`w-3.5 h-3.5 text-gray-500 transition-transform duration-150 ${
                isMenuOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {isMenuOpen && (
            <div className="absolute right-0 mt-1.5 w-40 bg-white rounded-xl border border-gray-200 shadow-lg py-1 z-30">
              {TIMEFRAME_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => {
                    onTimeframeChange(opt.key);
                    setIsMenuOpen(false);
                  }}
                  className={`w-full px-3.5 py-2 text-left text-xs font-medium transition cursor-pointer flex items-center justify-between ${
                    opt.key === timeframe
                      ? "bg-[#E9F9EF] text-[#1F8F22]"
                      : "text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  <span>{opt.label}</span>
                  {opt.key === timeframe && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#2BC155]" />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Primary CTA: + Add New Category */}
        <button
          type="button"
          onClick={onAddCategoryClick}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2BC155] hover:bg-[#22a847] active:scale-[0.99] text-white text-xs sm:text-[13px] font-medium transition cursor-pointer shadow-2xs"
        >
          <LuPlus className="w-4 h-4 shrink-0" />
          <span className="whitespace-nowrap">Add New Category</span>
        </button>
      </div>
    </div>
  );
}

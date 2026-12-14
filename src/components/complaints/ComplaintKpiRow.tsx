import {
  LuClipboardList,
  LuCheck,
  LuClock,
  LuTriangleAlert,
} from "react-icons/lu";
import type { KpiMetrics, NormalizedComplaintStatus } from "./complaintMetrics";

interface ComplaintKpiRowProps {
  metrics: KpiMetrics;
  activeStatusFilter: NormalizedComplaintStatus | "All";
  onStatusCardClick?: (status: NormalizedComplaintStatus | "All") => void;
}

function formatDeltaBadge(delta: number, suffix: string): string {
  if (delta > 0) return `+${delta} ${suffix}`;
  if (delta < 0) return `${delta} ${suffix}`;
  return `0 ${suffix}`;
}

export default function ComplaintKpiRow({
  metrics,
  activeStatusFilter,
  onStatusCardClick,
}: ComplaintKpiRowProps) {
  const items: Array<{
    key: NormalizedComplaintStatus | "All";
    label: string;
    value: number;
    delta: number;
    deltaSuffix: string;
    icon: React.ReactNode;
  }> = [
    {
      key: "All",
      label: "Total Complaints",
      value: metrics.total,
      delta: metrics.totalDelta,
      deltaSuffix: "comp.",
      icon: <LuClipboardList className="w-3.5 h-3.5 text-gray-500 shrink-0" />,
    },
    {
      key: "Resolved",
      label: "Resolved",
      value: metrics.resolved,
      delta: metrics.resolvedDelta,
      deltaSuffix: "complaints",
      icon: <LuCheck className="w-3.5 h-3.5 text-gray-500 shrink-0" />,
    },
    {
      key: "In Review",
      label: "In Review",
      value: metrics.inReview,
      delta: metrics.inReviewDelta,
      deltaSuffix: "complaints",
      icon: <LuClock className="w-3.5 h-3.5 text-gray-500 shrink-0" />,
    },
    {
      key: "New",
      label: "New",
      value: metrics.newCount,
      delta: metrics.newDelta,
      deltaSuffix: "complaints",
      icon: <LuTriangleAlert className="w-3.5 h-3.5 text-gray-500 shrink-0" />,
    },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-gray-200 border-b border-gray-200 bg-white">
      {items.map((item) => {
        const isSelected =
          item.key !== "All" && activeStatusFilter === item.key;
        const isNegative = item.delta < 0;

        return (
          <button
            key={item.label}
            type="button"
            onClick={() => {
              if (!onStatusCardClick) return;
              if (item.key === "All") {
                onStatusCardClick("All");
              } else {
                onStatusCardClick(
                  activeStatusFilter === item.key ? "All" : item.key
                );
              }
            }}
            className={`px-5 sm:px-6 py-5 text-left flex flex-col justify-between gap-3.5 transition-colors cursor-pointer ${
              isSelected ? "bg-emerald-50/40" : "hover:bg-gray-50/60"
            }`}
          >
            <div className="flex items-center gap-1.5 text-xs font-normal text-gray-500">
              {item.icon}
              <span className="truncate">{item.label}</span>
            </div>

            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-[30px] sm:text-[34px] font-semibold tracking-tight text-gray-900 leading-none tabular-nums">
                {item.value}
              </span>
              <span
                className={`inline-flex items-center px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap tabular-nums ${
                  isNegative
                    ? "bg-rose-50 text-rose-600"
                    : "bg-[#E9F9EF] text-[#22A748]"
                }`}
              >
                {formatDeltaBadge(item.delta, item.deltaSuffix)}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}

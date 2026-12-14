import { useState } from "react";
import { BsThreeDots } from "react-icons/bs";
import type { KpiMetrics, NormalizedComplaintStatus } from "./complaintMetrics";

interface ComplaintPassRateCardProps {
  metrics: KpiMetrics;
  activeStatusFilter: NormalizedComplaintStatus | "All";
  onLegendClick?: (status: NormalizedComplaintStatus) => void;
}

export default function ComplaintPassRateCard({
  metrics,
  activeStatusFilter,
  onLegendClick,
}: ComplaintPassRateCardProps) {
  const { total, resolved, inReview, newCount, passRate, passRateDelta } =
    metrics;

  const [hoveredStatus, setHoveredStatus] =
    useState<NormalizedComplaintStatus | null>(null);

  // SVG Donut Geometry
  const size = 144;
  const center = size / 2;
  const radius = 55;
  const strokeWidth = 10.5;
  const circumference = 2 * Math.PI * radius;

  const segments: Array<{
    key: NormalizedComplaintStatus;
    label: string;
    count: number;
    percentage: number;
    color: string;
  }> = [
    {
      key: "Resolved",
      label: "Resolved",
      count: resolved,
      percentage: total > 0 ? (resolved / total) * 100 : 0,
      color: "#2BC155",
    },
    {
      key: "In Review",
      label: "In Review",
      count: inReview,
      percentage: total > 0 ? (inReview / total) * 100 : 0,
      color: "#FACC15",
    },
    {
      key: "New",
      label: "New",
      count: newCount,
      percentage: total > 0 ? (newCount / total) * 100 : 0,
      color: "#CBD5E1",
    },
  ];

  let accumulatedFraction = 0;
  const renderedSegments =
    total > 0
      ? segments
          .filter((s) => s.count > 0)
          .map((seg) => {
            const fraction = seg.count / total;
            const dashLength = fraction * circumference;
            const dashOffset = -accumulatedFraction * circumference;
            accumulatedFraction += fraction;
            return {
              ...seg,
              dashArray: `${dashLength} ${circumference - dashLength}`,
              dashOffset,
            };
          })
      : [];

  const hoveredSegment = hoveredStatus
    ? segments.find((s) => s.key === hoveredStatus) || null
    : null;

  const deltaNegative = passRateDelta < 0;

  return (
    <div className="px-5 sm:px-6 py-5 flex flex-col justify-between h-full bg-white">
      {/* Card Header */}
      <div className="flex items-center justify-between gap-2 mb-3">
        <h2 className="text-[15px] font-medium text-gray-900">
          Complaint pass rate
        </h2>
        <button
          type="button"
          className="p-1 rounded-md text-gray-500 hover:text-gray-800 hover:bg-gray-100 transition cursor-default"
          aria-label="Pass rate options"
        >
          <BsThreeDots className="w-4 h-4" />
        </button>
      </div>

      {/* Donut Chart + Vertical Legend */}
      <div className="flex items-center justify-between sm:justify-around gap-4 my-auto py-2">
        <div
          className="relative w-[138px] h-[138px] shrink-0 flex items-center justify-center"
          onMouseLeave={() => setHoveredStatus(null)}
        >
          <svg
            viewBox={`0 0 ${size} ${size}`}
            className="w-full h-full -rotate-90"
            role="img"
            aria-label={`Complaint pass rate ${passRate.toFixed(1)}%`}
          >
            {/* Background track */}
            <circle
              cx={center}
              cy={center}
              r={radius}
              fill="none"
              stroke="#F3F4F6"
              strokeWidth={strokeWidth}
            />

            {/* Proportional slices */}
            {renderedSegments.map((seg) => {
              const isHovered = hoveredStatus === seg.key;
              const isDimmed = hoveredStatus !== null && !isHovered;
              return (
                <circle
                  key={seg.key}
                  cx={center}
                  cy={center}
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={isHovered ? strokeWidth + 2 : strokeWidth}
                  strokeDasharray={seg.dashArray}
                  strokeDashoffset={seg.dashOffset}
                  strokeLinecap="butt"
                  opacity={isDimmed ? 0.35 : 1}
                  onMouseEnter={() => setHoveredStatus(seg.key)}
                  onClick={() => onLegendClick?.(seg.key)}
                  className="transition-all duration-200 cursor-pointer"
                />
              );
            })}
          </svg>

          {/* Center Label (overall pass rate or hovered segment preview) */}
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center px-3">
            {hoveredSegment ? (
              <>
                <span className="text-[20px] font-semibold text-gray-900 leading-tight tabular-nums">
                  {hoveredSegment.percentage.toFixed(1)}%
                </span>
                <span className="text-[11px] font-medium text-gray-500 mt-0.5 truncate max-w-[92px] tabular-nums">
                  {hoveredSegment.count} {hoveredSegment.label}
                </span>
              </>
            ) : (
              <>
                <span className="text-[20px] font-semibold text-gray-900 leading-tight tabular-nums">
                  {passRate.toFixed(1)}%
                </span>
                <span
                  className={`text-[11px] font-medium mt-0.5 tabular-nums ${
                    deltaNegative ? "text-rose-500" : "text-[#22A748]"
                  }`}
                >
                  {deltaNegative ? "↓" : "↑"}{" "}
                  {Math.abs(passRateDelta).toFixed(1)}%
                </span>
              </>
            )}
          </div>
        </div>

        {/* Right-side Legend with per-status % */}
        <div
          className="flex flex-col gap-2.5 pr-1 min-w-[116px]"
          onMouseLeave={() => setHoveredStatus(null)}
        >
          {segments.map((seg) => {
            const isActive = activeStatusFilter === seg.key;
            const isHovered = hoveredStatus === seg.key;

            return (
              <button
                key={seg.key}
                type="button"
                onMouseEnter={() => setHoveredStatus(seg.key)}
                onClick={() => onLegendClick?.(seg.key)}
                title={`Filter table by ${seg.label} (${seg.count} · ${seg.percentage.toFixed(
                  1
                )}%)`}
                className={`flex items-center justify-between gap-3 text-xs text-left transition cursor-pointer ${
                  isActive || isHovered
                    ? "text-gray-900 font-semibold"
                    : "text-gray-500 hover:text-gray-800"
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: seg.color }}
                  />
                  <span className="whitespace-nowrap">{seg.label}</span>
                </span>
                <span className="text-[11px] text-gray-400 font-medium tabular-nums">
                  {Math.round(seg.percentage)}%
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

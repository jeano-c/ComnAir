export type NormalizedComplaintStatus = "Resolved" | "In Review" | "New";

export type TimeframeKey = "7d" | "30d" | "90d" | "all";

export interface TimeframeOption {
  key: TimeframeKey;
  label: string;
  days: number | null;
}

export const TIMEFRAME_OPTIONS: TimeframeOption[] = [
  { key: "7d", label: "Last 7 days", days: 7 },
  { key: "30d", label: "Last 30 days", days: 30 },
  { key: "90d", label: "Last 90 days", days: 90 },
  { key: "all", label: "All time", days: null },
];

export interface ComplaintCategoryItem {
  id: number;
  categoryType: string;
  activeReports?: number;
}

export interface ComplaintRecord {
  id: number;
  content?: string;
  title?: string;
  description?: string;
  email?: string;
  reporterName?: string;
  avatarUrl?: string;
  location?: string;
  address?: string;
  status?: string;
  resolve?: boolean | null;
  createdAt: string;
  updatedAt?: string | null;
  categoryId?: number;
  category?: {
    id: number;
    categoryType: string;
  } | null;
  categoryType?: string;
}

export interface KpiMetrics {
  total: number;
  resolved: number;
  inReview: number;
  newCount: number;
  totalDelta: number;
  resolvedDelta: number;
  inReviewDelta: number;
  newDelta: number;
  passRate: number;
  passRateDelta: number;
}

export interface StageColumnMetric {
  key: string;
  label: string;
  fullLabel: string;
  count: number;
  percentage: number;
  color: string;
  categoryFilterValue: string | null;
  includedCategoryNames: string[];
}

export interface CategoryBreakdownMetric {
  id: number | string;
  name: string;
  newCount: number;
  resolvedCount: number;
  inReviewCount: number;
  total: number;
}

// 1:1 accent palette from mockup (Dust, Waste, Vehicle, Factory, Others)
export const STAGE_BAR_COLORS = [
  "#F46482", // Coral / Rose
  "#F5C242", // Amber / Gold
  "#22D38A", // Mint / Emerald
  "#2B95C8", // Sky / Ocean Blue
  "#114B5F", // Deep Slate Teal
] as const;

export function normalizeComplaintStatus(
  report: Pick<ComplaintRecord, "status" | "resolve">
): NormalizedComplaintStatus {
  if (
    report.resolve === true ||
    report.status?.trim().toLowerCase() === "resolved" ||
    report.status?.trim().toLowerCase() === "resolve"
  ) {
    return "Resolved";
  }

  const normalized = report.status?.trim().toLowerCase() || "";
  if (normalized === "under review" || normalized === "in review") {
    return "In Review";
  }

  return "New";
}

export function getComplaintCategoryName(report: ComplaintRecord): string {
  const raw = report.category?.categoryType || report.categoryType || "";
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : "Uncategorized";
}

export function getShortStageLabel(categoryName: string): string {
  const trimmed = categoryName.trim();
  if (!trimmed) return "Others";
  // If slash-separated like "Construction/Dust", keep concise label
  if (trimmed.includes("/")) {
    const parts = trimmed.split("/").map((p) => p.trim()).filter(Boolean);
    return parts[parts.length - 1] || trimmed;
  }
  const firstWord = trimmed.split(/\s+/)[0];
  return firstWord || trimmed;
}

export function formatShortDateRange(
  timeframe: TimeframeKey,
  reports: ComplaintRecord[]
): string {
  const now = new Date();
  const formatDate = (d: Date) =>
    d.toLocaleDateString("en-US", {
      month: "short",
      day: "2-digit",
      year: "numeric",
    });

  const option = TIMEFRAME_OPTIONS.find((o) => o.key === timeframe);
  if (option?.days) {
    const start = new Date(now);
    start.setDate(now.getDate() - (option.days - 1));
    return `${formatDate(start)} - ${formatDate(now)}`;
  }

  if (reports.length === 0) {
    return `All Time - ${formatDate(now)}`;
  }

  let earliest = now.getTime();
  for (const r of reports) {
    const t = new Date(r.createdAt).getTime();
    if (!Number.isNaN(t) && t < earliest) {
      earliest = t;
    }
  }
  return `${formatDate(new Date(earliest))} - ${formatDate(now)}`;
}

export function formatTableDate(dateStr?: string): string {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "—";
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${mm}/${dd}/${yyyy}`;
}

export function partitionReportsByTimeframe(
  reports: ComplaintRecord[],
  timeframe: TimeframeKey
): { current: ComplaintRecord[]; previous: ComplaintRecord[] } {
  const option = TIMEFRAME_OPTIONS.find((o) => o.key === timeframe);
  if (!option?.days) {
    return { current: reports, previous: [] };
  }

  const nowMs = Date.now();
  const windowMs = option.days * 24 * 60 * 60 * 1000;
  const currentStartMs = nowMs - windowMs;
  const previousStartMs = currentStartMs - windowMs;

  const current: ComplaintRecord[] = [];
  const previous: ComplaintRecord[] = [];

  for (const r of reports) {
    const ts = new Date(r.createdAt).getTime();
    if (Number.isNaN(ts)) continue;
    if (ts >= currentStartMs && ts <= nowMs) {
      current.push(r);
    } else if (ts >= previousStartMs && ts < currentStartMs) {
      previous.push(r);
    }
  }

  return { current, previous };
}

function countStatuses(reports: ComplaintRecord[]) {
  let resolved = 0;
  let inReview = 0;
  let newCount = 0;

  for (const r of reports) {
    const s = normalizeComplaintStatus(r);
    if (s === "Resolved") resolved += 1;
    else if (s === "In Review") inReview += 1;
    else newCount += 1;
  }

  const total = reports.length;
  const passRate = total > 0 ? (resolved / total) * 100 : 0;

  return { total, resolved, inReview, newCount, passRate };
}

export function computeKpiMetrics(
  currentReports: ComplaintRecord[],
  previousReports: ComplaintRecord[],
  timeframe: TimeframeKey
): KpiMetrics {
  const curr = countStatuses(currentReports);
  const prev = countStatuses(previousReports);

  // For "all", show current period totals as positive inflow delta relative to 0 baseline
  if (timeframe === "all") {
    return {
      total: curr.total,
      resolved: curr.resolved,
      inReview: curr.inReview,
      newCount: curr.newCount,
      totalDelta: curr.total,
      resolvedDelta: curr.resolved,
      inReviewDelta: curr.inReview,
      newDelta: curr.newCount,
      passRate: curr.passRate,
      passRateDelta: 0,
    };
  }

  return {
    total: curr.total,
    resolved: curr.resolved,
    inReview: curr.inReview,
    newCount: curr.newCount,
    totalDelta: curr.total - prev.total,
    resolvedDelta: curr.resolved - prev.resolved,
    inReviewDelta: curr.inReview - prev.inReview,
    newDelta: curr.newCount - prev.newCount,
    passRate: curr.passRate,
    passRateDelta:
      previousReports.length > 0 ? curr.passRate - prev.passRate : 0,
  };
}

export function computeCategoryBreakdown(
  reports: ComplaintRecord[],
  categories: ComplaintCategoryItem[]
): CategoryBreakdownMetric[] {
  const map = new Map<string, CategoryBreakdownMetric>();

  // Seed with defined categories so 0-report categories still appear
  for (const cat of categories) {
    const name = cat.categoryType?.trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (!map.has(key)) {
      map.set(key, {
        id: cat.id,
        name,
        newCount: 0,
        resolvedCount: 0,
        inReviewCount: 0,
        total: 0,
      });
    }
  }

  for (const r of reports) {
    const name = getComplaintCategoryName(r);
    const key = name.toLowerCase();
    let entry = map.get(key);
    if (!entry) {
      entry = {
        id: r.category?.id ?? key,
        name,
        newCount: 0,
        resolvedCount: 0,
        inReviewCount: 0,
        total: 0,
      };
      map.set(key, entry);
    }
    const status = normalizeComplaintStatus(r);
    if (status === "Resolved") entry.resolvedCount += 1;
    else if (status === "In Review") entry.inReviewCount += 1;
    else entry.newCount += 1;
    entry.total += 1;
  }

  return Array.from(map.values()).sort((a, b) => {
    if (b.newCount !== a.newCount) return b.newCount - a.newCount;
    if (b.total !== a.total) return b.total - a.total;
    return a.name.localeCompare(b.name);
  });
}

export function computeStageColumns(
  categoryBreakdown: CategoryBreakdownMetric[],
  totalReports: number
): StageColumnMetric[] {
  if (categoryBreakdown.length === 0) {
    return [];
  }

  // Sort by total volume descending, keeping explicit "Others" last if present
  const sorted = [...categoryBreakdown].sort((a, b) => {
    const aIsOthers = a.name.toLowerCase() === "others" || a.name.toLowerCase() === "other";
    const bIsOthers = b.name.toLowerCase() === "others" || b.name.toLowerCase() === "other";
    if (aIsOthers && !bIsOthers) return 1;
    if (!aIsOthers && bIsOthers) return -1;
    if (b.total !== a.total) return b.total - a.total;
    return a.name.localeCompare(b.name);
  });

  const denom = totalReports > 0 ? totalReports : 1;

  if (sorted.length <= 5) {
    return sorted.map((cat, idx) => ({
      key: String(cat.id),
      label: getShortStageLabel(cat.name),
      fullLabel: cat.name,
      count: cat.total,
      percentage: totalReports > 0 ? (cat.total / denom) * 100 : 0,
      color: STAGE_BAR_COLORS[idx % STAGE_BAR_COLORS.length],
      categoryFilterValue: cat.name,
      includedCategoryNames: [cat.name],
    }));
  }

  const topFour = sorted.slice(0, 4);
  const rest = sorted.slice(4);
  const restCount = rest.reduce((acc, item) => acc + item.total, 0);

  const columns: StageColumnMetric[] = topFour.map((cat, idx) => ({
    key: String(cat.id),
    label: getShortStageLabel(cat.name),
    fullLabel: cat.name,
    count: cat.total,
    percentage: totalReports > 0 ? (cat.total / denom) * 100 : 0,
    color: STAGE_BAR_COLORS[idx],
    categoryFilterValue: cat.name,
    includedCategoryNames: [cat.name],
  }));

  columns.push({
    key: "__others__",
    label: "Others",
    fullLabel: `Others (${rest.map((r) => r.name).join(", ")})`,
    count: restCount,
    percentage: totalReports > 0 ? (restCount / denom) * 100 : 0,
    color: STAGE_BAR_COLORS[4],
    categoryFilterValue: "__others__",
    includedCategoryNames: rest.map((r) => r.name),
  });

  return columns;
}

export function exportComplaintsToCsv(
  reports: ComplaintRecord[],
  filenamePrefix = "complaints"
): void {
  const headers = [
    "ID",
    "Email",
    "Category",
    "Status",
    "Location",
    "Complaint",
    "Date Created",
  ];

  const escapeCsv = (value: unknown) => {
    const str = String(value ?? "").replace(/"/g, '""');
    return `"${str}"`;
  };

  const rows = reports.map((r) => [
    r.id,
    r.email || "Anonymous",
    getComplaintCategoryName(r),
    normalizeComplaintStatus(r),
    r.location || r.address || "",
    r.content || r.title || r.description || "",
    formatTableDate(r.createdAt),
  ]);

  const csvContent = [
    headers.map(escapeCsv).join(","),
    ...rows.map((row) => row.map(escapeCsv).join(",")),
  ].join("\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const stamp = new Date().toISOString().slice(0, 10);
  link.setAttribute("href", url);
  link.setAttribute("download", `${filenamePrefix}-${stamp}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

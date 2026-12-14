import React, { useState, useEffect, useMemo } from "react";
import { useSearchParams } from "react-router";
import { VscLoading } from "react-icons/vsc";
import { LuTriangleAlert } from "react-icons/lu";
import { useReports } from "../hooks/useReports";
import { useCategory } from "../hooks/useCategory";
import Modal from "../components/Modal";
import ReportCategories from "./ReportCategories";
import ComplaintsHeader from "../components/complaints/ComplaintsHeader";
import ComplaintKpiRow from "../components/complaints/ComplaintKpiRow";
import ComplaintPassRateCard from "../components/complaints/ComplaintPassRateCard";
import ComplaintByStageCard from "../components/complaints/ComplaintByStageCard";
import ComplaintCategoriesPanel from "../components/complaints/ComplaintCategoriesPanel";
import AllComplaintsTable from "../components/complaints/AllComplaintsTable";
import {
  computeCategoryBreakdown,
  computeKpiMetrics,
  computeStageColumns,
  exportComplaintsToCsv,
  formatShortDateRange,
  getComplaintCategoryName,
  normalizeComplaintStatus,
  partitionReportsByTimeframe,
  type CategoryBreakdownMetric,
  type ComplaintCategoryItem,
  type ComplaintRecord,
  type NormalizedComplaintStatus,
  type StageColumnMetric,
  type TimeframeKey,
} from "../components/complaints/complaintMetrics";

function Reports() {
  const [searchParams] = useSearchParams();
  const isStandaloneCategoriesTab = searchParams.get("tab") === "Categories";

  // Timeframe & cross-filter states
  const [timeframe, setTimeframe] = useState<TimeframeKey>("30d");
  const [statusFilter, setStatusFilter] = useState<
    NormalizedComplaintStatus | "All"
  >("All");
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [othersCategoryNames, setOthersCategoryNames] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");

  // Add New Category Modal state
  const [isAddCategoryOpen, setIsAddCategoryOpen] = useState(false);
  const [newCategoryType, setNewCategoryType] = useState("");
  const [categoryFormError, setCategoryFormError] = useState<string | null>(
    null
  );

  // Delete Category Confirmation Modal state
  const [categoryToDelete, setCategoryToDelete] =
    useState<CategoryBreakdownMetric | null>(null);
  const [deleteCategoryError, setDeleteCategoryError] = useState<string | null>(
    null
  );

  // Live Reports Hook
  const {
    reportsData,
    isLoading: isReportsLoading,
    isError: isReportsError,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useReports(100);

  // Live Categories Hook
  const {
    categories,
    isCategoriesLoading,
    createCategory,
    isCreating,
    updateCategory,
    isUpdating,
    removeCategory,
    isRemoving,
  } = useCategory();

  // Fetch remaining pages automatically in background
  useEffect(() => {
    if (hasNextPage && !isFetchingNextPage) {
      fetchNextPage();
    }
  }, [hasNextPage, fetchNextPage, isFetchingNextPage]);

  // Normalize raw arrays safely
  const allReports: ComplaintRecord[] = useMemo(
    () => (Array.isArray(reportsData) ? reportsData : []),
    [reportsData]
  );

  const categoryList: ComplaintCategoryItem[] = useMemo(() => {
    if (Array.isArray(categories)) return categories;
    if (categories && Array.isArray(categories.data)) return categories.data;
    return [];
  }, [categories]);

  // Timeframe partitioning
  const { current: timeframeReports, previous: previousReports } = useMemo(
    () => partitionReportsByTimeframe(allReports, timeframe),
    [allReports, timeframe]
  );

  const dateRangeLabel = useMemo(
    () => formatShortDateRange(timeframe, allReports),
    [timeframe, allReports]
  );

  // Derived analytics metrics
  const kpiMetrics = useMemo(
    () => computeKpiMetrics(timeframeReports, previousReports, timeframe),
    [timeframeReports, previousReports, timeframe]
  );

  const categoryBreakdown = useMemo(
    () => computeCategoryBreakdown(timeframeReports, categoryList),
    [timeframeReports, categoryList]
  );

  const stageColumns = useMemo(
    () => computeStageColumns(categoryBreakdown, timeframeReports.length),
    [categoryBreakdown, timeframeReports.length]
  );

  const availableCategoryNames = useMemo(
    () => categoryBreakdown.map((c) => c.name),
    [categoryBreakdown]
  );

  // Filtered rows for the All Complaints table
  const filteredTableReports = useMemo(() => {
    const trimmedSearch = searchQuery.trim().toLowerCase();

    return timeframeReports.filter((report) => {
      if (statusFilter !== "All") {
        if (normalizeComplaintStatus(report) !== statusFilter) return false;
      }

      if (categoryFilter !== null) {
        const catName = getComplaintCategoryName(report).toLowerCase();
        if (categoryFilter === "__others__") {
          const matchesOthers = othersCategoryNames.some(
            (name) => name.toLowerCase() === catName
          );
          if (!matchesOthers) return false;
        } else if (catName !== categoryFilter.toLowerCase()) {
          return false;
        }
      }

      if (trimmedSearch.length > 0) {
        const haystack = [
          report.email,
          report.reporterName,
          getComplaintCategoryName(report),
          report.location,
          report.address,
          report.content,
          report.title,
          String(report.id),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(trimmedSearch)) return false;
      }

      return true;
    });
  }, [
    timeframeReports,
    statusFilter,
    categoryFilter,
    othersCategoryNames,
    searchQuery,
  ]);

  // Handlers
  const handleSelectStageColumn = (col: StageColumnMetric) => {
    if (!col.categoryFilterValue) return;
    if (categoryFilter === col.categoryFilterValue) {
      setCategoryFilter(null);
      setOthersCategoryNames([]);
      return;
    }
    setCategoryFilter(col.categoryFilterValue);
    setOthersCategoryNames(
      col.categoryFilterValue === "__others__" ? col.includedCategoryNames : []
    );
  };

  const handleSelectCategoryRow = (catName: string) => {
    setOthersCategoryNames([]);
    setCategoryFilter((prev) =>
      prev && prev.toLowerCase() === catName.toLowerCase() ? null : catName
    );
  };

  const handleLegendClick = (status: NormalizedComplaintStatus) => {
    setStatusFilter((prev) => (prev === status ? "All" : status));
  };

  const handleClearAllFilters = () => {
    setStatusFilter("All");
    setCategoryFilter(null);
    setOthersCategoryNames([]);
    setSearchQuery("");
  };

  const handleExportCsv = () => {
    if (filteredTableReports.length === 0) return;
    exportComplaintsToCsv(filteredTableReports, "complaints");
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCategoryType.trim();
    if (!trimmed) return;
    setCategoryFormError(null);

    try {
      await createCategory({ categoryType: trimmed });
      setNewCategoryType("");
      setIsAddCategoryOpen(false);
    } catch (error: any) {
      console.error("Failed to create category", error);
      setCategoryFormError(
        error?.message || "Failed to create category. Please try again."
      );
    }
  };

  const handleSaveCategoryName = async (
    id: number,
    previousName: string,
    newName: string
  ) => {
    await updateCategory({ id, data: { categoryType: newName } });
    if (
      categoryFilter &&
      categoryFilter.toLowerCase() === previousName.toLowerCase()
    ) {
      setCategoryFilter(newName);
    }
  };

  const handleConfirmDeleteCategory = async () => {
    if (!categoryToDelete || typeof categoryToDelete.id !== "number") return;
    setDeleteCategoryError(null);

    try {
      const deletedName = categoryToDelete.name;
      await removeCategory(categoryToDelete.id);
      if (
        categoryFilter &&
        categoryFilter.toLowerCase() === deletedName.toLowerCase()
      ) {
        setCategoryFilter(null);
        setOthersCategoryNames([]);
      }
      setCategoryToDelete(null);
    } catch (error: any) {
      console.error("Failed to delete category", error);
      setDeleteCategoryError(
        error?.message || "Failed to delete category. Please try again."
      );
    }
  };

  // Accurate all-time complaint count for the category pending deletion
  const deleteTargetAllTimeCount = useMemo(() => {
    if (!categoryToDelete) return 0;
    const targetId = categoryToDelete.id;
    const targetName = categoryToDelete.name.toLowerCase();
    return allReports.filter(
      (r) =>
        (typeof targetId === "number" && r.category?.id === targetId) ||
        getComplaintCategoryName(r).toLowerCase() === targetName
    ).length;
  }, [categoryToDelete, allReports]);

  // Preserve compatibility if navigated explicitly to /category -> /reports?tab=Categories
  if (isStandaloneCategoriesTab) {
    return <ReportCategories embedded={false} />;
  }

  if (isReportsLoading && isCategoriesLoading) {
    return (
      <div className="min-h-full flex flex-col items-center justify-center gap-3 py-24 bg-white">
        <VscLoading className="animate-spin text-4xl text-[#2BC155]" />
        <p className="text-gray-500 font-medium tracking-wide text-sm">
          Loading complaints...
        </p>
      </div>
    );
  }

  if (isReportsError) {
    return (
      <div className="p-12 text-center text-rose-500 font-medium bg-white min-h-full">
        Error loading complaints data. Please try refreshing the page.
      </div>
    );
  }

  return (
    <div className="min-h-full bg-white flex flex-col">
      {/* 1. Top Header Bar */}
      <ComplaintsHeader
        dateRangeLabel={dateRangeLabel}
        timeframe={timeframe}
        onTimeframeChange={(tf) => setTimeframe(tf)}
        onAddCategoryClick={() => {
          setCategoryFormError(null);
          setIsAddCategoryOpen(true);
        }}
        onExportClick={handleExportCsv}
        exportDisabled={filteredTableReports.length === 0}
      />

      {/* 2. Middle Bento Grid (Bordered Top & Bottom, 2 Main Columns) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 border-y border-gray-200 bg-white">
        {/* Left ~68% Column: KPI Strip + Analytics Row */}
        <div className="lg:col-span-8 flex flex-col lg:border-r border-gray-200">
          {/* Top 4-Column KPI Row */}
          <ComplaintKpiRow
            metrics={kpiMetrics}
            activeStatusFilter={statusFilter}
            onStatusCardClick={(st) => setStatusFilter(st)}
          />

          {/* Bottom 2-Card Row: Pass Rate Donut + Complaint by Stage */}
          <div className="grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-gray-200 flex-1">
            <div className="md:col-span-5">
              <ComplaintPassRateCard
                metrics={kpiMetrics}
                activeStatusFilter={statusFilter}
                onLegendClick={handleLegendClick}
              />
            </div>
            <div className="md:col-span-7">
              <ComplaintByStageCard
                columns={stageColumns}
                activeCategoryFilter={categoryFilter}
                onSelectColumn={handleSelectStageColumn}
              />
            </div>
          </div>
        </div>

        {/* Right ~32% Column: Full-Height Complaint Categories Panel */}
        <div className="lg:col-span-4 border-t lg:border-t-0 border-gray-200">
          <ComplaintCategoriesPanel
            categories={categoryBreakdown}
            activeCategoryFilter={
              categoryFilter === "__others__" ? null : categoryFilter
            }
            onSelectCategory={handleSelectCategoryRow}
            onSaveCategoryName={handleSaveCategoryName}
            onRequestDeleteCategory={(cat) => {
              setDeleteCategoryError(null);
              setCategoryToDelete(cat);
            }}
            isUpdating={isUpdating}
            isRemoving={isRemoving}
          />
        </div>
      </section>

      {/* 3. Bottom Section: All Complaints Table */}
      <section className="flex-1 bg-white">
        <AllComplaintsTable
          reports={filteredTableReports}
          totalAllTimeCount={allReports.length}
          timeframe={timeframe}
          onSwitchToAllTime={() => setTimeframe("all")}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          categoryFilter={categoryFilter}
          categoryFilterLabel={
            categoryFilter === "__others__" ? "Others" : categoryFilter
          }
          availableCategories={availableCategoryNames}
          onCategoryFilterChange={(cat) => {
            setOthersCategoryNames([]);
            setCategoryFilter(cat);
          }}
          onClearAllFilters={handleClearAllFilters}
          onExportCsv={handleExportCsv}
        />
      </section>

      {/* Add New Category Modal */}
      <Modal
        isOpen={isAddCategoryOpen}
        onClose={() => {
          setIsAddCategoryOpen(false);
          setNewCategoryType("");
          setCategoryFormError(null);
        }}
        title="Create New Category"
      >
        <form onSubmit={handleCreateCategory} className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <label
              htmlFor="addComplaintCategoryType"
              className="text-sm font-semibold text-gray-700"
            >
              Category Name
            </label>
            <input
              id="addComplaintCategoryType"
              type="text"
              placeholder="e.g. Construction/Dust"
              value={newCategoryType}
              onChange={(e) => setNewCategoryType(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#2BC155]/30 focus:border-[#2BC155] transition-all"
              autoFocus
              required
            />
            {categoryFormError && (
              <p className="text-xs text-rose-500 font-medium">
                {categoryFormError}
              </p>
            )}
          </div>

          <div className="flex justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                setIsAddCategoryOpen(false);
                setNewCategoryType("");
                setCategoryFormError(null);
              }}
              className="px-4 py-2 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-100 transition cursor-pointer"
              disabled={isCreating}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isCreating || !newCategoryType.trim()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2 rounded-lg text-sm font-medium bg-[#2BC155] text-white hover:bg-[#22a847] disabled:opacity-50 transition cursor-pointer"
            >
              {isCreating ? (
                <VscLoading className="animate-spin text-base" />
              ) : (
                "Create Category"
              )}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Category Confirmation Modal */}
      <Modal
        isOpen={categoryToDelete !== null}
        onClose={() => {
          if (isRemoving) return;
          setCategoryToDelete(null);
          setDeleteCategoryError(null);
        }}
        title="Delete Category?"
      >
        <div className="flex flex-col gap-5">
          <div className="flex items-start gap-3 rounded-xl bg-rose-50 border border-rose-200/80 p-3.5 text-rose-800">
            <LuTriangleAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div className="text-xs sm:text-sm leading-relaxed">
              <p className="font-semibold text-rose-900">
                Warning: All complaints in this category will be permanently
                deleted.
              </p>
              <p className="mt-1 text-rose-700">
                Deleting{" "}
                <span className="font-semibold text-rose-900">
                  &ldquo;{categoryToDelete?.name}&rdquo;
                </span>{" "}
                will also remove all associated complaints and content
                {deleteTargetAllTimeCount > 0
                  ? ` (${deleteTargetAllTimeCount} ${
                      deleteTargetAllTimeCount === 1
                        ? "complaint"
                        : "complaints"
                    } currently in this category)`
                  : ""}
                . This action cannot be undone.
              </p>
            </div>
          </div>

          {deleteCategoryError && (
            <p className="text-xs text-rose-600 font-medium">
              {deleteCategoryError}
            </p>
          )}

          <div className="flex justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                setCategoryToDelete(null);
                setDeleteCategoryError(null);
              }}
              className="px-4 py-2 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-100 transition cursor-pointer"
              disabled={isRemoving}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void handleConfirmDeleteCategory()}
              disabled={isRemoving}
              className="inline-flex items-center justify-center gap-2 px-5 py-2 rounded-lg text-sm font-medium bg-[#C8372D] text-white hover:bg-red-700 disabled:opacity-50 transition cursor-pointer"
            >
              {isRemoving ? (
                <VscLoading className="animate-spin text-base" />
              ) : (
                "Yes, Delete Category"
              )}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export default Reports;

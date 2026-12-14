import React, { useState, useRef, useEffect } from "react";
import { MdBorderColor, MdDelete } from "react-icons/md";
import { LuCheck, LuX } from "react-icons/lu";
import { VscLoading } from "react-icons/vsc";
import type { CategoryBreakdownMetric } from "./complaintMetrics";

interface ComplaintCategoriesPanelProps {
  categories: CategoryBreakdownMetric[];
  activeCategoryFilter: string | null;
  onSelectCategory?: (categoryName: string) => void;
  onSaveCategoryName?: (
    id: number,
    previousName: string,
    newName: string
  ) => Promise<void>;
  onRequestDeleteCategory?: (category: CategoryBreakdownMetric) => void;
  isUpdating?: boolean;
  isRemoving?: boolean;
}

export default function ComplaintCategoriesPanel({
  categories,
  activeCategoryFilter,
  onSelectCategory,
  onSaveCategoryName,
  onRequestDeleteCategory,
  isUpdating = false,
  isRemoving = false,
}: ComplaintCategoriesPanelProps) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingOriginalName, setEditingOriginalName] = useState("");
  const [draftName, setDraftName] = useState("");
  const [savingId, setSavingId] = useState<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editingId !== null) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editingId]);

  const startEditing = (
    e: React.MouseEvent,
    cat: CategoryBreakdownMetric
  ) => {
    e.stopPropagation();
    if (typeof cat.id !== "number") return;
    setEditingId(cat.id);
    setEditingOriginalName(cat.name);
    setDraftName(cat.name);
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditingOriginalName("");
    setDraftName("");
  };

  const handleSave = async (
    e?: React.MouseEvent | React.KeyboardEvent,
    cat?: CategoryBreakdownMetric
  ) => {
    e?.stopPropagation();
    const id = cat && typeof cat.id === "number" ? cat.id : editingId;
    if (id === null) return;

    const trimmed = draftName.trim();
    if (!trimmed || trimmed === editingOriginalName.trim()) {
      cancelEditing();
      return;
    }

    if (!onSaveCategoryName) {
      cancelEditing();
      return;
    }

    try {
      setSavingId(id);
      await onSaveCategoryName(id, editingOriginalName, trimmed);
      cancelEditing();
    } catch (err) {
      console.error("Failed to update category:", err);
    } finally {
      setSavingId(null);
    }
  };

  const handleInputKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    cat: CategoryBreakdownMetric
  ) => {
    if (e.key === "Enter") {
      e.preventDefault();
      void handleSave(e, cat);
    } else if (e.key === "Escape") {
      e.preventDefault();
      cancelEditing();
    }
  };

  return (
    <div className="flex flex-col h-full bg-white">
      {/* Header: keep View All strictly non-redirecting */}
      <div className="px-5 sm:px-6 pt-5 pb-3 flex items-center justify-between gap-2 shrink-0">
        <h2 className="text-[15px] font-medium text-gray-900">
          Complaint Categories
        </h2>
        <button
          type="button"
          className="text-xs font-medium text-gray-800 hover:text-gray-900 cursor-default select-none"
        >
          View All
        </button>
      </div>

      {/* Category Rows */}
      {categories.length === 0 ? (
        <div className="flex-1 flex items-center justify-center px-6 py-12 text-xs text-gray-400 text-center">
          No categories yet. Click &ldquo;Add New Category&rdquo; to create one.
        </div>
      ) : (
        <div className="divide-y divide-gray-100 flex-1 overflow-y-auto max-h-[370px] lg:max-h-[410px]">
          {categories.map((cat) => {
            const isEditable = typeof cat.id === "number";
            const isEditing = isEditable && editingId === cat.id;
            const isSavingThis = isEditable && savingId === cat.id;
            const isSelected =
              !isEditing &&
              activeCategoryFilter !== null &&
              activeCategoryFilter.toLowerCase() === cat.name.toLowerCase();

            return (
              <div
                key={cat.id}
                role="button"
                tabIndex={0}
                onClick={() => {
                  if (isEditing) return;
                  onSelectCategory?.(cat.name);
                }}
                onKeyDown={(e) => {
                  if (isEditing) return;
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelectCategory?.(cat.name);
                  }
                }}
                title={
                  isEditing
                    ? undefined
                    : `Click to filter All Complaints by ${cat.name}`
                }
                className={`w-full text-left px-5 sm:px-6 py-3.5 transition-colors outline-none ${
                  isEditing ? "bg-gray-50/80" : "cursor-pointer"
                } ${
                  isSelected
                    ? "bg-emerald-50/50"
                    : !isEditing
                    ? "hover:bg-gray-50/70"
                    : ""
                }`}
              >
                {/* Top row: Category Name + New Count (left) | Edit/Check & Trash Icons (right) */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    {isEditing ? (
                      <input
                        ref={inputRef}
                        type="text"
                        value={draftName}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => setDraftName(e.target.value)}
                        onKeyDown={(e) => handleInputKeyDown(e, cat)}
                        disabled={isSavingThis || isUpdating}
                        aria-label="Edit category name"
                        className="w-full max-w-[200px] px-2 py-0.5 text-[13.5px] font-medium text-gray-900 bg-white border border-[#2BC155] rounded-md focus:outline-none focus:ring-2 focus:ring-[#2BC155]/25"
                      />
                    ) : (
                      <span
                        className={`text-[13.5px] font-medium truncate ${
                          isSelected ? "text-[#1F8F22]" : "text-gray-900"
                        }`}
                      >
                        {cat.name}
                      </span>
                    )}

                    {/* Show "X new" beside name only when newCount > 0 */}
                    {cat.newCount > 0 && !isEditing && (
                      <span className="text-xs font-medium text-[#C8372D] shrink-0 tabular-nums whitespace-nowrap">
                        {cat.newCount} new
                      </span>
                    )}
                  </div>

                  {/* Right Actions: Edit & Trash (or Check & Cancel while editing) */}
                  {isEditable && (
                    <div
                      className="flex items-center gap-1.5 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {isEditing ? (
                        <>
                          <button
                            type="button"
                            onClick={(e) => void handleSave(e, cat)}
                            disabled={
                              isSavingThis || isUpdating || !draftName.trim()
                            }
                            title="Save category name"
                            aria-label="Save category name"
                            className="p-1 rounded-md text-[#22A748] hover:bg-emerald-50 disabled:opacity-40 transition cursor-pointer"
                          >
                            {isSavingThis ? (
                              <VscLoading className="w-4 h-4 animate-spin" />
                            ) : (
                              <LuCheck className="w-4 h-4 stroke-[2.5]" />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              cancelEditing();
                            }}
                            disabled={isSavingThis || isUpdating}
                            title="Cancel editing"
                            aria-label="Cancel editing"
                            className="p-1 rounded-md text-gray-500 hover:text-gray-800 hover:bg-gray-100 disabled:opacity-40 transition cursor-pointer"
                          >
                            <LuX className="w-4 h-4 stroke-[2.25]" />
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={(e) => startEditing(e, cat)}
                            disabled={isRemoving}
                            title={`Edit ${cat.name}`}
                            aria-label={`Edit ${cat.name}`}
                            className="p-1 rounded-md text-gray-500 hover:text-gray-800 hover:bg-gray-100 disabled:opacity-40 transition cursor-pointer"
                          >
                            <MdBorderColor className="w-[15px] h-[15px]" />
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onRequestDeleteCategory?.(cat);
                            }}
                            disabled={isRemoving || isSavingThis}
                            title={`Delete ${cat.name}`}
                            aria-label={`Delete ${cat.name}`}
                            className="p-1 rounded-md text-[#C8372D] hover:text-red-700 hover:bg-red-50 disabled:opacity-40 transition cursor-pointer"
                          >
                            <MdDelete className="w-[17px] h-[17px]" />
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>

                {/* Bottom row: Status breakdown counters */}
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5 text-[11px] text-gray-500 tabular-nums">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-gray-300 shrink-0" />
                    {cat.newCount} New
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#2BC155] shrink-0" />
                    {cat.resolvedCount} Resolved
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#FACC15] shrink-0" />
                    {cat.inReviewCount} In Review
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

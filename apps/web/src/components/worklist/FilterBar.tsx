"use client";

import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { Search, Filter, X, ChevronDown } from "lucide-react";
import { clsx } from "clsx";
import { useState, useCallback } from "react";
import { StatusBadgeForwardRef as StatusBadge } from "@/components/ui/StatusBadge";

interface FilterBarProps {
  counts: Record<string, number>;
}

const statusOptions = [
  { value: "all", label: "All" },
  { value: "processing", label: "Processing" },
  { value: "draft_ready", label: "Ready for review" },
  { value: "in_review", label: "In review" },
  { value: "approved", label: "Approved" },
  { value: "failed", label: "Failed" },
];

const densityOptions = [
  { value: "comfortable", label: "Comfortable" },
  { value: "compact", label: "Compact" },
];

export function FilterBar({ counts }: FilterBarProps) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [searchQuery, setSearchQuery] = useState(searchParams.get("q") || "");
  const [isFilterOpen, setIsFilterOpen] = useState(false);

  const currentStatus = searchParams.get("status") || "all";
  const currentHasUncertain = searchParams.get("has_uncertain") === "true";
  const currentDensity = searchParams.get("density") || "comfortable";
  const currentSort = searchParams.get("sort") || "-created_at";
  const currentPageSize = searchParams.get("page_size") || "25";

  const updateParam = useCallback(
    (key: string, value: string | null) => {
      const params = new URLSearchParams(searchParams.toString());
      if (value) {
        params.set(key, value);
      } else {
        params.delete(key);
      }
      params.set("page", "1");
      router.push(`${pathname}?${params.toString()}`);
    },
    [searchParams, router, pathname]
  );

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateParam("q", searchQuery || null);
  };

  const handleStatusChange = (value: string) => {
    updateParam("status", value === "all" ? null : value);
  };

  const handleHasUncertainChange = (checked: boolean) => {
    updateParam("has_uncertain", checked ? "true" : null);
  };

  const handleDensityChange = (value: string) => {
    updateParam("density", value);
    localStorage.setItem("worklist-density", value);
  };

  const handleSortChange = (value: string) => {
    updateParam("sort", value);
  };

  const handlePageSizeChange = (value: string) => {
    updateParam("page_size", value);
  };

  const clearFilters = () => {
    setSearchQuery("");
    updateParam("q", null);
    updateParam("status", null);
    updateParam("has_uncertain", null);
    updateParam("sort", null);
    updateParam("page_size", null);
  };

  const hasActiveFilters =
    searchQuery ||
    currentStatus !== "all" ||
    currentHasUncertain ||
    currentSort !== "-created_at" ||
    currentPageSize !== "25";

  return (
    <div className="flex flex-col sm:flex-row gap-4 p-4 bg-surface border border-border rounded-card">
      {/* Search */}
      <form onSubmit={handleSearchSubmit} className="relative flex-1 max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-text-muted" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search accession, patient ref…"
          className="w-full pl-10 pr-4 py-2 rounded-control bg-surface border border-border text-text text-13 focus:outline-none focus:ring-2 focus:ring-focus-ring"
          aria-label="Search studies"
        />
      </form>

      {/* Status tabs with counts */}
      <div className="flex flex-wrap gap-1" role="tablist" aria-label="Study status filters">
        {statusOptions.map((opt) => {
          const count = counts[opt.value] ?? 0;
          const isActive = currentStatus === opt.value;
          return (
            <button
              key={opt.value}
              role="tab"
              aria-selected={isActive}
              onClick={() => handleStatusChange(opt.value)}
              className={clsx(
                "px-3 py-1.5 rounded-control text-13 font-medium transition-all",
                isActive
                  ? "bg-primary text-white"
                  : "text-text-muted hover:text-text hover:bg-surface-2"
              )}
            >
              {opt.label}
              <span className={clsx("ml-1.5 px-1.5 py-0.5 rounded-full text-11 font-mono", isActive ? "bg-white/20" : "bg-surface-2 text-text-muted")}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Additional filters */}
      <div className="flex flex-wrap items-center gap-3">
        {/* Has uncertain findings toggle */}
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={currentHasUncertain}
            onChange={(e) => handleHasUncertainChange(e.target.checked)}
            className="w-4 h-4 rounded border-border text-primary focus:ring-focus-ring"
          />
          <span className="text-13 text-text">Has uncertain findings</span>
        </label>

        {/* Density toggle */}
        <div className="flex items-center gap-1 bg-surface-2 rounded-control p-0.5" role="group" aria-label="Row density">
          {densityOptions.map((opt) => (
            <button
              key={opt.value}
              onClick={() => handleDensityChange(opt.value)}
              className={clsx(
                "px-3 py-1.5 rounded-control text-13 font-medium transition-all",
                currentDensity === opt.value
                  ? "bg-surface text-text"
                  : "text-text-muted hover:text-text"
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Sort */}
        <select
          value={currentSort}
          onChange={(e) => handleSortChange(e.target.value)}
          className="px-3 py-2 rounded-control bg-surface border border-border text-text text-13 focus:outline-none focus:ring-2 focus:ring-focus-ring"
          aria-label="Sort order"
        >
          <option value="-created_at">Newest first</option>
          <option value="created_at">Oldest first</option>
          <option value="-updated_at">Recently updated</option>
          <option value="accession_no">Accession #</option>
        </select>

        {/* Page size */}
        <select
          value={currentPageSize}
          onChange={(e) => handlePageSizeChange(e.target.value)}
          className="px-3 py-2 rounded-control bg-surface border border-border text-text text-13 focus:outline-none focus:ring-2 focus:ring-focus-ring w-auto"
          aria-label="Rows per page"
        >
          <option value="25">25 rows</option>
          <option value="50">50 rows</option>
          <option value="100">100 rows</option>
        </select>
      </div>

      {/* Clear filters */}
      {hasActiveFilters && (
        <button
          onClick={clearFilters}
          className="flex items-center gap-1.5 px-3 py-2 text-13 text-text-muted hover:text-text transition-colors"
          aria-label="Clear all filters"
        >
          <X className="h-4 w-4" />
          Clear
        </button>
      )}
    </div>
  );
}
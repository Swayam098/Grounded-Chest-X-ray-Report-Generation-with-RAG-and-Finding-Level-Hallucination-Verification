"use client";

import { useState, useCallback, useEffect } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, ChevronLeft, ChevronRight, Download, RefreshCw } from "lucide-react";
import { clsx } from "clsx";
import { formatDistanceToNow, parseISO } from "date-fns";

import { api } from "@/lib/auth/auth";
import { StudyRowForwardRef as StudyRow } from "@/components/worklist/StudyRow";
import { FilterBar } from "@/components/worklist/FilterBar";
import { UploadDrawerForwardRef as UploadDrawer } from "@/components/worklist/UploadDrawer";
import { StatusBadgeForwardRef as StatusBadge } from "@/components/ui/StatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { useWorklistEvents } from "@/hooks/useStudyEvents";

interface Study {
  id: string;
  accession_no: string;
  patient_ref: string;
  patient_age: number | null;
  patient_sex: "M" | "F" | null;
  status: string;
  counts: { supported: number; uncertain: number; removed: number };
  uploaded_by: { full_name: string };
  model_version?: string;
  processing_ms?: number;
  created_at: string;
  job?: { stage: string; progress: number } | null;
}

interface StudiesResponse {
  items: Study[];
  total: number;
  page: number;
  page_size: number;
}

const statusOrder = ["processing", "draft_ready", "in_review", "approved", "failed"];

export default function WorklistPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();

  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [selectedStudyId, setSelectedStudyId] = useState<string | null>(null);

  // Parse URL params
  const page = parseInt(searchParams.get("page") || "1", 10);
  const pageSize = parseInt(searchParams.get("page_size") || "25", 10);
  const status = searchParams.get("status") || "all";
  const sort = searchParams.get("sort") || "-created_at";
  const q = searchParams.get("q") || "";
  const hasUncertain = searchParams.get("has_uncertain") === "true";

  // Build query params for API
  const apiParams = new URLSearchParams();
  apiParams.set("page", page.toString());
  apiParams.set("page_size", pageSize.toString());
  if (status !== "all") apiParams.set("status", status);
  if (q) apiParams.set("q", q);
  if (hasUncertain) apiParams.set("has_uncertain", "true");
  apiParams.set("sort", sort);

  // Fetch studies
  const { data, isLoading, error, refetch } = useQuery<StudiesResponse>({
    queryKey: ["studies", apiParams.toString()],
    queryFn: () => api.studies.list(apiParams),
    placeholderData: (prev) => prev,
  });

  // Retry mutation
  const retryMutation = useMutation({
    mutationFn: (studyId: string) =>
      apiFetch(`/api/v1/studies/${studyId}/retry`, { method: "POST" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["studies"] });
    },
  });

  // Subscribe to SSE for processing studies
  const processingStudyIds = data?.items
    .filter((s) => s.status === "processing")
    .map((s) => s.id) || [];
  useWorklistEvents(processingStudyIds, !isLoading);

  // Handle row click
  const handleRowClick = useCallback((study: Study) => {
    setSelectedStudyId(study.id);
    router.push(`/studies/${study.id}`);
  }, [router]);

  // Handle retry
  const handleRetry = useCallback(
    (e: React.MouseEvent, studyId: string) => {
      e.stopPropagation();
      retryMutation.mutate(studyId);
    },
    [retryMutation]
  );

  // Compute status counts for filter bar
  const statusCounts = {
    all: data?.total ?? 0,
    processing: data?.items.filter((s) => s.status === "processing").length ?? 0,
    draft_ready: data?.items.filter((s) => s.status === "draft_ready").length ?? 0,
    in_review: data?.items.filter((s) => s.status === "in_review").length ?? 0,
    approved: data?.items.filter((s) => s.status === "approved").length ?? 0,
    failed: data?.items.filter((s) => s.status === "failed").length ?? 0,
  };

  if (isLoading && !data) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-24 font-semibold text-text">Worklist</h1>
            <p className="text-text-muted">Loading studies…</p>
          </div>
        </div>
        <div className="rounded-card p-4 bg-surface border border-border animate-pulse">
          <div className="h-10 bg-surface-2 rounded mb-4 w-1/4" />
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-16 bg-surface-2 rounded-control" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-24 font-semibold text-text">Worklist</h1>
            <p className="text-text-muted">Manage and review studies</p>
          </div>
        </div>
        <div className="rounded-card p-6 bg-status-removed-bg border border-status-removed-border text-status-removed-fg text-center">
          <p className="mb-4">Failed to load studies</p>
          <button
            onClick={() => refetch()}
            className="px-4 py-2 rounded-control bg-status-removed-fg text-white hover:opacity-90"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const studies = data?.items || [];
  const total = data?.total || 0;
  const totalPages = Math.ceil(total / pageSize);

  const hasActiveFilters = q || status !== "all" || hasUncertain || sort !== "-created_at" || pageSize !== 25;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-24 font-semibold text-text">Worklist</h1>
          <p className="text-text-muted">Manage and review chest X-ray studies</p>
        </div>
        <div className="flex items-center gap-3">
          {hasActiveFilters && (
            <button
              onClick={() => router.push(pathname)}
              className="flex items-center gap-1.5 px-3 py-2 text-13 text-text-muted hover:text-text transition-colors"
            >
              <ChevronLeft className="h-4 w-4" />
              Clear filters
            </button>
          )}
          <button
            onClick={() => setIsUploadOpen(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-control bg-primary text-white font-medium hover:bg-primary-hover transition-colors"
          >
            <Plus className="h-4 w-4" />
            Upload
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <FilterBar counts={statusCounts} />

      {/* Table */}
      <div className="rounded-card bg-surface border border-border overflow-hidden">
        <table className="w-full" role="grid">
          <thead>
            <tr className="border-b border-border bg-surface-2">
              <th className="px-4 py-3 text-left text-11 font-medium text-text-muted uppercase tracking-wider w-16">
                Thumbnail
              </th>
              <th className="px-4 py-3 text-left text-11 font-medium text-text-muted uppercase tracking-wider">
                Accession
              </th>
              <th className="px-4 py-3 text-left text-11 font-medium text-text-muted uppercase tracking-wider">
                Patient
              </th>
              <th className="px-4 py-3 text-left text-11 font-medium text-text-muted uppercase tracking-wider whitespace-nowrap">
                Uploaded
              </th>
              <th className="px-4 py-3 text-left text-11 font-medium text-text-muted uppercase tracking-wider whitespace-nowrap">
                Status
              </th>
              <th className="px-4 py-3 text-left text-11 font-medium text-text-muted uppercase tracking-wider">
                Flags
              </th>
              <th className="px-4 py-3 text-left text-11 font-medium text-text-muted uppercase tracking-wider">
                Assigned
              </th>
              <th className="px-4 py-3 text-right text-11 font-medium text-text-muted uppercase tracking-wider w-48">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {studies.length > 0 ? (
              studies.map((study) => (
                <StudyRow
                  key={study.id}
                  study={study}
                  onClick={() => handleRowClick(study)}
                  isProcessing={study.status === "processing"}
                />
              ))
            ) : (
              <tr>
                <td colSpan={8} className="px-4 py-12 text-center">
                  <EmptyState
                    icon="inbox"
                    title="No studies found"
                    description={
                      hasActiveFilters
                        ? "Try adjusting your filters or search query."
                        : "Upload your first chest X-ray to get started."
                    }
                    action={!hasActiveFilters ? { label: "Upload Study", onClick: () => setIsUploadOpen(true) } : undefined}
                    secondaryAction={hasActiveFilters ? { label: "Clear filters", onClick: () => router.push(pathname) } : undefined}
                  />
                </td>
              </tr>
            )}
          </tbody>
        </table>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="px-4 py-3 border-t border-border flex items-center justify-between">
            <div className="text-13 text-text-muted">
              Showing {(page - 1) * pageSize + 1} to {Math.min(page * pageSize, total)} of {total} studies
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  const params = new URLSearchParams(searchParams.toString());
                  params.set("page", (page - 1).toString());
                  router.push(`${pathname}?${params.toString()}`);
                }}
                disabled={page === 1}
                className="p-2 rounded-control hover:bg-surface-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                aria-label="Previous page"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="px-3 text-13 text-text font-mono">
                Page {page} of {totalPages}
              </span>
              <button
                onClick={() => {
                  const params = new URLSearchParams(searchParams.toString());
                  params.set("page", (page + 1).toString());
                  router.push(`${pathname}?${params.toString()}`);
                }}
                disabled={page === totalPages}
                className="p-2 rounded-control hover:bg-surface-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                aria-label="Next page"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Upload Drawer */}
      <UploadDrawer
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        onUploadComplete={() => queryClient.invalidateQueries({ queryKey: ["studies"] })}
      />
    </div>
  );
}

// Helper for retry mutation (needed because api.studies doesn't have retry)
async function apiFetch<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "";
  const token = localStorage.getItem("cxr-verify-auth") ? JSON.parse(localStorage.getItem("cxr-verify-auth")!).state.accessToken : null;

  const headers: HeadersInit = {
    "Content-Type": "application/json",
    ...options.headers,
  };

  if (token) {
    (headers as Record<string, string>)["Authorization"] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
    credentials: "include",
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error?.message ?? `API error: ${response.status}`);
  }

  if (response.status === 204) return {} as T;
  return response.json();
}
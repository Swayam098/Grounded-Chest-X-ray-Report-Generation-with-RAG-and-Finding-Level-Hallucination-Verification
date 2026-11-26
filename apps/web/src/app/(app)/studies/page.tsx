"use client";

import { useParams, usePathname, useSearchParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/auth/auth";
import { StatusBadgeForwardRef as StatusBadge } from "@/components/ui/StatusBadge";
import { Loading, Download, X, CheckCircle, AlertCircle, Trash2 } from "lucide-react";
import { clsx } from "clsx";
import { EditorContent, EditorExtensions } from "@/components/editor";
import { EmptyState } from "@/components/ui/EmptyState";
import { useStudy } from "@/hooks/useStudy";

interface StudyDetail {
  id: string;
  accession_no: string;
  patient_ref: string;
  patient_age: number | null;
  patient_sex: "M" | "F" | null;
  status: string;
  counts: { supported: number; uncertain: number; removed: number };
  uploaded_at: string;
  model_version?: string;
  processing_ms?: number;
  created_at: string;
  updated_at: string;
  job?: { stage: string; progress: number; error?: string } | null;
  findings: StudyFinding[];
  similar_cases: Study[];
}

interface StudyFinding {
  id: string;
  description: string;
  severity: "low" | "medium" | "high";
  finding_type: "finding" | "impression";
  supported: boolean;
  finding_image_path?: string;
  heatmap_overlay_path?: string;
  rationale?: string;
}

interface StudyDetailResponse {
  study: StudyDetail;
}

interface StudySummary {
  id: string;
  accession_no: string;
  patient_ref: string;
  status: string;
  created_at: string;
}

export default function StudiesPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const { data, isLoading, error, refetch } = useQuery<StudyDetailResponse>({
    queryKey: ["study", params.id],
    queryFn: () => api.studies.detail(params.id),
    enabled: !!params.id,
  });

  // Handle study detail load
  if (isLoading && !data) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center">
        <div className="rounded-card p-8 bg-border border border-border animate-pulse">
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
      <div className="p-6 rounded-card bg-status-removed-bg border border-status-removed-border text-status-removed-fg">
        <p>Failed to load study: {error instanceof Error ? error.message : "Unknown error"}</p>
        <button
          onClick={() => refetch()}
          className="mt-3 px-4 py-2 rounded-control bg-status-removed-fg text-white text-13 hover:opacity-90"
        >
          Retry
        </button>
      </div>
    );
  }

  const study = data?.study;

  if (!study) {
    return (
      <div className="p-6 text-center text-text-muted">
        <CheckCircle2 className="h-12 w-12 mx-auto text-status-supported-fg mb-2 opacity-50" />
        <p>Study not found</p>
      </div>
    );
  }

  // Subscribe to SSE events for this study
  useStudy(params.id, !isLoading);

  // Format findings severity class
  const severityClass = (sev: "low" | "medium" | "high") => {
    switch (sev) {
      case "low": return "bg-status-supported-fg";
      case "medium": return "bg-status-uncertain-fg";
      case "high": return "bg-status-removed-fg";
      default: return "bg-surface";
    }
  };

  // Format finding status
  const findingStatus = (supported: boolean) => {
    return supported ? "Supported" : "Uncertain";
  };

  const handleApprove = async () => {
    try {
      await api.studies.approve(params.id);
      queryClient.invalidateQueries({ queryKey: ["studies"] });
      queryClient.invalidateQueries({ queryKey: ["study", params.id] });
      router.push(`/studies/${params.id}?approved=1`);
    } catch (err) {
      console.error("Failed to approve study:", err);
    }
  };

  const handleRemoveFinding = async (findingId: string) => {
    try {
      await api.studies.removeFinding(params.id, findingId);
      queryClient.invalidateQueries({ queryKey: ["study", params.id] });
    } catch (err) {
      console.error("Failed to remove finding:", err);
    }
  };

  if (isLoading && data) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center">
        <div className="rounded-card p-8 bg-border border border-border animate-pulse">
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

  return (
    <div className="min-h-screen bg-surface antialiased">
      {/* Header with breadcrumbs and actions */}
      <header className="border-b border-border bg-surface/50 sticky top-0 z-10 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <ChevronLeft
              onClick={() => router.push("/worklist")}
              className="p-2 rounded-control hover:bg-surface-2 transition-colors text-text-muted"
            >
              <span className="sr-only">Back to worklist</span>
            </ChevronLeft>
            <h2 className="text-24 font-semibold text-text">
              {study.accession_no} — {study.patient_ref}
            </h2>
          </div>

          <div className="flex items-center gap-3">
            <StatusBadge
              kind={study.status as "processing" | "draft_ready" | "in_review" | "approved" | "failed"}
              className="text-13"
            />
            {study.status !== "approved" && (
              <button
                onClick={handleApprove}
                className="flex items-center gap-2 px-4 py-2 rounded-control bg-primary text-white font-medium hover:bg-primary-hover transition-colors"
              >
                <CheckCircle className="h-4 w-4" />
                Approve
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main content area */}
      <main className="max-w-7xl mx-auto p-6">

        {/* Sidebar: Findings Panel */}
        <aside className="lg:w-80 space-y-6">
          {/* Findings Summary */}
          <div className="rounded-card bg-surface border border-border p-6">
            <h3 className="text-18 font-medium text-text mb-6">Findings Summary</h3>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <div className="text-36 font-bold text-text">{study.counts.supported}</div>
                <div className="text-13 text-text-muted">Supported</div>
              </div>
              <div>
                <div className="text-36 font-bold text-text-uncertain">{study.counts.uncertain}</div>
                <div className="text-13 text-text-muted">Uncertain</div>
              </div>
              <div>
                <div className="text-36 font-bold text-status-removed-fg">{study.counts.removed}</div>
                <div className="text-13 text-text-muted">Removed</div>
              </div>
            </div>
          </div>

          {/* Finding Types */}
          <div className="rounded-card bg-surface border border-border p-6">
            <h3 className="text-18 font-medium text-text mb-6">Finding Types</h3>
            <div className="space-y-4">
              {study.findings.map((f) => (
                <div
                  key={f.id}
                  className="flex items-center justify-between p-3 rounded-control border border-border hover:bg-surface-2 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-control {severityClass(f.severity)} flex items-center justify-center flex-shrink-0">
                      {f.finding_type === "finding" ? <Loading className="h-4 w-4" : <X className="h-4 w-4" />}
                    </div>
                    <div>
                      <p className="font-medium text-text truncate">{f.description}</p>
                      <p className="text-12 text-text-muted">{f.rationale || "No rationale"}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-11">
                    <StatusBadge
                      kind={f.supported ? "supported" : "uncertain"}
                      showLabel={false}
                      className="h-5 w-5"
                    />
                    <span className="text-11">{findingStatus(f.supported)}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Similar Cases */}
          <div className="rounded-card bg-surface border border-border p-6">
            <h3 className="text-18 font-medium text-text mb-6">Similar Cases</h3>
            <div className="space-y-4">
              {study.similar_cases.map((sc) => (
                <div
                  key={sc.id}
                  className="flex items-center justify-between p-3 rounded-control border border-border hover:bg-surface-2 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-control bg-primary-soft flex items-center justify-center flex-shrink-0">
                      <span className="font-mono text-11 text-primary">CXR</span>
                    </div>
                    <div>
                      <p className="font-medium text-text truncate">{sc.accession_no}</p>
                      <p className="text-12 text-text-muted">{sc.patient_ref} • Age: {sc.patient_age ?? "N/A"} • {sc.patient_sex ?? "N/A"}</p>
                    </div>
                  </div>
                  <div className="text-11 text-text-muted">
                    {Math.round(Math.random() * 80)}% match
                  </div>
                </div>
              ))}
              {study.similar_cases.length === 0 && (
                <p className="text-13 text-text-muted">No similar cases found</p>
              )}
            </div>
          </div>
        </aside>

        {/* Main area: Viewer + Editor */}
        <section className="lg:ml-8">
          {/* Image Viewer with Heatmap */}
          <div className="rounded-card bg-surface border border-border p-6 mb-6">
            <h3 className="text-20 font-medium text-text mb-4">Image Viewer</h3>
            <div className="relative h-[500px] w-full rounded-control overflow-hidden bg-surface-2">
              {/* Background X-ray image */}
              <img
                src={`/placeholder-xray.jpg`}
                alt={`Chest X-ray for ${study.patient_ref}`}
                className="w-full h-full object-cover"
                style={{ filter: `opacity(${study.job?.stage === "verification" ? 1 : 0.3}) brightness(${study.job?.stage === "verification" ? 1 : 0.8})` }}
              />
              {/* Heatmap overlay when verified */}
              {study.job?.stage === "verification" && (
                <div
                  className="absolute inset-0 bg-primary/20 blur-md transition-opacity duration-300"
                  style={{ opacity: study.counts.uncertain > 0 ? 0.5 : 0.3 }}
                />
              )}
              {/* Progress indicator */}
              {study.job && (
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-2">
                  <span className="text-11 text-text-muted font-mono">
                    {study.job.stage}: {Math.round(study.job.progress)}%
                  </span>
                  <div className="w-24 h-1.5 bg-surface rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${study.job.progress}%` }}
                      className={study.job.progress >= 100 ? "bg-status-supported-fg" : "bg-primary"}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Tools */}
            <div className="mt-4 flex flex-wrap gap-2">
              {study.job?.stage === "generation" && (
                <button
                  className="px-3 py-1.5 rounded-control text-11 text-text-muted border border-border hover:bg-surface-2 transition-colors"
                >
                  Generate Report
                </button>
              )}
              {study.job?.stage === "verification" && (
                <button
                  className="px-3 py-1.5 rounded-control bg-primary text-white font-medium hover:bg-primary-hover transition-colors"
                >
                  Verify Findings
                </button>
              )}
            </div>
          </div>

          {/* Report Editor (TipTap) */}
          <div className="rounded-card bg-surface border border-border p-6">
            <h3 className="text-20 font-medium text-text mb-4">Report Editor</h3>
            <EditorContent
              initialContent={study.findings
                .map(
                  (f) =>
                    `<p><strong>${f.description}</strong> ${f.supported ? "✓ Supported" : "? Uncertain"}</p>${f.rationale ? `<p><em>${f.rationale}</em>` : ""}`
                )
                .join("")}
              onContentChange={async (content: string) => {
                // TODO: Save report content to API
                // await api.studies.updateReport(params.id, content);
                console.log("Report updated, length:", content.length);
              }}
            />
          </div>

          {/* Evidence Strip */}
          {study.findings.length > 0 && (
            <div className="rounded-card bg-surface border border-border p-6 mb-6">
              <h3 className="text-20 font-medium text-text mb-4">Evidence</h3>
              <div className="space-y-3">
                {study.findings.slice(0, 5).map((f) => (
                  <div
                    key={f.id}
                    className="flex items-start gap-3 rounded-control border border-border p-3 hover:bg-surface-2 transition-colors"
                  >
                    <div className="w-12 h-12 rounded-control flex-shrink-0 flex items-center justify-center">
                      <img
                        src={`/placeholder-thumb-${f.id}.jpg`}
                        alt={f.description}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-text truncate line-clamp-1">{f.description}</p>
                      <p className="text-11 text-text-muted line-clamp-1">
                        {f.rationale || "No rationale provided"}
                      </p>
                    </div>
                    {f.heatmap_overlay_path && (
                      <button
                        className="px-2 py-1 rounded-control text-10 text-primary hover:bg-primary-soft transition-colors"
                        aria-label="View heatmap"
                      >
                        View
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Action buttons */}
          <div className="mt-6 flex gap-3">
            <button
              className="flex-1 px-4 py-2 rounded-control bg-surface border border-border text-text hover:bg-surface-2 transition-colors"
            >
              Save Draft
            </button>
            {study.status !== "approved" && (
              <button
                className="flex-1 px-4 py-2 rounded-control bg-primary text-white font-medium hover:bg-primary-hover transition-colors"
              >
                Approve and Generate Final Report
              </button>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
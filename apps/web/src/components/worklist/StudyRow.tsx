"use client";

import { clsx } from "clsx";
import { StatusBadgeForwardRef as StatusBadge } from "@/components/ui/StatusBadge";
import { ChevronRight, AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import type { ForwardRefExoticComponent, RefAttributes } from "react";
import { formatDistanceToNow, parseISO } from "date-fns";

interface StudyRowProps {
  study: {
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
  };
  onClick: () => void;
  isProcessing?: boolean;
}

export const StudyRow = ({
  study,
  onClick,
  isProcessing,
}: StudyRowProps) => {
  const statusMap: Record<string, StatusBadge["kind"]> = {
    processing: "study-processing",
    draft_ready: "study-draft_ready",
    in_review: "study-in_review",
    approved: "study-approved",
    failed: "study-failed",
    queued: "study-processing",
  };

  const statusKind = statusMap[study.status] || "study-draft_ready";

  const ageSex = [study.patient_age ? `${study.patient_age}y` : null, study.patient_sex]
    .filter(Boolean)
    .join(" • ");

  const relativeTime = formatDistanceToNow(parseISO(study.created_at), { addSuffix: true });

  return (
    <tr
      className={clsx(
        "cursor-pointer transition-colors",
        isProcessing ? "bg-primary-soft/30" : "hover:bg-surface-2"
      )}
      onClick={onClick}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick();
        }
      }}
    >
      <td className="px-4 py-3">
        <div className="w-12 h-12 rounded-control bg-surface-2 flex items-center justify-center overflow-hidden flex-shrink-0">
          <span className="font-mono text-10 text-text-muted">CXR</span>
        </div>
      </td>
      <td className="px-4 py-3 font-mono text-13 text-text">{study.accession_no}</td>
      <td className="px-4 py-3">
        <div>
          <p className="font-medium text-text">{study.patient_ref}</p>
          {ageSex && <p className="text-12 text-text-muted">{ageSex}</p>}
        </div>
      </td>
      <td className="px-4 py-3 text-13 text-text-muted whitespace-nowrap">
        <span title={parseISO(study.created_at).toLocaleString()}>{relativeTime}</span>
      </td>
      <td className="px-4 py-3">
        <StatusBadge kind={statusKind} />
      </td>
      <td className="px-4 py-3">
        <div className="flex items-center gap-1">
          {study.counts.supported > 0 && (
            <StatusBadge kind="supported" showLabel={false} className="px-2 py-0.5 text-11" />
          )}
          {study.counts.uncertain > 0 && (
            <StatusBadge kind="uncertain" showLabel={false} className="px-2 py-0.5 text-11" />
          )}
          {study.counts.removed > 0 && (
            <StatusBadge kind="removed" showLabel={false} className="px-2 py-0.5 text-11" />
          )}
        </div>
      </td>
      <td className="px-4 py-3 text-13 text-text-muted">{study.uploaded_by.full_name}</td>
      <td className="px-4 py-3 text-right">
        {isProcessing && study.job && (
          <div className="flex items-center justify-end gap-2">
            <div className="w-32 h-2 bg-surface-2 rounded-full overflow-hidden">
              <div
                className="h-full bg-primary transition-all duration-300"
                style={{ width: `${study.job.progress}%` }}
              />
            </div>
            <span className="text-11 text-text-muted font-mono w-10 text-right">
              {study.job.stage}
            </span>
            <Loader2 className="h-4 w-4 text-primary animate-spin" />
          </div>
        )}
        {!isProcessing && study.status === "failed" && (
          <div className="flex items-center justify-end gap-1 text-status-removed-fg">
            <AlertCircle className="h-4 w-4" />
            <span className="text-13">Failed</span>
          </div>
        )}
        {!isProcessing && study.status === "approved" && (
          <div className="flex items-center justify-end gap-1 text-status-supported-fg">
            <CheckCircle2 className="h-4 w-4" />
            <span className="text-13">Approved</span>
          </div>
        )}
        {!isProcessing && !["failed", "approved"].includes(study.status) && (
          <ChevronRight className="h-4 w-4 text-text-muted mx-auto" />
        )}
      </td>
    </tr>
  );
};

StudyRow.displayName = "StudyRow";
export const StudyRowForwardRef = StudyRow as ForwardRefExoticComponent<
  StudyRowProps & RefAttributes<HTMLTableRowElement>
>;
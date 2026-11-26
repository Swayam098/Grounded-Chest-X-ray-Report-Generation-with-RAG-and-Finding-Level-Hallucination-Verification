"use client";

import { clsx } from "clsx";
import { CheckCircle2, HelpCircle, XCircle, Info } from "lucide-react";
import type { ForwardRefExoticComponent, RefAttributes } from "react";

export type StatusKind =
  | "supported"
  | "uncertain"
  | "removed"
  | "info"
  | "study-uploaded"
  | "study-processing"
  | "study-draft_ready"
  | "study-in_review"
  | "study-approved"
  | "study-failed";

interface StatusBadgeProps {
  kind: StatusKind;
  showLabel?: boolean;
  className?: string;
}

const statusConfig: Record<
  StatusKind,
  {
    icon: typeof CheckCircle2;
    label: string;
    classes: string;
    borderStyle: "solid" | "dashed" | "none";
  }
> = {
  supported: {
    icon: CheckCircle2,
    label: "Supported",
    classes: "text-status-supported-fg bg-status-supported-bg border-status-supported-border",
    borderStyle: "solid",
  },
  uncertain: {
    icon: HelpCircle,
    label: "Uncertain",
    classes: "text-status-uncertain-fg bg-status-uncertain-bg border-status-uncertain-border",
    borderStyle: "dashed",
  },
  removed: {
    icon: XCircle,
    label: "Removed",
    classes: "text-status-removed-fg bg-status-removed-bg border-status-removed-border",
    borderStyle: "solid",
  },
  info: {
    icon: Info,
    label: "Info",
    classes: "text-status-info-fg bg-status-info-bg border-status-info-border",
    borderStyle: "solid",
  },
  "study-uploaded": {
    icon: Info,
    label: "Uploaded",
    classes: "text-status-info-fg bg-status-info-bg border-status-info-border",
    borderStyle: "solid",
  },
  "study-processing": {
    icon: HelpCircle,
    label: "Processing",
    classes: "text-status-uncertain-fg bg-status-uncertain-bg border-status-uncertain-border",
    borderStyle: "dashed",
  },
  "study-draft_ready": {
    icon: CheckCircle2,
    label: "Ready for review",
    classes: "text-status-supported-fg bg-status-supported-bg border-status-supported-border",
    borderStyle: "solid",
  },
  "study-in_review": {
    icon: HelpCircle,
    label: "In review",
    classes: "text-status-uncertain-fg bg-status-uncertain-bg border-status-uncertain-border",
    borderStyle: "dashed",
  },
  "study-approved": {
    icon: CheckCircle2,
    label: "Approved",
    classes: "text-status-supported-fg bg-status-supported-bg border-status-supported-border",
    borderStyle: "solid",
  },
  "study-failed": {
    icon: XCircle,
    label: "Failed",
    classes: "text-status-removed-fg bg-status-removed-bg border-status-removed-border",
    borderStyle: "solid",
  },
};

export const StatusBadge = (
  { kind, showLabel = true, className }: StatusBadgeProps,
  ref: React.Ref<HTMLSpanElement>
) => {
  const config = statusConfig[kind];

  return (
    <span
      ref={ref}
      className={clsx(
        "inline-flex items-center gap-1.5 rounded-control px-2 py-0.5 text-12 font-medium border",
        config.borderStyle === "dashed" && "border-[1px] border-dashed",
        config.borderStyle === "solid" && "border",
        config.classes,
        className
      )}
    >
      <config.icon className="h-3.5 w-3.5 flex-shrink-0" aria-hidden="true" />
      {showLabel && <span>{config.label}</span>}
    </span>
  );
};

StatusBadge.displayName = "StatusBadge";
export const StatusBadgeForwardRef = StatusBadge as ForwardRefExoticComponent<
  StatusBadgeProps & RefAttributes<HTMLSpanElement>
>;
"use client";

import { clsx } from "clsx";
import { CheckCircle2, Loader2, AlertCircle, ChevronRight } from "lucide-react";
import type { ForwardRefExoticComponent, RefAttributes } from "react";

interface StageProgressProps {
  stage: string;
  progress: number;
  stages?: string[];
  className?: string;
}

const defaultStages = ["preprocessing", "retrieval", "generation", "verification", "finalizing"];

const stageLabels: Record<string, string> = {
  preprocessing: "Preprocessing",
  retrieval: "Retrieval",
  generation: "Generation",
  verification: "Verification",
  finalizing: "Finalizing",
};

export const StageProgress = ({
  stage,
  progress,
  stages = defaultStages,
  className,
}: StageProgressProps) => {
  const currentIndex = stages.indexOf(stage);
  const isComplete = currentIndex === stages.length - 1 && progress >= 100;

  return (
    <div className={clsx("flex items-center gap-2", className)}>
      <div className="flex items-center gap-1.5">
        {stages.map((s, i) => {
          const isCurrent = i === currentIndex;
          const isPast = i < currentIndex;
          const label = stageLabels[s] || s;

          return (
            <div key={s} className="flex items-center gap-1">
              <div className="flex items-center gap-1">
                {isPast && <CheckCircle2 className="h-4 w-4 text-status-supported-fg" />}
                {isCurrent && !isComplete && <Loader2 className="h-4 w-4 text-primary animate-spin" />}
                {isCurrent && isComplete && <CheckCircle2 className="h-4 w-4 text-status-supported-fg" />}
                {!isPast && !isCurrent && (
                  <div className="w-4 h-4 rounded-full border border-border flex-shrink-0" />
                )}
                <span
                  className={clsx(
                    "text-11 font-mono whitespace-nowrap",
                    isPast ? "text-status-supported-fg" : isCurrent ? "text-text font-medium" : "text-text-muted"
                  )}
                >
                  {label}
                </span>
              </div>
              {i < stages.length - 1 && (
                <div
                  className={clsx(
                    "h-0.5 flex-1 max-w-16 transition-colors",
                    isPast ? "bg-status-supported-fg" : "bg-border"
                  )}
                />
              )}
            </div>
          );
        })}
      </div>
      <div className="w-24 h-2 bg-surface-2 rounded-full overflow-hidden flex-shrink-0">
        <div
          className={clsx(
            "h-full rounded-full transition-all duration-300",
            isComplete ? "bg-status-supported-fg" : "bg-primary"
          )}
          style={{ width: `${Math.min(progress, 100)}%` }}
        />
      </div>
      <span className="text-11 font-mono text-text-muted w-10 text-right">
        {Math.round(progress)}%
      </span>
    </div>
  );
};

StageProgress.displayName = "StageProgress";
export const StageProgressForwardRef = StageProgress as ForwardRefExoticComponent<
  StageProgressProps & RefAttributes<HTMLDivElement>
>;
"use client";

import { clsx } from "clsx";
import type { ForwardRefExoticComponent, RefAttributes } from "react";

interface ConfidenceMeterProps {
  value: number; // 0-1
  size?: "sm" | "md" | "lg";
  showValue?: boolean;
  className?: string;
  "aria-label"?: string;
}

const sizeConfig = {
  sm: { height: "h-1.5", radius: "rounded-full", fontSize: "text-10" },
  md: { height: "h-2", radius: "rounded-full", fontSize: "text-12" },
  lg: { height: "h-3", radius: "rounded-full", fontSize: "text-13" },
};

export const ConfidenceMeter = (
  { value, size = "md", showValue = false, className, "aria-label": ariaLabel }: ConfidenceMeterProps,
  ref: React.Ref<HTMLDivElement>
) => {
  const clampedValue = Math.max(0, Math.min(1, value));
  const percentage = Math.round(clampedValue * 100);
  const config = sizeConfig[size];

  // Determine color based on value
  let colorClass = "bg-status-supported-fg";
  if (clampedValue < 0.4) {
    colorClass = "bg-status-removed-fg";
  } else if (clampedValue < 0.7) {
    colorClass = "bg-status-uncertain-fg";
  }

  return (
    <div
      ref={ref}
      className={clsx("inline-flex items-center gap-2", className)}
      role="progressbar"
      aria-valuenow={percentage}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={ariaLabel ?? `Confidence ${percentage}%`}
    >
      <div className={clsx("relative w-24 flex-1 max-w-32", config.height, config.radius, "bg-surface-2 border border-border overflow-hidden")}>
        <div
          className={clsx(
            "h-full transition-all duration-200 ease-out",
            colorClass,
            config.radius
          )}
          style={{ width: `${percentage}%` }}
        />
      </div>
      {showValue && (
        <span className={clsx("tabular-nums font-medium whitespace-nowrap", config.fontSize, "text-text-muted")}>
          {percentage}%
        </span>
      )}
    </div>
  );
};

ConfidenceMeter.displayName = "ConfidenceMeter";
export const ConfidenceMeterForwardRef = ConfidenceMeter as ForwardRefExoticComponent<
  ConfidenceMeterProps & RefAttributes<HTMLDivElement>
>;
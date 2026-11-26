"use client";

import { clsx } from "clsx";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import type { ForwardRefExoticComponent, RefAttributes } from "react";
import { ConfidenceMeterForwardRef as ConfidenceMeter } from "./ConfidenceMeter";

interface KpiCardProps {
  title: string;
  value: string | number;
  delta?: number; // percentage change vs previous period
  deltaLabel?: string; // e.g., "vs last 30d"
  sparklineData?: number[];
  icon?: React.ReactNode;
  className?: string;
}

export const KpiCard = (
  { title, value, delta, deltaLabel, sparklineData, icon, className }: KpiCardProps,
  ref: React.Ref<HTMLDivElement>
) => {
  let DeltaIconComponent: typeof TrendingUp | typeof TrendingDown | typeof Minus = Minus;
  let deltaClass = "text-text-muted";
  let deltaText = "—";

  if (delta !== undefined && delta !== null) {
    if (delta > 0) {
      DeltaIconComponent = TrendingUp;
      deltaClass = "text-status-supported-fg";
      deltaText = `+${delta.toFixed(1)}%`;
    } else if (delta < 0) {
      DeltaIconComponent = TrendingDown;
      deltaClass = "text-status-removed-fg";
      deltaText = `${delta.toFixed(1)}%`;
    } else {
      DeltaIconComponent = Minus;
      deltaClass = "text-text-muted";
      deltaText = "0%";
    }
  }

  return (
    <div
      ref={ref}
      className={clsx(
        "rounded-card p-4 bg-surface border border-border flex flex-col gap-2",
        className
      )}
    >
      <div className="flex items-start justify-between">
        <div className="flex-1 min-w-0">
          <p className="text-13 text-text-muted font-medium truncate">{title}</p>
          <p className="text-24 font-semibold text-text tabular-nums mt-1">{value}</p>
        </div>
        {icon && <div className="text-text-muted ml-4 flex-shrink-0">{icon}</div>}
      </div>

      {sparklineData && sparklineData.length > 0 && (
        <div className="h-16 w-full" aria-hidden="true">
          <svg viewBox="0 0 100 100" className="w-full h-full" preserveAspectRatio="none">
            <polyline
              fill="none"
              stroke="var(--primary)"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={sparklineData
                .map((v, i) => `${(i / (sparklineData.length - 1)) * 100},${100 - v * 100}`)
                .join(" ")}
            />
          </svg>
        </div>
      )}

      <div className="flex items-center gap-1.5 text-12">
        <DeltaIconComponent className={clsx(deltaClass, "h-3.5 w-3.5 flex-shrink-0")} aria-hidden="true" />
        <span className={deltaClass}>{deltaText}</span>
        {deltaLabel && <span className="text-text-muted">{deltaLabel}</span>}
      </div>
    </div>
  );
};

KpiCard.displayName = "KpiCard";
export const KpiCardForwardRef = KpiCard as ForwardRefExoticComponent<
  KpiCardProps & RefAttributes<HTMLDivElement>
>;
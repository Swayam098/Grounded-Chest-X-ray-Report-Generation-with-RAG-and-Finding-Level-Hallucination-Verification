"use client";

import { clsx } from "clsx";
import type { ForwardRefExoticComponent, RefAttributes } from "react";

interface SignalBar {
  label: string;
  value: number; // 0-1
  tooltip?: string;
}

interface SignalBarsProps {
  signals: SignalBar[];
  size?: "sm" | "md";
  className?: string;
}

const sizeConfig = {
  sm: { height: "h-1.5", gap: "gap-1", fontSize: "text-10", labelWidth: "w-20" },
  md: { height: "h-2", gap: "gap-1.5", fontSize: "text-12", labelWidth: "w-24" },
};

export const SignalBars = (
  { signals, size = "md", className }: SignalBarsProps,
  ref: React.Ref<HTMLDivElement>
) => {
  const config = sizeConfig[size];

  return (
    <div ref={ref} className={clsx("flex flex-col", config.gap, className)} role="list" aria-label="Signal breakdown">
      {signals.map((signal, index) => (
        <div key={index} className="flex items-center gap-2" role="listitem">
          <span className={clsx("text-text-muted whitespace-nowrap", config.fontSize, config.labelWidth)}>
            {signal.label}
          </span>
          <div className="flex-1 relative" style={{ minWidth: 0 }}>
            <div className={clsx("w-full", config.height, "rounded-full bg-surface-2 border border-border overflow-hidden")}>
              <div
                className={clsx(
                  "h-full rounded-full transition-all duration-200 ease-out",
                  signal.value >= 0.7
                    ? "bg-status-supported-fg"
                    : signal.value >= 0.4
                    ? "bg-status-uncertain-fg"
                    : "bg-status-removed-fg"
                )}
                style={{ width: `${Math.round(Math.max(0, Math.min(1, signal.value)) * 100)}%` }}
              />
            </div>
            {signal.tooltip && (
              <span className="absolute -top-7 left-0 text-10 text-text-muted bg-surface px-1.5 py-0.5 rounded-control border border-border whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                {signal.tooltip}
              </span>
            )}
          </div>
          <span className={clsx("tabular-nums font-medium whitespace-nowrap text-text", config.fontSize)}>
            {Math.round(Math.max(0, Math.min(1, signal.value)) * 100)}%
          </span>
        </div>
      ))}
    </div>
  );
};

SignalBars.displayName = "SignalBars";
export const SignalBarsForwardRef = SignalBars as ForwardRefExoticComponent<
  SignalBarsProps & RefAttributes<HTMLDivElement>
>;
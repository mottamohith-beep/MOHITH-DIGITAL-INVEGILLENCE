import { useState } from "react";
import type { AnomalyChartPoint } from "../types/forensics";

interface AnomalyChartProps {
  points: AnomalyChartPoint[];
}

export function AnomalyChart({ points }: AnomalyChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (points.length === 0) {
    return (
      <div className="flex h-48 items-center justify-center rounded-[4px] border border-[#E4E4E0] bg-[#F7F7F5] text-xs text-[#5C5C58]">
        No timeline events recorded for chart range.
      </div>
    );
  }

  const maxTotal = Math.max(...points.map((p) => p.total_events), 1);
  const activePoint = hoveredIdx !== null ? points[hoveredIdx] : null;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5 text-[#0A0A0A]">
            <span className="h-2.5 w-2.5 rounded-[2px] bg-[#0A0A0A]" aria-hidden="true" />
            Verified / Baseline
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#B91C1C]">
            <span className="h-2.5 w-2.5 rounded-[2px] bg-[#B91C1C]" aria-hidden="true" />
            Anomaly
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#B45309]">
            <span className="h-2.5 w-2.5 rounded-[2px] bg-[#B45309]" aria-hidden="true" />
            Missing/conflicting
          </span>
        </div>
        <div className="font-mono text-[11px] text-[#5C5C58]">
          {activePoint
            ? `${activePoint.date}: ${activePoint.total_events} events (${activePoint.anomalies} anomaly, ${activePoint.conflicts} conflict)`
            : "Hover a day bar for event breakdown"}
        </div>
      </div>

      <div className="relative rounded-[4px] border border-[#E4E4E0] bg-[#FFFFFF] px-4 pb-3 pt-5">
        <div className="flex h-44 items-end justify-between gap-3 border-b border-[#E4E4E0] pb-2">
          {points.map((point, idx) => {
            const baseline = Math.max(
              0,
              point.total_events - point.anomalies - point.conflicts
            );
            const totalPct = Math.round((point.total_events / maxTotal) * 100);
            const anomalyPct =
              point.total_events > 0 ? (point.anomalies / point.total_events) * 100 : 0;
            const conflictPct =
              point.total_events > 0 ? (point.conflicts / point.total_events) * 100 : 0;
            const baselinePct = Math.max(0, 100 - anomalyPct - conflictPct);

            return (
              <div
                key={point.date}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="group flex h-full flex-1 flex-col items-center justify-end"
              >
                <div className="mb-1 font-mono text-[11px] text-[#5C5C58]">
                  {point.total_events}
                </div>
                <div
                  className={`flex w-full max-w-[44px] flex-col justify-end overflow-hidden rounded-[4px] border transition-colors ${
                    hoveredIdx === idx ? "border-[#0A0A0A]" : "border-transparent"
                  }`}
                  style={{ height: `${Math.max(totalPct, 12)}%` }}
                >
                  {point.anomalies > 0 && (
                    <div
                      className="w-full bg-[#B91C1C]"
                      style={{ height: `${anomalyPct}%` }}
                      title={`${point.anomalies} anomaly`}
                    />
                  )}
                  {point.conflicts > 0 && (
                    <div
                      className="w-full bg-[#B45309]"
                      style={{ height: `${conflictPct}%` }}
                      title={`${point.conflicts} missing/conflicting`}
                    />
                  )}
                  {baseline > 0 && (
                    <div
                      className="w-full bg-[#0A0A0A]"
                      style={{ height: `${baselinePct}%` }}
                      title={`${baseline} verified/baseline`}
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-2 flex items-center justify-between gap-3">
          {points.map((point) => (
            <div key={point.date} className="flex-1 text-center">
              <div className="font-mono text-[11px] font-medium text-[#0A0A0A]">
                {point.label}
              </div>
              <div className="font-mono text-[10px] text-[#5C5C58]">{point.date}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

import type { ReactNode } from "react";
import { AlertCircle, Inbox, RefreshCw } from "lucide-react";

export function LoadingPanel({ label = "Loading forensic telemetry..." }: { label?: string }) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-xs font-mono text-[#5C5C58]">
        <RefreshCw className="h-3.5 w-3.5 animate-spin" />
        <span>{label}</span>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((slot) => (
          <div
            key={slot}
            className="h-24 rounded-[4px] border border-[#E4E4E0] bg-[#FFFFFF] p-4"
          >
            <div className="h-3 w-24 animate-pulse rounded-[4px] bg-[#E4E4E0]" />
            <div className="mt-4 h-6 w-16 animate-pulse rounded-[4px] bg-[#E4E4E0]" />
          </div>
        ))}
      </div>
      <div className="h-64 animate-pulse rounded-[4px] border border-[#E4E4E0] bg-[#FFFFFF]" />
    </div>
  );
}

export function ErrorPanel({
  title = "Unable to reach forensic backend",
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="rounded-[4px] border border-[#FECACA] bg-[#FFFFFF] p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#B91C1C]" strokeWidth={1.75} />
          <div>
            <h2 className="text-sm font-semibold text-[#0A0A0A]">{title}</h2>
            <p className="mt-1 text-xs text-[#5C5C58] font-mono">{message}</p>
          </div>
        </div>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 self-start rounded-[4px] border border-[#0A0A0A] bg-[#0A0A0A] px-3 py-1.5 text-xs font-medium text-[#FFFFFF] hover:bg-[#262624]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        )}
      </div>
    </div>
  );
}

export function EmptyPanel({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[4px] border border-[#E4E4E0] bg-[#FFFFFF] px-6 py-12 text-center">
      <Inbox className="h-7 w-7 text-[#5C5C58]" strokeWidth={1.5} />
      <h3 className="mt-3 text-sm font-semibold text-[#0A0A0A]">{title}</h3>
      <p className="mt-1 max-w-md text-xs text-[#5C5C58]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

import { AlertTriangle, CheckCircle2, ShieldAlert } from "lucide-react";
import type { EvidenceStatus } from "../types/forensics";

interface StatusBadgeProps {
  status: EvidenceStatus;
  compact?: boolean;
}

const STATUS_STYLES: Record<
  EvidenceStatus,
  {
    label: string;
    container: string;
    dot: string;
    Icon: typeof CheckCircle2;
  }
> = {
  verified: {
    label: "Hash verified",
    container: "bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]",
    dot: "bg-[#15803D]",
    Icon: CheckCircle2,
  },
  anomaly: {
    label: "Anomaly",
    container: "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]",
    dot: "bg-[#B91C1C]",
    Icon: ShieldAlert,
  },
  missing_conflict: {
    label: "Missing/conflicting",
    container: "bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]",
    dot: "bg-[#B45309]",
    Icon: AlertTriangle,
  },
};

export function StatusBadge({ status, compact = false }: StatusBadgeProps) {
  const cfg = STATUS_STYLES[status] ?? STATUS_STYLES.missing_conflict;
  const Icon = cfg.Icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-[4px] border px-2 py-0.5 text-xs font-medium leading-tight whitespace-nowrap ${cfg.container}`}
    >
      {compact ? (
        <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} aria-hidden="true" />
      ) : (
        <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      )}
      <span>{cfg.label}</span>
    </span>
  );
}

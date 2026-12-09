import { ArrowUpRight, Check, Copy, Lock, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { formatBytes, formatUtcTimestamp } from "../api/client";
import type { OverviewData } from "../types/forensics";
import { AnomalyChart } from "../components/AnomalyChart";
import { EmptyPanel, ErrorPanel, LoadingPanel } from "../components/StatePanels";
import { StatusBadge } from "../components/StatusBadge";

interface OverviewPageProps {
  data: OverviewData | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onOpenVaultCase: (caseId: string, evidenceId?: string) => void;
}

export function OverviewPage({
  data,
  loading,
  error,
  onRetry,
  onOpenVaultCase,
}: OverviewPageProps) {
  const [copiedHash, setCopiedHash] = useState<string | null>(null);

  const handleCopy = async (hash: string) => {
    try {
      await navigator.clipboard.writeText(hash);
      setCopiedHash(hash);
      window.setTimeout(() => setCopiedHash(null), 1500);
    } catch {
      // Clipboard unavailable in restricted browser context
    }
  };

  if (loading) {
    return <LoadingPanel label="Loading Demo data forensic overview..." />;
  }

  if (error) {
    return (
      <ErrorPanel
        title="Overview telemetry unavailable"
        message={error}
        onRetry={onRetry}
      />
    );
  }

  if (!data) {
    return (
      <EmptyPanel
        title="No overview data"
        description="The shared Demo data case could not be located."
      />
    );
  }

  const { demo_case, stats, integrity, anomaly_chart, evidence_integrity_list, recent_timeline } =
    data;

  const verifiedPct =
    integrity.total > 0 ? Math.round((integrity.verified / integrity.total) * 100) : 0;
  const anomalyPct =
    integrity.total > 0 ? Math.round((integrity.anomaly / integrity.total) * 100) : 0;
  const conflictPct = Math.max(0, 100 - verifiedPct - anomalyPct);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-[#E4E4E0] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight text-[#0A0A0A]">
              Investigation Overview
            </h1>
            <span className="rounded-[4px] border border-[#0A0A0A] bg-[#0A0A0A] px-2 py-0.5 font-mono text-[11px] font-medium uppercase tracking-wider text-[#FFFFFF]">
              Demo data
            </span>
          </div>
          <p className="mt-1 text-sm text-[#5C5C58]">
            Scoped to shared sample case{" "}
            <span className="font-mono font-medium text-[#0A0A0A]">{demo_case.id}</span> —{" "}
            {demo_case.title}. All charts, integrity metrics, and timeline events match 1:1.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onOpenVaultCase(demo_case.id)}
          className="inline-flex items-center gap-1.5 self-start rounded-[4px] border border-[#0A0A0A] bg-[#0A0A0A] px-3.5 py-2 text-xs font-medium text-[#FFFFFF] hover:bg-[#262624]"
        >
          <span>Open Case in Vault</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Stat Cards */}
      <section aria-label="Case summary statistics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-[4px] border border-[#E4E4E0] bg-[#FFFFFF] p-4">
          <div className="text-xs font-medium uppercase tracking-wider text-[#5C5C58]">
            Total Evidence Items
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#0A0A0A]">
            {stats.total_evidence}
          </div>
          <div className="mt-2 text-xs text-[#5C5C58]">
            Immutable originals sealed in vault
          </div>
        </div>

        <div className="rounded-[4px] border border-[#E4E4E0] bg-[#FFFFFF] p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium uppercase tracking-wider text-[#5C5C58]">
              Anomalies Flagged
            </span>
            <StatusBadge status="anomaly" compact />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#0A0A0A]">
            {stats.anomalies_detected}
          </div>
          <div className="mt-2 text-xs text-[#5C5C58]">
            Artifacts showing anomalous activity
          </div>
        </div>

        <div className="rounded-[4px] border border-[#E4E4E0] bg-[#FFFFFF] p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium uppercase tracking-wider text-[#5C5C58]">
              SHA-256 Integrity
            </span>
            <StatusBadge status="verified" compact />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#0A0A0A]">
            {stats.hash_verified_count} / {stats.total_evidence}
          </div>
          <div className="mt-2 flex items-center gap-2 text-xs text-[#5C5C58]">
            <span>{stats.missing_conflict_count} missing/conflicting</span>
          </div>
        </div>

        <div className="rounded-[4px] border border-[#E4E4E0] bg-[#FFFFFF] p-4">
          <div className="text-xs font-medium uppercase tracking-wider text-[#5C5C58]">
            Chain of Custody Events
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#0A0A0A]">
            {stats.custody_events}
          </div>
          <div className="mt-2 text-xs text-[#5C5C58]">
            Across {stats.timeline_events} correlated timeline events
          </div>
        </div>
      </section>

      {/* Active Cases Table */}
      <section className="rounded-[4px] border border-[#E4E4E0] bg-[#FFFFFF]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E4E0] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-[#0A0A0A]">Active Cases</h2>
            <span className="rounded-[4px] border border-[#E4E4E0] bg-[#F7F7F5] px-2 py-0.5 font-mono text-[11px] text-[#5C5C58]">
              Demo data
            </span>
          </div>
          <span className="text-xs text-[#5C5C58]">
            Overview displays the shared reference case only
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#E4E4E0] bg-[#F7F7F5] text-xs font-medium uppercase tracking-wider text-[#5C5C58]">
                <th className="px-5 py-2.5">Case ID</th>
                <th className="px-5 py-2.5">Investigation Title</th>
                <th className="px-5 py-2.5">Lead Investigator</th>
                <th className="px-5 py-2.5">Artifacts</th>
                <th className="px-5 py-2.5">Integrity Summary</th>
                <th className="px-5 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-[#E4E4E0] last:border-b-0">
                <td className="px-5 py-3.5 font-mono text-xs font-medium text-[#0A0A0A]">
                  {demo_case.id}
                </td>
                <td className="px-5 py-3.5">
                  <div className="font-medium text-[#0A0A0A]">{demo_case.title}</div>
                  <div className="mt-0.5 line-clamp-1 max-w-md text-xs text-[#5C5C58]">
                    {demo_case.description}
                  </div>
                </td>
                <td className="px-5 py-3.5 text-xs text-[#0A0A0A]">
                  {demo_case.lead_investigator}
                </td>
                <td className="px-5 py-3.5 font-mono text-xs text-[#0A0A0A]">
                  {demo_case.evidence_count} items
                </td>
                <td className="px-5 py-3.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusBadge status="verified" compact />
                    <span className="font-mono text-xs text-[#0A0A0A]">
                      {demo_case.verified_count}
                    </span>
                    <StatusBadge status="anomaly" compact />
                    <span className="font-mono text-xs text-[#0A0A0A]">
                      {demo_case.anomaly_count}
                    </span>
                    <StatusBadge status="missing_conflict" compact />
                    <span className="font-mono text-xs text-[#0A0A0A]">
                      {demo_case.conflict_count}
                    </span>
                  </div>
                </td>
                <td className="px-5 py-3.5 text-right">
                  <button
                    type="button"
                    onClick={() => onOpenVaultCase(demo_case.id)}
                    className="inline-flex items-center gap-1 rounded-[4px] border border-[#E4E4E0] bg-[#FFFFFF] px-2.5 py-1 text-xs font-medium text-[#0A0A0A] hover:border-[#0A0A0A]"
                  >
                    Inspect
                    <ArrowUpRight className="h-3 w-3" />
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Anomaly Chart + SHA-256 Integrity Status */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <section className="rounded-[4px] border border-[#E4E4E0] bg-[#FFFFFF] p-5 xl:col-span-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#0A0A0A]">
                Anomaly &amp; Event Activity
              </h2>
              <p className="mt-0.5 text-xs text-[#5C5C58]">
                Daily forensic event distribution for {demo_case.id} ({stats.timeline_events}{" "}
                events)
              </p>
            </div>
            <span className="rounded-[4px] border border-[#E4E4E0] bg-[#F7F7F5] px-2 py-0.5 font-mono text-[11px] text-[#5C5C58]">
              UTC
            </span>
          </div>
          <AnomalyChart points={anomaly_chart} />
        </section>

        <section className="rounded-[4px] border border-[#E4E4E0] bg-[#FFFFFF] p-5 xl:col-span-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#0A0A0A]">
                SHA-256 Integrity Status
              </h2>
              <p className="mt-0.5 text-xs text-[#5C5C58]">
                Cryptographic digest status across {integrity.total} sealed artifacts
              </p>
            </div>
            <ShieldCheck className="h-4 w-4 text-[#0A0A0A]" strokeWidth={1.75} />
          </div>

          {/* Segmented flat bar (no gradients) */}
          <div className="mb-3 flex h-2.5 w-full overflow-hidden rounded-[4px] border border-[#E4E4E0] bg-[#F7F7F5]">
            <div
              className="bg-[#15803D]"
              style={{ width: `${verifiedPct}%` }}
              title={`Hash verified: ${integrity.verified}`}
            />
            <div
              className="bg-[#B91C1C]"
              style={{ width: `${anomalyPct}%` }}
              title={`Anomaly: ${integrity.anomaly}`}
            />
            <div
              className="bg-[#B45309]"
              style={{ width: `${conflictPct}%` }}
              title={`Missing/conflicting: ${integrity.missing_conflict}`}
            />
          </div>

          <div className="mb-4 flex flex-wrap items-center gap-3 text-xs">
            <span className="inline-flex items-center gap-1.5">
              <StatusBadge status="verified" compact />
              <span className="font-mono font-medium">{integrity.verified}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <StatusBadge status="anomaly" compact />
              <span className="font-mono font-medium">{integrity.anomaly}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <StatusBadge status="missing_conflict" compact />
              <span className="font-mono font-medium">{integrity.missing_conflict}</span>
            </span>
          </div>

          <div className="max-h-56 overflow-y-auto rounded-[4px] border border-[#E4E4E0]">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 border-b border-[#E4E4E0] bg-[#F7F7F5] text-[11px] uppercase tracking-wider text-[#5C5C58]">
                <tr>
                  <th className="px-3 py-2">ID</th>
                  <th className="px-3 py-2">Artifact</th>
                  <th className="px-3 py-2">SHA-256</th>
                  <th className="px-3 py-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {evidence_integrity_list.map((ev) => (
                  <tr
                    key={ev.id}
                    className="border-b border-[#E4E4E0] last:border-b-0 hover:bg-[#F7F7F5]"
                  >
                    <td className="px-3 py-2 font-mono font-medium text-[#0A0A0A]">
                      <button
                        type="button"
                        onClick={() => onOpenVaultCase(demo_case.id, ev.id)}
                        className="underline decoration-[#E4E4E0] underline-offset-2 hover:decoration-[#0A0A0A]"
                      >
                        {ev.id}
                      </button>
                    </td>
                    <td className="px-3 py-2">
                      <div className="font-medium text-[#0A0A0A]">{ev.filename}</div>
                      <div className="flex items-center gap-1.5 text-[11px] text-[#5C5C58]">
                        <span className="font-mono">{ev.evidence_type}</span>
                        <span>·</span>
                        <span>{formatBytes(ev.size_bytes)}</span>
                        {ev.is_immutable && (
                          <>
                            <span>·</span>
                            <Lock className="h-3 w-3" />
                          </>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2 font-mono text-[11px] text-[#5C5C58]">
                      <button
                        type="button"
                        onClick={() => handleCopy(ev.sha256_hash)}
                        className="inline-flex items-center gap-1 hover:text-[#0A0A0A]"
                        title={`Copy full SHA-256: ${ev.sha256_hash}`}
                      >
                        <span>{ev.sha256_hash.slice(0, 12)}…</span>
                        {copiedHash === ev.sha256_hash ? (
                          <Check className="h-3 w-3 text-[#15803D]" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                      </button>
                    </td>
                    <td className="px-3 py-2">
                      <StatusBadge status={ev.status} compact />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Recent Timeline */}
      <section className="rounded-[4px] border border-[#E4E4E0] bg-[#FFFFFF]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E4E0] px-5 py-3.5">
          <div>
            <h2 className="text-sm font-semibold text-[#0A0A0A]">Recent Timeline</h2>
            <p className="text-xs text-[#5C5C58]">
              Chronological events linked to source evidence in {demo_case.id}
            </p>
          </div>
          <span className="font-mono text-xs text-[#5C5C58]">
            {recent_timeline.length} events
          </span>
        </div>

        <div className="divide-y divide-[#E4E4E0]">
          {recent_timeline.map((event) => (
            <div
              key={event.id}
              className="flex flex-col gap-2 px-5 py-3.5 sm:flex-row sm:items-start sm:justify-between"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs text-[#5C5C58]">
                    {formatUtcTimestamp(event.timestamp)}
                  </span>
                  <StatusBadge status={event.severity} compact />
                  {event.evidence_id && (
                    <button
                      type="button"
                      onClick={() => onOpenVaultCase(demo_case.id, event.evidence_id ?? undefined)}
                      className="rounded-[4px] border border-[#E4E4E0] bg-[#F7F7F5] px-1.5 py-0.5 font-mono text-[11px] font-medium text-[#0A0A0A] hover:border-[#0A0A0A]"
                    >
                      {event.evidence_id}
                    </button>
                  )}
                </div>
                <div className="text-sm font-medium text-[#0A0A0A]">{event.title}</div>
                <p className="text-xs text-[#5C5C58]">{event.summary}</p>
              </div>
              <div className="shrink-0 font-mono text-[11px] text-[#5C5C58]">
                Actor: {event.actor}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

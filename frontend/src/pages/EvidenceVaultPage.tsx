import {
  Check,
  Copy,
  FileCheck2,
  FolderPlus,
  Lock,
  RefreshCw,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  ApiError,
  computeFileSha256,
  createCase,
  fetchCaseEvidence,
  fetchCases,
  fetchEvidenceDetail,
  formatBytes,
  formatUtcTimestamp,
  uploadEvidence,
  verifyEvidence,
} from "../api/client";
import { EmptyPanel, ErrorPanel, LoadingPanel } from "../components/StatePanels";
import { StatusBadge } from "../components/StatusBadge";
import type {
  CaseSummary,
  EvidenceDetail,
  EvidenceItem,
  VerifyResult,
} from "../types/forensics";

const ACCEPTED_EXTENSIONS =
  ".log,.txt,.eml,.msg,.mbox,.pcap,.pcapng,.csv,.json,.xml,.pdf";

interface EvidenceVaultPageProps {
  initialCaseId?: string;
  initialEvidenceId?: string;
}

export function EvidenceVaultPage({
  initialCaseId,
  initialEvidenceId,
}: EvidenceVaultPageProps) {
  const [cases, setCases] = useState<CaseSummary[]>([]);
  const [selectedCaseId, setSelectedCaseId] = useState<string>(initialCaseId ?? "");
  const [evidenceList, setEvidenceList] = useState<EvidenceItem[]>([]);
  const [selectedEvidence, setSelectedEvidence] = useState<EvidenceDetail | null>(null);

  const [loadingCases, setLoadingCases] = useState(true);
  const [loadingEvidence, setLoadingEvidence] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Create Case form state
  const [showCreateCase, setShowCreateCase] = useState(false);
  const [newCaseTitle, setNewCaseTitle] = useState("");
  const [newCaseInvestigator, setNewCaseInvestigator] = useState("Det. Elena Rostova");
  const [newCaseDesc, setNewCaseDesc] = useState("");
  const [creatingCase, setCreatingCase] = useState(false);
  const [caseError, setCaseError] = useState<string | null>(null);

  // Evidence Upload form state
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [clientSha256, setClientSha256] = useState<string>("");
  const [hashingFile, setHashingFile] = useState(false);
  const [simulateTamper, setSimulateTamper] = useState(false);
  const [collectedBy, setCollectedBy] = useState("Det. Elena Rostova");
  const [sourceSystem, setSourceSystem] = useState("Forensic Acquisition Host");
  const [uploadNotes, setUploadNotes] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadBanner, setUploadBanner] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);

  // Integrity check & clipboard state
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [verifyFeedback, setVerifyFeedback] = useState<VerifyResult | null>(null);
  const [copiedSha, setCopiedSha] = useState<string | null>(null);

  const loadCases = useCallback(async (preferredCaseId?: string) => {
    setLoadingCases(true);
    setError(null);
    try {
      const list = await fetchCases();
      setCases(list);
      if (list.length > 0) {
        setSelectedCaseId((prev) => {
          if (preferredCaseId && list.some((c) => c.id === preferredCaseId)) {
            return preferredCaseId;
          }
          if (prev && list.some((c) => c.id === prev)) {
            return prev;
          }
          return list[0].id;
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load forensic cases.");
    } finally {
      setLoadingCases(false);
    }
  }, []);

  const loadEvidence = useCallback(async (caseId: string, focusEvidenceId?: string) => {
    if (!caseId) return;
    setLoadingEvidence(true);
    setError(null);
    try {
      const items = await fetchCaseEvidence(caseId);
      setEvidenceList(items);

      const targetId =
        focusEvidenceId && items.some((i) => i.id === focusEvidenceId)
          ? focusEvidenceId
          : items[0]?.id;

      if (targetId) {
        setLoadingDetail(true);
        const detail = await fetchEvidenceDetail(targetId);
        setSelectedEvidence(detail);
        setLoadingDetail(false);
      } else {
        setSelectedEvidence(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load case evidence.");
    } finally {
      setLoadingEvidence(false);
      setLoadingDetail(false);
    }
  }, []);

  useEffect(() => {
    void loadCases(initialCaseId);
  }, [initialCaseId, loadCases]);

  useEffect(() => {
    if (selectedCaseId) {
      setVerifyFeedback(null);
      void loadEvidence(
        selectedCaseId,
        selectedCaseId === initialCaseId ? initialEvidenceId : undefined
      );
    }
  }, [selectedCaseId, initialCaseId, initialEvidenceId, loadEvidence]);

  const handleSelectEvidence = async (evidenceId: string) => {
    setLoadingDetail(true);
    setVerifyFeedback(null);
    try {
      const detail = await fetchEvidenceDetail(evidenceId);
      setSelectedEvidence(detail);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load evidence details.");
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleFilePicked = async (file: File | null) => {
    setUploadBanner(null);
    setUploadFile(file);
    setClientSha256("");
    if (!file) return;

    setHashingFile(true);
    try {
      const digest = await computeFileSha256(file);
      setClientSha256(digest);
    } catch {
      setUploadBanner({
        kind: "error",
        text: "Failed to compute client-side SHA-256 digest in browser.",
      });
    } finally {
      setHashingFile(false);
    }
  };

  const handleUploadSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedCaseId || !uploadFile || !clientSha256) return;

    setUploading(true);
    setUploadBanner(null);
    const digestToSend = simulateTamper
      ? (clientSha256.startsWith("0") ? "f" : "0") + clientSha256.slice(1)
      : clientSha256;

    try {
      const created = await uploadEvidence(selectedCaseId, {
        file: uploadFile,
        clientSha256: digestToSend,
        collectedBy,
        sourceSystem,
        notes: uploadNotes,
      });
      setUploadBanner({
        kind: "success",
        text: `Ingested ${created.id} (${created.filename}) — client & server SHA-256 matched and sealed read-only.`,
      });
      setUploadFile(null);
      setClientSha256("");
      setUploadNotes("");
      setSimulateTamper(false);

      await loadCases(selectedCaseId);
      await loadEvidence(selectedCaseId, created.id);
    } catch (err) {
      const msg =
        err instanceof ApiError || err instanceof Error
          ? err.message
          : "Upload rejected by server.";
      setUploadBanner({ kind: "error", text: msg });
    } finally {
      setUploading(false);
    }
  };

  const handleCreateCase = async (e: FormEvent) => {
    e.preventDefault();
    if (!newCaseTitle.trim() || !newCaseInvestigator.trim()) return;
    setCreatingCase(true);
    setCaseError(null);
    try {
      const created = await createCase({
        title: newCaseTitle,
        lead_investigator: newCaseInvestigator,
        description: newCaseDesc,
      });
      setNewCaseTitle("");
      setNewCaseDesc("");
      setShowCreateCase(false);
      await loadCases(created.id);
      setSelectedCaseId(created.id);
    } catch (err) {
      setCaseError(err instanceof Error ? err.message : "Failed to create case.");
    } finally {
      setCreatingCase(false);
    }
  };

  const handleVerifyIntegrity = async (evidenceId: string) => {
    setVerifyingId(evidenceId);
    setVerifyFeedback(null);
    try {
      const result = await verifyEvidence(evidenceId, collectedBy || "Investigator");
      setVerifyFeedback(result);
      await loadEvidence(selectedCaseId, evidenceId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Integrity verification failed.");
    } finally {
      setVerifyingId(null);
    }
  };

  const copyHash = async (hash: string) => {
    try {
      await navigator.clipboard.writeText(hash);
      setCopiedSha(hash);
      window.setTimeout(() => setCopiedSha(null), 1500);
    } catch {
      // Clipboard blocked
    }
  };

  const currentCase = cases.find((c) => c.id === selectedCaseId);

  if (loadingCases) {
    return <LoadingPanel label="Loading Evidence Vault cases..." />;
  }

  if (error && cases.length === 0) {
    return (
      <ErrorPanel
        title="Evidence Vault unavailable"
        message={error}
        onRetry={() => void loadCases()}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Case Switcher */}
      <div className="flex flex-col gap-4 border-b border-[#E4E4E0] pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#0A0A0A]">
            Evidence Vault
          </h1>
          <p className="mt-1 text-sm text-[#5C5C58]">
            Client-side SHA-256 pre-verification, server hash enforcement, read-only immutable
            storage, and append-only chain of custody.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedCaseId}
            onChange={(e) => setSelectedCaseId(e.target.value)}
            aria-label="Select investigation case"
            className="rounded-[4px] border border-[#E4E4E0] bg-[#FFFFFF] px-3 py-2 text-xs font-medium text-[#0A0A0A] focus:border-[#0A0A0A] focus:outline-none"
          >
            {cases.map((c) => (
              <option key={c.id} value={c.id}>
                {c.id} · {c.title} {c.is_demo ? "(Demo data)" : ""}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowCreateCase((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#0A0A0A] bg-[#0A0A0A] px-3 py-2 text-xs font-medium text-[#FFFFFF] hover:bg-[#262624]"
          >
            <FolderPlus className="h-3.5 w-3.5" />
            <span>New Case</span>
          </button>
        </div>
      </div>

      {/* Create Case Drawer */}
      {showCreateCase && (
        <section className="rounded-[4px] border border-[#0A0A0A] bg-[#FFFFFF] p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#0A0A0A]">
              Create Investigation Case
            </h2>
            <button
              type="button"
              onClick={() => setShowCreateCase(false)}
              className="rounded-[4px] p-1 text-[#5C5C58] hover:text-[#0A0A0A]"
              aria-label="Close create case panel"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <form onSubmit={handleCreateCase} className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#0A0A0A]">
                Case Title *
              </label>
              <input
                type="text"
                required
                minLength={3}
                value={newCaseTitle}
                onChange={(e) => setNewCaseTitle(e.target.value)}
                placeholder="e.g., Finance Wire Spoofing Intrusion"
                className="mt-1 w-full rounded-[4px] border border-[#E4E4E0] bg-[#FFFFFF] px-3 py-2 text-xs text-[#0A0A0A] focus:border-[#0A0A0A] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0A0A0A]">
                Lead Investigator *
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={newCaseInvestigator}
                onChange={(e) => setNewCaseInvestigator(e.target.value)}
                className="mt-1 w-full rounded-[4px] border border-[#E4E4E0] bg-[#FFFFFF] px-3 py-2 text-xs text-[#0A0A0A] focus:border-[#0A0A0A] focus:outline-none"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#0A0A0A]">
                Case Scope &amp; Summary
              </label>
              <textarea
                rows={2}
                value={newCaseDesc}
                onChange={(e) => setNewCaseDesc(e.target.value)}
                placeholder="Initial incident summary, affected systems, and preservation scope..."
                className="mt-1 w-full rounded-[4px] border border-[#E4E4E0] bg-[#FFFFFF] px-3 py-2 text-xs text-[#0A0A0A] focus:border-[#0A0A0A] focus:outline-none"
              />
            </div>
            {caseError && (
              <div className="md:col-span-2 rounded-[4px] border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#B91C1C]">
                {caseError}
              </div>
            )}
            <div className="flex items-center gap-2 md:col-span-2">
              <button
                type="submit"
                disabled={creatingCase}
                className="rounded-[4px] border border-[#0A0A0A] bg-[#0A0A0A] px-4 py-2 text-xs font-medium text-[#FFFFFF] hover:bg-[#262624] disabled:opacity-50"
              >
                {creatingCase ? "Creating..." : "Create Case"}
              </button>
              <button
                type="button"
                onClick={() => setShowCreateCase(false)}
                className="rounded-[4px] border border-[#E4E4E0] bg-[#FFFFFF] px-4 py-2 text-xs font-medium text-[#0A0A0A] hover:border-[#0A0A0A]"
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Selected Case Metadata Strip */}
      {currentCase && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-[#E4E4E0] bg-[#FFFFFF] px-5 py-3.5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold text-[#0A0A0A]">
                {currentCase.id}
              </span>
              <span className="text-sm font-semibold text-[#0A0A0A]">
                {currentCase.title}
              </span>
              {currentCase.is_demo && (
                <span className="rounded-[4px] border border-[#0A0A0A] bg-[#0A0A0A] px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#FFFFFF]">
                  Demo data
                </span>
              )}
            </div>
            {currentCase.description && (
              <p className="mt-1 text-xs text-[#5C5C58]">{currentCase.description}</p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3 font-mono text-xs text-[#5C5C58]">
            <span>Lead: {currentCase.lead_investigator}</span>
            <span>·</span>
            <span>{currentCase.evidence_count} artifacts</span>
          </div>
        </div>
      )}

      {error && (
        <ErrorPanel title="Vault operation error" message={error} onRetry={() => void loadEvidence(selectedCaseId)} />
      )}

      {/* Upload Evidence Panel */}
      <section className="rounded-[4px] border border-[#E4E4E0] bg-[#FFFFFF] p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[#0A0A0A]">
              Ingest Evidence Artifact
            </h2>
            <p className="mt-0.5 text-xs text-[#5C5C58]">
              Supported: Logs (.log/.txt), Emails (.eml/.msg/.mbox), PCAP (.pcap/.pcapng),
              CSV, JSON, XML, PDF.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#E4E4E0] bg-[#F7F7F5] px-2.5 py-1 font-mono text-[11px] text-[#0A0A0A]">
            <Lock className="h-3 w-3" />
            Originals Never Modified
          </span>
        </div>

        <form onSubmit={handleUploadSubmit} className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <label className="block text-xs font-medium text-[#0A0A0A]">
              Evidence File *
            </label>
            <input
              type="file"
              accept={ACCEPTED_EXTENSIONS}
              onChange={(e) => void handleFilePicked(e.target.files?.[0] ?? null)}
              className="mt-1 block w-full rounded-[4px] border border-[#E4E4E0] bg-[#F7F7F5] px-3 py-2 text-xs text-[#0A0A0A] file:mr-3 file:rounded-[4px] file:border file:border-[#0A0A0A] file:bg-[#0A0A0A] file:px-2.5 file:py-1 file:text-xs file:font-medium file:text-[#FFFFFF]"
            />
            {hashingFile && (
              <div className="mt-2 font-mono text-[11px] text-[#5C5C58]">
                Computing client-side SHA-256 via Web Crypto...
              </div>
            )}
            {uploadFile && clientSha256 && (
              <div className="mt-2 rounded-[4px] border border-[#E4E4E0] bg-[#F7F7F5] p-2.5">
                <div className="flex items-center justify-between text-[11px] text-[#5C5C58]">
                  <span>Client Pre-Upload SHA-256</span>
                  <span className="font-mono">{formatBytes(uploadFile.size)}</span>
                </div>
                <div className="mt-1 break-all font-mono text-[11px] font-medium text-[#0A0A0A]">
                  {clientSha256}
                </div>
                <label className="mt-2 flex items-center gap-2 text-[11px] text-[#5C5C58]">
                  <input
                    type="checkbox"
                    checked={simulateTamper}
                    onChange={(e) => setSimulateTamper(e.target.checked)}
                    className="rounded-[2px] border-[#E4E4E0]"
                  />
                  <span>Simulate tampered digest (test server rejection)</span>
                </label>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-7">
            <div>
              <label className="block text-xs font-medium text-[#0A0A0A]">
                Collected By *
              </label>
              <input
                type="text"
                required
                value={collectedBy}
                onChange={(e) => setCollectedBy(e.target.value)}
                className="mt-1 w-full rounded-[4px] border border-[#E4E4E0] bg-[#FFFFFF] px-3 py-2 text-xs text-[#0A0A0A] focus:border-[#0A0A0A] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0A0A0A]">
                Source System / Host *
              </label>
              <input
                type="text"
                required
                value={sourceSystem}
                onChange={(e) => setSourceSystem(e.target.value)}
                className="mt-1 w-full rounded-[4px] border border-[#E4E4E0] bg-[#FFFFFF] px-3 py-2 text-xs text-[#0A0A0A] focus:border-[#0A0A0A] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#0A0A0A]">
                Chain of Custody Notes
              </label>
              <input
                type="text"
                value={uploadNotes}
                onChange={(e) => setUploadNotes(e.target.value)}
                placeholder="Acquisition method, write-blocker ID, or collection context..."
                className="mt-1 w-full rounded-[4px] border border-[#E4E4E0] bg-[#FFFFFF] px-3 py-2 text-xs text-[#0A0A0A] focus:border-[#0A0A0A] focus:outline-none"
              />
            </div>
            <div className="flex items-end sm:col-span-2">
              <button
                type="submit"
                disabled={!uploadFile || !clientSha256 || hashingFile || uploading}
                className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#0A0A0A] bg-[#0A0A0A] px-4 py-2 text-xs font-medium text-[#FFFFFF] hover:bg-[#262624] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>
                  {uploading ? "Verifying & Sealing..." : "Verify SHA-256 & Ingest"}
                </span>
              </button>
            </div>
          </div>
        </form>

        {uploadBanner && (
          <div
            className={`mt-4 rounded-[4px] border px-3.5 py-2.5 text-xs ${
              uploadBanner.kind === "success"
                ? "border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]"
                : "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]"
            }`}
          >
            {uploadBanner.text}
          </div>
        )}
      </section>

      {/* Inventory Table + Detail & Chain of Custody */}
      {loadingEvidence ? (
        <LoadingPanel label="Loading case artifacts..." />
      ) : evidenceList.length === 0 ? (
        <EmptyPanel
          title="No evidence artifacts in this case yet"
          description="Upload a log, email, PCAP, CSV, JSON, XML, or PDF file above. Client-side SHA-256 will be verified on ingest."
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Evidence Inventory */}
          <section className="rounded-[4px] border border-[#E4E4E0] bg-[#FFFFFF] xl:col-span-7">
            <div className="flex items-center justify-between border-b border-[#E4E4E0] px-5 py-3.5">
              <h2 className="text-sm font-semibold text-[#0A0A0A]">
                Evidence Inventory
              </h2>
              <span className="font-mono text-xs text-[#5C5C58]">
                {evidenceList.length} artifacts
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E4E4E0] bg-[#F7F7F5] text-[11px] uppercase tracking-wider text-[#5C5C58]">
                    <th className="px-4 py-2.5">Evidence ID</th>
                    <th className="px-4 py-2.5">Artifact</th>
                    <th className="px-4 py-2.5">SHA-256</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5 text-right">Verify</th>
                  </tr>
                </thead>
                <tbody>
                  {evidenceList.map((ev) => {
                    const isSelected = selectedEvidence?.id === ev.id;
                    return (
                      <tr
                        key={ev.id}
                        onClick={() => void handleSelectEvidence(ev.id)}
                        className={`cursor-pointer border-b border-[#E4E4E0] last:border-b-0 ${
                          isSelected ? "bg-[#F7F7F5]" : "hover:bg-[#F7F7F5]"
                        }`}
                      >
                        <td className="px-4 py-3 font-mono font-semibold text-[#0A0A0A]">
                          {ev.id}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-[#0A0A0A]">{ev.filename}</div>
                          <div className="mt-0.5 flex items-center gap-1.5 font-mono text-[11px] text-[#5C5C58]">
                            <span className="rounded-[4px] border border-[#E4E4E0] bg-[#FFFFFF] px-1.5 py-0.2">
                              {ev.evidence_type}
                            </span>
                            <span>{formatBytes(ev.size_bytes)}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-[#5C5C58]">
                          {ev.sha256_hash.slice(0, 14)}…
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={ev.status} compact />
                        </td>
                        <td
                          className="px-4 py-3 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            disabled={verifyingId === ev.id}
                            onClick={() => void handleVerifyIntegrity(ev.id)}
                            className="inline-flex items-center gap-1 rounded-[4px] border border-[#E4E4E0] bg-[#FFFFFF] px-2.5 py-1 text-[11px] font-medium text-[#0A0A0A] hover:border-[#0A0A0A] disabled:opacity-50"
                          >
                            <RefreshCw
                              className={`h-3 w-3 ${
                                verifyingId === ev.id ? "animate-spin" : ""
                              }`}
                            />
                            <span>Verify</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Evidence Detail & Chain of Custody */}
          <section className="rounded-[4px] border border-[#E4E4E0] bg-[#FFFFFF] p-5 xl:col-span-5">
            {loadingDetail ? (
              <LoadingPanel label="Loading artifact chain of custody..." />
            ) : !selectedEvidence ? (
              <EmptyPanel
                title="Select an artifact"
                description="Choose an evidence item from the inventory to inspect its SHA-256 digest and chain of custody."
              />
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#E4E4E0] pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-semibold text-[#0A0A0A]">
                        {selectedEvidence.id}
                      </span>
                      <StatusBadge status={selectedEvidence.status} />
                    </div>
                    <div className="mt-1 text-sm font-medium text-[#0A0A0A]">
                      {selectedEvidence.filename}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={verifyingId === selectedEvidence.id}
                    onClick={() => void handleVerifyIntegrity(selectedEvidence.id)}
                    className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#0A0A0A] bg-[#0A0A0A] px-3 py-1.5 text-xs font-medium text-[#FFFFFF] hover:bg-[#262624] disabled:opacity-50"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>Re-verify Disk Hash</span>
                  </button>
                </div>

                {verifyFeedback && verifyFeedback.evidence_id === selectedEvidence.id && (
                  <div
                    className={`rounded-[4px] border px-3 py-2 text-xs ${
                      verifyFeedback.matches
                        ? "border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]"
                        : "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]"
                    }`}
                  >
                    <div className="font-medium">{verifyFeedback.message}</div>
                    <div className="mt-1 font-mono text-[11px]">
                      Checked: {formatUtcTimestamp(verifyFeedback.checked_at)}
                    </div>
                  </div>
                )}

                <div className="rounded-[4px] border border-[#E4E4E0] bg-[#F7F7F5] p-3">
                  <div className="flex items-center justify-between text-[11px] font-medium text-[#5C5C58]">
                    <span>ORIGINAL SHA-256 DIGEST</span>
                    <button
                      type="button"
                      onClick={() => void copyHash(selectedEvidence.sha256_hash)}
                      className="inline-flex items-center gap-1 text-[#0A0A0A]"
                    >
                      {copiedSha === selectedEvidence.sha256_hash ? (
                        <>
                          <Check className="h-3 w-3 text-[#15803D]" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                  <div className="mt-1 break-all font-mono text-xs text-[#0A0A0A]">
                    {selectedEvidence.sha256_hash}
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-[#5C5C58]">
                    <span className="inline-flex items-center gap-1 text-[#0A0A0A]">
                      <Lock className="h-3 w-3" />
                      {selectedEvidence.is_immutable
                        ? "Read-only original sealed"
                        : "Write attribute warning"}
                    </span>
                    <span className="font-mono">
                      Ingested: {formatUtcTimestamp(selectedEvidence.ingested_at)}
                    </span>
                  </div>
                </div>

                <dl className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <dt className="text-[#5C5C58]">Collected By</dt>
                    <dd className="mt-0.5 font-medium text-[#0A0A0A]">
                      {selectedEvidence.collected_by}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#5C5C58]">Source System</dt>
                    <dd className="mt-0.5 font-mono text-[#0A0A0A]">
                      {selectedEvidence.source_system}
                    </dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-[#5C5C58]">Assessment / Notes</dt>
                    <dd className="mt-0.5 text-[#0A0A0A]">
                      {selectedEvidence.status_reason || selectedEvidence.notes || "—"}
                    </dd>
                  </div>
                </dl>

                {/* Append-only Chain of Custody */}
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#0A0A0A]">
                      <FileCheck2 className="h-3.5 w-3.5" />
                      Chain of Custody ({selectedEvidence.custody_logs.length})
                    </h3>
                  </div>

                  <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                    {selectedEvidence.custody_logs.map((entry) => (
                      <div
                        key={entry.id}
                        className="rounded-[4px] border border-[#E4E4E0] bg-[#FFFFFF] p-3 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="rounded-[4px] border border-[#E4E4E0] bg-[#F7F7F5] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#0A0A0A]">
                            {entry.action}
                          </span>
                          <span className="font-mono text-[11px] text-[#5C5C58]">
                            {formatUtcTimestamp(entry.timestamp)}
                          </span>
                        </div>
                        <p className="mt-1.5 text-[#0A0A0A]">{entry.details}</p>
                        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-[#5C5C58]">
                          <span>Actor: {entry.actor}</span>
                          <span>SHA: {entry.sha256_snapshot.slice(0, 12)}…</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

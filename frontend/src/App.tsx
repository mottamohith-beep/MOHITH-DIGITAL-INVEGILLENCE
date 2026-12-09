import { Menu } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { fetchOverview } from "./api/client";
import { Sidebar, type ActivePage } from "./components/Sidebar";
import { EvidenceVaultPage } from "./pages/EvidenceVaultPage";
import { OverviewPage } from "./pages/OverviewPage";
import type { OverviewData } from "./types/forensics";

export function App() {
  const [activePage, setActivePage] = useState<ActivePage>("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [overviewData, setOverviewData] = useState<OverviewData | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewError, setOverviewError] = useState<string | null>(null);

  const [vaultTarget, setVaultTarget] = useState<{
    caseId?: string;
    evidenceId?: string;
  }>({});

  const loadOverview = useCallback(async () => {
    setOverviewLoading(true);
    setOverviewError(null);
    try {
      const data = await fetchOverview();
      setOverviewData(data);
    } catch (err) {
      setOverviewError(
        err instanceof Error
          ? err.message
          : "Could not load overview from FastAPI backend."
      );
    } finally {
      setOverviewLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const handleOpenVaultCase = (caseId: string, evidenceId?: string) => {
    setVaultTarget({ caseId, evidenceId });
    setActivePage("vault");
  };

  return (
    <div className="flex min-h-screen bg-[#F7F7F5] text-[#0A0A0A]">
      <Sidebar
        activePage={activePage}
        onSelectPage={setActivePage}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar for mobile menu & lab indicator */}
        <header className="flex items-center justify-between border-b border-[#E4E4E0] bg-[#FFFFFF] px-4 py-3 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-[4px] border border-[#E4E4E0] bg-[#FFFFFF] p-1.5 text-[#0A0A0A] lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 text-xs">
              <span className="font-mono uppercase tracking-wider text-[#5C5C58]">
                DIGITAL INTELLIGENCE
              </span>
              <span className="text-[#E4E4E0]">/</span>
              <span className="font-medium text-[#0A0A0A]">
                {activePage === "overview" ? "Overview" : "Evidence Vault"}
              </span>
            </div>
          </div>

          <div className="font-mono text-[11px] text-[#5C5C58]">
            PHASE 1 · IMMUTABLE FORENSIC LAB
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 lg:px-8">
          {activePage === "overview" ? (
            <OverviewPage
              data={overviewData}
              loading={overviewLoading}
              error={overviewError}
              onRetry={() => void loadOverview()}
              onOpenVaultCase={handleOpenVaultCase}
            />
          ) : (
            <EvidenceVaultPage
              initialCaseId={vaultTarget.caseId}
              initialEvidenceId={vaultTarget.evidenceId}
            />
          )}
        </main>
      </div>
    </div>
  );
}

export default App;

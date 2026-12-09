import { Archive, LayoutDashboard, ShieldCheck, X } from "lucide-react";

export type ActivePage = "overview" | "vault";

interface SidebarProps {
  activePage: ActivePage;
  onSelectPage: (page: ActivePage) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: { id: ActivePage; label: string; subtitle: string; Icon: typeof LayoutDashboard }[] =
  [
    {
      id: "overview",
      label: "Overview",
      subtitle: "Case telemetry & integrity",
      Icon: LayoutDashboard,
    },
    {
      id: "vault",
      label: "Evidence Vault",
      subtitle: "Immutable ingest & custody",
      Icon: Archive,
    },
  ];

export function Sidebar({
  activePage,
  onSelectPage,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const content = (
    <div className="flex h-full w-64 flex-col bg-[#0A0A0A] text-[#FFFFFF]">
      <div className="flex items-center justify-between border-b border-[#262624] px-5 py-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-[4px] border border-[#333330] bg-[#141413]">
            <ShieldCheck className="h-4 w-4 text-[#FFFFFF]" strokeWidth={1.75} />
          </div>
          <div>
            <div className="text-xs font-semibold tracking-[0.12em] text-[#FFFFFF]">
              DIGITAL INTELLIGENCE
            </div>
            <div className="font-mono text-[10px] tracking-wider text-[#A1A19A]">
              FORENSIC LAB · PHASE 1
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="rounded-[4px] p-1 text-[#A1A19A] hover:bg-[#1C1C1A] hover:text-[#FFFFFF] lg:hidden"
          aria-label="Close navigation menu"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-4" aria-label="Primary navigation">
        <div className="px-2 pb-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[#7A7A74]">
          Modules
        </div>
        {NAV_ITEMS.map(({ id, label, subtitle, Icon }) => {
          const isActive = activePage === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                onSelectPage(id);
                onCloseMobile();
              }}
              className={`flex w-full items-start gap-3 rounded-[4px] border px-3 py-2.5 text-left transition-colors ${
                isActive
                  ? "border-[#383834] bg-[#1A1A18] text-[#FFFFFF]"
                  : "border-transparent text-[#B8B8B0] hover:border-[#262624] hover:bg-[#121210] hover:text-[#FFFFFF]"
              }`}
            >
              <Icon className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
              <div className="min-w-0">
                <div className="text-sm font-medium leading-tight">{label}</div>
                <div className="mt-0.5 text-[11px] text-[#8E8E87]">{subtitle}</div>
              </div>
            </button>
          );
        })}
      </nav>

      <div className="border-t border-[#262624] px-5 py-4 text-xs text-[#A1A19A]">
        <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#7A7A74]">
          Vault Policy
        </div>
        <div className="mt-1.5 leading-relaxed text-[#D4D4CC]">
          Originals sealed read-only. SHA-256 enforced client &amp; server side.
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent black sidebar */}
      <aside className="hidden shrink-0 lg:block">{content}</aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-[#0A0A0A]/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 flex h-full">{content}</div>
        </div>
      )}
    </>
  );
}

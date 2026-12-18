import {
  AlertTriangle,
  BookOpen,
  CheckSquare,
  ChevronRight,
  LayoutGrid,
  Menu,
  Plus,
  Server,
  X,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';

export type NavSection = 'overview' | 'incidents' | 'actions' | 'services' | 'runbooks';

export interface BreadcrumbItem {
  label: string;
  onClick?: () => void;
}

interface LayoutProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  breadcrumbs: BreadcrumbItem[];
  primaryAction: {
    label: string;
    onClick: () => void;
  };
  openIncidentCount?: number;
  children: ReactNode;
}

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: typeof LayoutGrid }> = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'incidents', label: 'Incidents', icon: AlertTriangle },
  { id: 'actions', label: 'Action items', icon: CheckSquare },
  { id: 'services', label: 'Services', icon: Server },
  { id: 'runbooks', label: 'Runbooks', icon: BookOpen },
];

export function Layout({
  activeSection,
  onNavigate,
  breadcrumbs,
  primaryAction,
  openIncidentCount,
  children,
}: LayoutProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const handleSelect = (section: NavSection) => {
    onNavigate(section);
    setMobileNavOpen(false);
  };

  const renderNavLinks = () => (
    <nav className="flex flex-col gap-1 px-3 py-4" aria-label="Primary">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = activeSection === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => handleSelect(item.id)}
            aria-current={active ? 'page' : undefined}
            className={`flex h-10 w-full items-center justify-between gap-3 rounded-md px-3 text-left text-sm transition-colors whitespace-nowrap shrink-0 ${
              active
                ? 'bg-slate-200/80 font-semibold text-slate-900'
                : 'font-medium text-slate-600 hover:bg-slate-200/50 hover:text-slate-900'
            }`}
          >
            <span className="flex items-center gap-2.5 whitespace-nowrap">
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
            </span>
            {item.id === 'incidents' && typeof openIncidentCount === 'number' && openIncidentCount > 0 ? (
              <span className="font-mono text-xs tabular-nums text-slate-600">
                {openIncidentCount}
              </span>
            ) : null}
          </button>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-slate-200 bg-slate-100/70 lg:flex">
        <div className="flex h-14 items-center border-b border-slate-200 px-5">
          <button
            type="button"
            onClick={() => handleSelect('overview')}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Runlog
          </button>
        </div>
        <div className="flex-1 overflow-y-auto">{renderNavLinks()}</div>
        <div className="border-t border-slate-200 px-5 py-3.5 text-xs text-slate-500">
          Incident &amp; runbook desk
        </div>
      </aside>

      {/* Mobile slide-over navigation */}
      {mobileNavOpen ? (
        <div
          className="fixed inset-0 z-40 flex bg-slate-900/40 lg:hidden"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setMobileNavOpen(false);
            }
          }}
        >
          <aside className="flex w-64 max-w-[80vw] flex-col bg-slate-100 shadow-xl">
            <div className="flex h-14 items-center justify-between border-b border-slate-200 px-5">
              <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
                Runlog
              </span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close navigation"
                className="flex h-10 w-10 items-center justify-center rounded-md text-slate-600 hover:bg-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">{renderNavLinks()}</div>
          </aside>
        </div>
      ) : null}

      {/* Main workspace column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 lg:px-8">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-sm">
              {breadcrumbs.map((crumb, index) => {
                const isLast = index === breadcrumbs.length - 1;
                return (
                  <span key={`${crumb.label}-${index}`} className="flex min-w-0 items-center gap-1.5">
                    {index > 0 ? (
                      <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                    ) : null}
                    {crumb.onClick && !isLast ? (
                      <button
                        type="button"
                        onClick={crumb.onClick}
                        className="truncate text-slate-500 transition-colors hover:text-slate-900 whitespace-nowrap"
                      >
                        {crumb.label}
                      </button>
                    ) : (
                      <span className="truncate font-medium text-slate-900 whitespace-nowrap">
                        {crumb.label}
                      </span>
                    )}
                  </span>
                );
              })}
            </nav>
          </div>

          <button
            type="button"
            onClick={primaryAction.onClick}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{primaryAction.label}</span>
          </button>
        </header>

        <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}

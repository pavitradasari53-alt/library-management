import { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  LayoutDashboard,
  ArrowLeftRight,
  Users,
  BarChart3,
  Plus,
  Menu,
  X,
} from 'lucide-react';
import { api, formatCurrency } from './api';
import type { AppView, DashboardData } from './types';
import { OverviewView } from './components/OverviewView';
import { CatalogView } from './components/CatalogView';
import { CirculationView } from './components/CirculationView';
import { MembersView } from './components/MembersView';
import { ReportsView } from './components/ReportsView';
import { IssueBookModal } from './components/IssueBookModal';
import { Toast, type ToastMessage } from './components/Toast';

const NAV_ITEMS: { id: AppView; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'catalog', label: 'Catalog', icon: BookOpen },
  { id: 'circulation', label: 'Circulation', icon: ArrowLeftRight },
  { id: 'members', label: 'Members', icon: Users },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
];

const VIEW_TITLES: Record<AppView, string> = {
  overview: 'Overview',
  catalog: 'Catalog',
  circulation: 'Circulation',
  members: 'Members',
  reports: 'Reports',
};

export default function App() {
  const [view, setView] = useState<AppView>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [refreshSignal, setRefreshSignal] = useState(0);

  const [issueOpen, setIssueOpen] = useState(false);
  const [issueBookId, setIssueBookId] = useState<number | null>(null);
  const [issueMemberId, setIssueMemberId] = useState<number | null>(null);

  const [addBookSignal, setAddBookSignal] = useState(0);
  const [addMemberSignal, setAddMemberSignal] = useState(0);

  const [toast, setToast] = useState<ToastMessage | null>(null);

  const notify = useCallback((tone: 'success' | 'error', text: string) => {
    setToast({ id: Date.now(), tone, text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(timer);
  }, [toast]);

  const loadDashboard = useCallback(async () => {
    try {
      const data = await api.getDashboard();
      setDashboard(data);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to reach library server.');
    } finally {
      setDashboardLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard, refreshSignal]);

  const bumpRefresh = useCallback(() => {
    setRefreshSignal((n) => n + 1);
  }, []);

  const openIssueModal = useCallback((bookId?: number | null, memberId?: number | null) => {
    setIssueBookId(bookId ?? null);
    setIssueMemberId(memberId ?? null);
    setIssueOpen(true);
  }, []);

  const handleReturnLoan = useCallback(
    async (loanId: number) => {
      try {
        const res = await api.returnLoan(loanId);
        const fineMsg =
          res.loan.fine_amount > 0 ? ` · Overdue fine ${formatCurrency(res.loan.fine_amount)} applied.` : '';
        notify('success', `Returned "${res.loan.book_title}"${fineMsg}`);
        bumpRefresh();
      } catch (err) {
        notify('error', err instanceof Error ? err.message : 'Failed to return book.');
      }
    },
    [notify, bumpRefresh],
  );

  const handleRenewLoan = useCallback(
    async (loanId: number) => {
      try {
        const res = await api.renewLoan(loanId);
        notify('success', `Renewed "${res.loan.book_title}" through ${res.loan.due_date}.`);
        bumpRefresh();
      } catch (err) {
        notify('error', err instanceof Error ? err.message : 'Failed to renew loan.');
      }
    },
    [notify, bumpRefresh],
  );

  const handleNavigate = (next: AppView) => {
    setView(next);
    setMobileMenuOpen(false);
  };

  const renderPrimaryAction = () => {
    if (view === 'catalog') {
      return (
        <button
          type="button"
          onClick={() => setAddBookSignal((n) => n + 1)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#1B5E4B] hover:bg-[#14493A] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add book
        </button>
      );
    }
    if (view === 'members') {
      return (
        <button
          type="button"
          onClick={() => setAddMemberSignal((n) => n + 1)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#1B5E4B] hover:bg-[#14493A] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add member
        </button>
      );
    }
    return (
      <button
        type="button"
        onClick={() => openIssueModal()}
        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#1B5E4B] hover:bg-[#14493A] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Plus className="w-4 h-4" />
        Issue book
      </button>
    );
  };

  const sidebarContent = (
    <div className="h-full flex flex-col bg-white border-r border-[#E5E7EB]">
      <div className="h-16 px-6 flex items-center justify-between border-b border-[#E5E7EB]">
        <button
          type="button"
          onClick={() => handleNavigate('overview')}
          className="font-display text-xl font-semibold tracking-tight text-[#141A23] whitespace-nowrap shrink-0 cursor-pointer"
        >
          Alderbrook
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded-md text-[#6B7280] hover:bg-[#EEF1F5]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-5 space-y-1" aria-label="Primary navigation">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = view === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => handleNavigate(id)}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-[#ECF4F1] text-[#1B5E4B]'
                  : 'text-[#4B5563] hover:text-[#141A23] hover:bg-[#F7F8FA]'
              }`}
            >
              <span className="flex items-center gap-3">
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#1B5E4B]' : 'text-[#6B7280]'}`} />
                {label}
              </span>
              {id === 'circulation' && dashboard && dashboard.kpis.overdue_count > 0 && (
                <span className="font-mono text-xs tabular-nums text-[#B91C1C]">
                  {dashboard.kpis.overdue_count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-[#E5E7EB]">
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            openIssueModal();
          }}
          className="w-full py-2.5 px-4 text-sm font-medium text-white bg-[#1B5E4B] hover:bg-[#14493A] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
        >
          Quick issue
        </button>
        <p className="mt-3 text-[11px] text-[#6B7280] text-center">
          Alderbrook Library Ledger
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F7F8FA] text-[#141A23]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block lg:w-60 lg:shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden flex bg-[#141A23]/40"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileMenuOpen(false);
          }}
        >
          <aside className="w-64 max-w-[80vw] h-full">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-8 bg-white border-b border-[#E5E7EB] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-[#4B5563] hover:bg-[#EEF1F5] shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-[#6B7280] hidden sm:inline whitespace-nowrap">Alderbrook</span>
              <span className="text-[#D1D5DB] hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-medium text-[#141A23] truncate">{VIEW_TITLES[view]}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">{renderPrimaryAction()}</div>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-6 sm:py-8 max-w-[1320px] w-full mx-auto">
          {view === 'overview' && (
            <OverviewView
              data={dashboard}
              loading={dashboardLoading}
              onNavigate={handleNavigate}
              onOpenIssue={() => openIssueModal()}
              onReturnLoan={handleReturnLoan}
              onRenewLoan={handleRenewLoan}
            />
          )}
          {view === 'catalog' && (
            <CatalogView
              onOpenIssueForBook={(bookId) => openIssueModal(bookId, null)}
              onNotify={notify}
              refreshSignal={refreshSignal}
              addBookSignal={addBookSignal}
            />
          )}
          {view === 'circulation' && (
            <CirculationView
              onOpenIssue={() => openIssueModal()}
              onReturnLoan={handleReturnLoan}
              onRenewLoan={handleRenewLoan}
              onNotify={notify}
              refreshSignal={refreshSignal}
            />
          )}
          {view === 'members' && (
            <MembersView
              onOpenIssueForMember={(memberId) => openIssueModal(null, memberId)}
              onNotify={notify}
              refreshSignal={refreshSignal}
              addMemberSignal={addMemberSignal}
            />
          )}
          {view === 'reports' && (
            <ReportsView onNotify={notify} refreshSignal={refreshSignal} />
          )}
        </main>
      </div>

      <IssueBookModal
        open={issueOpen}
        onClose={() => setIssueOpen(false)}
        defaultBookId={issueBookId}
        defaultMemberId={issueMemberId}
        onIssued={(msg) => {
          notify('success', msg);
          bumpRefresh();
        }}
        onError={(msg) => notify('error', msg)}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}

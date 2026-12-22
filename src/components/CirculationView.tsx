import { useCallback, useEffect, useState } from 'react';
import { Search, RotateCcw, CalendarPlus, Download } from 'lucide-react';
import { api, formatCurrency, formatShortDate } from '../api';
import type { Loan } from '../types';

interface CirculationViewProps {
  onOpenIssue: () => void;
  onReturnLoan: (loanId: number) => void;
  onRenewLoan: (loanId: number) => void;
  onNotify: (tone: 'success' | 'error', text: string) => void;
  refreshSignal: number;
}

const STATUS_TABS = [
  { id: 'all', label: 'All loans' },
  { id: 'active', label: 'Active' },
  { id: 'due_soon', label: 'Due soon' },
  { id: 'overdue', label: 'Overdue' },
  { id: 'returned', label: 'Returned' },
];

export function CirculationView({
  onOpenIssue,
  onReturnLoan,
  onRenewLoan,
  onNotify,
  refreshSignal,
}: CirculationViewProps) {
  const [loans, setLoans] = useState<Loan[]>([]);
  const [fineRate, setFineRate] = useState(0.5);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('active');
  const [query, setQuery] = useState('');

  const loadLoans = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.listLoans({ status: statusFilter, q: query });
      setLoans(res.loans);
      setFineRate(res.daily_fine_rate);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to load circulation log.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, query, onNotify]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadLoans();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadLoans, refreshSignal]);

  const overdueCount = loans.filter((l) => l.status === 'Overdue').length;
  const accruedFines = loans
    .filter((l) => !l.returned_date && l.effective_fine > 0)
    .reduce((acc, l) => acc + l.effective_fine, 0);

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#EEF1F5]">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-white text-[#141A23] shadow-sm'
                  : 'text-[#4B5563] hover:text-[#141A23]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2.5">
          <div className="relative flex-1 sm:w-72">
            <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search title, member, or code…"
              className="w-full h-10 pl-9 pr-3 rounded-lg border border-[#D1D5DB] bg-white text-sm text-[#141A23] placeholder:text-[#9CA3AF] focus:border-[#1B5E4B] focus:outline-none"
            />
          </div>
          <a
            href={statusFilter === 'overdue' ? '/api/exports/overdue.csv' : '/api/exports/loans.csv'}
            download
            className="inline-flex items-center gap-1.5 h-10 px-3.5 text-xs font-medium text-[#141A23] bg-white border border-[#D1D5DB] hover:bg-[#F7F8FA] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </a>
        </div>
      </div>

      {/* Inline summary metadata */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B7280]">
        <div className="tabular-nums flex items-center gap-2 flex-wrap">
          <span>{loading ? 'Updating ledger…' : `${loans.length} record${loans.length === 1 ? '' : 's'}`}</span>
          {!loading && overdueCount > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#B91C1C] font-medium">{overdueCount} overdue</span>
            </>
          )}
          {!loading && accruedFines > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{formatCurrency(accruedFines)} accruing</span>
            </>
          )}
        </div>
        <div className="font-mono tabular-nums">Late fee: {formatCurrency(fineRate)} / day · Max 2 renewals</div>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="h-11 rounded bg-[#EEF1F5] animate-pulse" />
            ))}
          </div>
        ) : loans.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <h3 className="font-display text-lg font-semibold text-[#141A23]">No loans match this view</h3>
            <p className="mt-1.5 text-sm text-[#6B7280]">
              Switch status filters or check out a new book to start a loan record.
            </p>
            <button
              type="button"
              onClick={onOpenIssue}
              className="mt-5 px-4 py-2 text-sm font-medium text-white bg-[#1B5E4B] hover:bg-[#14493A] rounded-lg transition-colors cursor-pointer"
            >
              Issue a book
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E5E7EB] bg-[#F7F8FA] text-xs font-medium text-[#6B7280]">
                  <th className="py-3 px-5">Book</th>
                  <th className="py-3 px-4">Borrower</th>
                  <th className="py-3 px-4">Issued</th>
                  <th className="py-3 px-4">Due / Returned</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Fine</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB] text-sm">
                {loans.map((loan) => {
                  const statusColor =
                    loan.status === 'Overdue'
                      ? 'text-[#B91C1C]'
                      : loan.status === 'Due Soon'
                        ? 'text-[#92400E]'
                        : loan.status === 'Returned'
                          ? 'text-[#6B7280]'
                          : 'text-[#166534]';

                  return (
                    <tr key={loan.id} className="hover:bg-[#F7F8FA] transition-colors">
                      <td className="py-3.5 px-5 max-w-[230px]">
                        <div className="font-medium text-[#141A23] truncate">{loan.book_title}</div>
                        <div className="text-xs text-[#6B7280] font-mono truncate">
                          {loan.call_number}
                          {loan.renewals_count > 0 ? ` · ${loan.renewals_count}x renewed` : ''}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 max-w-[170px]">
                        <div className="text-[#141A23] truncate">{loan.member_name}</div>
                        <div className="text-xs font-mono text-[#6B7280]">{loan.member_code}</div>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-[#6B7280] tabular-nums whitespace-nowrap">
                        {formatShortDate(loan.issued_date)}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs tabular-nums whitespace-nowrap">
                        <div className="text-[#141A23]">{formatShortDate(loan.due_date)}</div>
                        {loan.returned_date && (
                          <div className="text-[#6B7280]">Ret. {formatShortDate(loan.returned_date)}</div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className={`text-xs font-medium ${statusColor}`}>
                          {loan.status === 'Overdue' ? `Overdue (${loan.days_overdue}d)` : loan.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                        {loan.effective_fine > 0 ? (
                          <span className={loan.fine_paid ? 'text-[#6B7280] line-through' : 'text-[#B91C1C] font-medium'}>
                            {formatCurrency(loan.effective_fine)}
                          </span>
                        ) : (
                          <span className="text-[#9CA3AF]">—</span>
                        )}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        {!loan.returned_date ? (
                          <div className="inline-flex items-center gap-1.5">
                            {loan.renewals_count < 2 && (
                              <button
                                type="button"
                                onClick={() => onRenewLoan(loan.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#4B5563] hover:text-[#141A23] hover:bg-[#EEF1F5] rounded-md transition-colors cursor-pointer"
                              >
                                <CalendarPlus className="w-3.5 h-3.5" />
                                Renew
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onReturnLoan(loan.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#1B5E4B] hover:bg-[#ECF4F1] rounded-md transition-colors cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              Return
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-[#9CA3AF]">Completed</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

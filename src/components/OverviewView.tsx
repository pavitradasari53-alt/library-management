import { ArrowRight, RotateCcw, CalendarPlus } from 'lucide-react';
import { formatCurrency, formatRelativeTime, formatShortDate } from '../api';
import type { AppView, DashboardData } from '../types';

interface OverviewViewProps {
  data: DashboardData | null;
  loading: boolean;
  onNavigate: (view: AppView) => void;
  onOpenIssue: () => void;
  onReturnLoan: (loanId: number) => void;
  onRenewLoan: (loanId: number) => void;
}

const HERO_IMAGE = '/src/assets/images/hero_reading_room_1797945834220.jpg';

export function OverviewView({
  data,
  loading,
  onNavigate,
  onOpenIssue,
  onReturnLoan,
  onRenewLoan,
}: OverviewViewProps) {
  if (loading || !data) {
    return (
      <div className="space-y-6">
        <div className="h-56 rounded-xl bg-[#EEF1F5] animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-28 rounded-xl bg-white border border-[#E5E7EB] animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 h-72 rounded-xl bg-white border border-[#E5E7EB] animate-pulse" />
          <div className="h-72 rounded-xl bg-white border border-[#E5E7EB] animate-pulse" />
        </div>
      </div>
    );
  }

  const { kpis, overdue_loans, due_soon_loans, genre_breakdown, monthly_trend, recent_activity } = data;
  const maxTrendVal = Math.max(1, ...monthly_trend.flatMap((m) => [m.issued, m.returned]));
  const maxGenreBorrows = Math.max(1, ...genre_breakdown.map((g) => g.total_borrows));

  const actionQueue = [...overdue_loans, ...due_soon_loans].slice(0, 6);

  return (
    <div className="space-y-8">
      {/* Editorial Reading Room Banner */}
      <section className="relative rounded-xl overflow-hidden border border-[#E5E7EB] bg-[#141A23] min-h-[220px] flex items-end">
        <img
          src={HERO_IMAGE}
          alt="Alderbrook Library reading room with oak bookshelves and natural daylight"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#141A23]/88 via-[#141A23]/52 to-[#141A23]/20" />
        <div className="relative z-10 w-full px-6 py-7 sm:px-8 sm:py-8 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-6">
          <div className="max-w-xl">
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-white tracking-tight text-balance">
              Reading Room Desk
            </h1>
            <p className="mt-2 text-sm sm:text-base text-white/85 leading-relaxed">
              Manage {kpis.total_titles} cataloged titles, {kpis.active_members} active members, and daily circulation with automated overdue fee tracking.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenIssue}
            className="self-start sm:self-auto px-5 py-2.5 text-sm font-medium bg-white text-[#141A23] hover:bg-[#ECF4F1] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Issue a book
          </button>
        </div>
      </section>

      {/* 4-Column Tabular KPI Row */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-[#E5E7EB] rounded-xl bg-white divide-y sm:divide-y-0 sm:divide-x divide-[#E5E7EB]">
        <div className="p-6">
          <p className="text-xs font-medium text-[#6B7280]">Catalog holdings</p>
          <p className="mt-2 font-mono tabular-nums text-3xl font-semibold text-[#141A23]">
            {kpis.total_copies}
          </p>
          <p className="mt-1.5 text-xs text-[#6B7280] tabular-nums">
            {kpis.total_titles} titles · {kpis.available_copies} on shelf
          </p>
        </div>
        <div className="p-6">
          <p className="text-xs font-medium text-[#6B7280]">Active loans</p>
          <p className="mt-2 font-mono tabular-nums text-3xl font-semibold text-[#141A23]">
            {kpis.active_loans}
          </p>
          <p className="mt-1.5 text-xs text-[#6B7280] tabular-nums">
            {kpis.due_soon_count} due within 3 days
          </p>
        </div>
        <div className="p-6">
          <p className="text-xs font-medium text-[#6B7280]">Overdue returns</p>
          <p
            className={`mt-2 font-mono tabular-nums text-3xl font-semibold ${
              kpis.overdue_count > 0 ? 'text-[#B91C1C]' : 'text-[#141A23]'
            }`}
          >
            {kpis.overdue_count}
          </p>
          <p className="mt-1.5 text-xs text-[#6B7280] tabular-nums">
            {kpis.overdue_count > 0 ? `${formatCurrency(kpis.accrued_overdue_fines)} accrued` : 'All returns on schedule'}
          </p>
        </div>
        <div className="p-6">
          <p className="text-xs font-medium text-[#6B7280]">Unpaid fines</p>
          <p className="mt-2 font-mono tabular-nums text-3xl font-semibold text-[#141A23]">
            {formatCurrency(kpis.outstanding_fines)}
          </p>
          <p className="mt-1.5 text-xs text-[#6B7280] tabular-nums">
            Rate {formatCurrency(data.daily_fine_rate)} per late day
          </p>
        </div>
      </section>

      {/* Circulation Chart & Genre Demand */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        <div className="lg:col-span-2 bg-white border border-[#E5E7EB] rounded-xl p-6 flex flex-col">
          <div className="flex items-start justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#141A23]">Six-month circulation</h2>
              <p className="mt-0.5 text-xs text-[#6B7280]">Books issued versus returned by month</p>
            </div>
            <div className="flex items-center gap-4 text-xs text-[#4B5563] shrink-0">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#1B5E4B]" aria-hidden="true" />
                Issued
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#CBD5E1]" aria-hidden="true" />
                Returned
              </span>
            </div>
          </div>

          <div className="flex-1 flex items-end gap-3 sm:gap-5 h-52 pt-4 pb-2 border-b border-[#E5E7EB]">
            {monthly_trend.map((item) => {
              const issuedPct = (item.issued / maxTrendVal) * 100;
              const returnedPct = (item.returned / maxTrendVal) * 100;
              return (
                <div key={item.month} className="flex-1 flex flex-col items-center justify-end h-full min-w-0">
                  <div className="w-full flex items-end justify-center gap-1.5 h-full">
                    <div className="flex flex-col items-center justify-end h-full w-4 sm:w-6">
                      {item.issued > 0 && (
                        <span className="text-[11px] font-mono tabular-nums text-[#141A23] mb-1">
                          {item.issued}
                        </span>
                      )}
                      <div
                        className="w-full bg-[#1B5E4B] rounded-t-xs transition-opacity hover:opacity-90"
                        style={{ height: `${Math.max(item.issued > 0 ? 6 : 0, issuedPct)}%` }}
                        title={`${item.month}: ${item.issued} issued`}
                      />
                    </div>
                    <div className="flex flex-col items-center justify-end h-full w-4 sm:w-6">
                      {item.returned > 0 && (
                        <span className="text-[11px] font-mono tabular-nums text-[#6B7280] mb-1">
                          {item.returned}
                        </span>
                      )}
                      <div
                        className="w-full bg-[#CBD5E1] rounded-t-xs transition-opacity hover:opacity-90"
                        style={{ height: `${Math.max(item.returned > 0 ? 6 : 0, returnedPct)}%` }}
                        title={`${item.month}: ${item.returned} returned`}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex items-center gap-3 sm:gap-5 pt-2.5">
            {monthly_trend.map((item) => (
              <div key={item.month} className="flex-1 text-center text-xs font-medium text-[#6B7280]">
                {item.month}
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-[#E5E7EB] rounded-xl p-6 flex flex-col">
          <div className="flex items-baseline justify-between gap-3 mb-5">
            <h2 className="font-display text-lg font-semibold text-[#141A23]">Demand by subject</h2>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="text-xs font-medium text-[#1B5E4B] hover:underline whitespace-nowrap cursor-pointer"
            >
              View reports
            </button>
          </div>
          <div className="space-y-4 flex-1">
            {genre_breakdown.slice(0, 6).map((g) => (
              <div key={g.genre}>
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="text-[#141A23] font-medium truncate">{g.genre}</span>
                  <span className="text-xs font-mono tabular-nums text-[#6B7280] shrink-0">
                    {g.total_borrows} loans · {g.copies} copies
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full rounded-full bg-[#EEF1F5] overflow-hidden">
                  <div
                    className="h-full bg-[#1B5E4B] rounded-full"
                    style={{ width: `${Math.max(g.total_borrows > 0 ? 8 : 0, (g.total_borrows / maxGenreBorrows) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Action Queue & Recent Desk Activity */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
          <div className="px-6 py-5 border-b border-[#E5E7EB] flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#141A23]">Attention needed</h2>
              <p className="mt-0.5 text-xs text-[#6B7280]">Overdue loans and titles due within the next three days</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('circulation')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#1B5E4B] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              All circulation
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {actionQueue.length === 0 ? (
            <div className="px-6 py-12 text-center text-sm text-[#6B7280]">
              No overdue or upcoming returns require attention right now.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E5E7EB] bg-[#F7F8FA] text-xs font-medium text-[#6B7280]">
                    <th className="py-3 px-6">Book</th>
                    <th className="py-3 px-4">Member</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Due / Fine</th>
                    <th className="py-3 px-6 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB] text-sm">
                  {actionQueue.map((loan) => {
                    const isOverdue = loan.status === 'Overdue';
                    return (
                      <tr key={loan.id} className="hover:bg-[#F7F8FA] transition-colors">
                        <td className="py-3.5 px-6 max-w-[220px]">
                          <div className="font-medium text-[#141A23] truncate">{loan.book_title}</div>
                          <div className="text-xs font-mono text-[#6B7280] truncate">{loan.call_number}</div>
                        </td>
                        <td className="py-3.5 px-4 max-w-[160px]">
                          <div className="text-[#141A23] truncate">{loan.member_name}</div>
                          <div className="text-xs font-mono text-[#6B7280]">{loan.member_code}</div>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className={`text-xs font-medium ${isOverdue ? 'text-[#B91C1C]' : 'text-[#92400E]'}`}>
                            {isOverdue ? `Overdue ${loan.days_overdue}d` : `Due in ${loan.days_until_due}d`}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                          <div className="text-xs text-[#141A23]">{formatShortDate(loan.due_date)}</div>
                          {loan.effective_fine > 0 && (
                            <div className="text-xs text-[#B91C1C]">{formatCurrency(loan.effective_fine)}</div>
                          )}
                        </td>
                        <td className="py-3.5 px-6 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {loan.renewals_count < 2 && (
                              <button
                                type="button"
                                onClick={() => onRenewLoan(loan.id)}
                                title="Renew (+7 days)"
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
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="bg-white border border-[#E5E7EB] rounded-xl p-6">
          <h2 className="font-display text-lg font-semibold text-[#141A23] mb-4">Recent activity</h2>
          {recent_activity.length === 0 ? (
            <p className="text-sm text-[#6B7280]">No activity logged yet.</p>
          ) : (
            <ul className="divide-y divide-[#E5E7EB]">
              {recent_activity.map((item) => (
                <li key={item.id} className="py-3 first:pt-0 last:pb-0">
                  <p className="text-sm text-[#141A23] leading-snug">{item.summary}</p>
                  <p className="mt-1 text-xs text-[#6B7280] font-mono tabular-nums">
                    {formatRelativeTime(item.created_at)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}

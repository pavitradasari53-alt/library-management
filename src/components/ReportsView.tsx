import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { api, formatCurrency } from '../api';
import type { ReportsData } from '../types';

interface ReportsViewProps {
  onNotify: (tone: 'success' | 'error', text: string) => void;
  refreshSignal: number;
}

const EXPORT_ITEMS = [
  {
    title: 'Books catalog',
    detail: 'All titles, ISBNs, call numbers, shelf locations, and copy counts.',
    href: '/api/exports/books.csv',
    format: 'CSV',
  },
  {
    title: 'Member directory',
    detail: 'Member codes, tiers, account statuses, active loan counts, and fine balances.',
    href: '/api/exports/members.csv',
    format: 'CSV',
  },
  {
    title: 'Circulation ledger',
    detail: 'Complete loan history with issued, due, returned dates, renewals, and fines.',
    href: '/api/exports/loans.csv',
    format: 'CSV',
  },
  {
    title: 'Overdue notice list',
    detail: 'Currently overdue loans with borrower email, days late, and accrued fees.',
    href: '/api/exports/overdue.csv',
    format: 'CSV',
  },
  {
    title: 'Full database backup',
    detail: 'Structured JSON snapshot of books, members, loans, and activity log.',
    href: '/api/exports/backup.json',
    format: 'JSON',
  },
];

export function ReportsView({ onNotify, refreshSignal }: ReportsViewProps) {
  const [reports, setReports] = useState<ReportsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .getReports()
      .then(setReports)
      .catch((err: Error) => onNotify('error', err.message))
      .finally(() => setLoading(false));
  }, [refreshSignal, onNotify]);

  if (loading || !reports) {
    return (
      <div className="space-y-6">
        <div className="h-28 rounded-xl bg-white border border-[#E5E7EB] animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-72 rounded-xl bg-white border border-[#E5E7EB] animate-pulse" />
          <div className="h-72 rounded-xl bg-white border border-[#E5E7EB] animate-pulse" />
        </div>
      </div>
    );
  }

  const { summary, genre_stats, top_books, top_members, overdue_aging } = reports;
  const returnRate = summary.total_loans > 0 ? Math.round((summary.returned_loans / summary.total_loans) * 100) : 0;

  return (
    <div className="space-y-8">
      {/* 4-column Summary Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-[#E5E7EB] rounded-xl bg-white divide-y sm:divide-y-0 sm:divide-x divide-[#E5E7EB]">
        <div className="p-6">
          <p className="text-xs font-medium text-[#6B7280]">Total recorded loans</p>
          <p className="mt-2 font-mono tabular-nums text-3xl font-semibold text-[#141A23]">
            {summary.total_loans}
          </p>
          <p className="mt-1.5 text-xs text-[#6B7280] tabular-nums">{summary.returned_loans} completed ({returnRate}%)</p>
        </div>
        <div className="p-6">
          <p className="text-xs font-medium text-[#6B7280]">Overdue aging</p>
          <p className={`mt-2 font-mono tabular-nums text-3xl font-semibold ${summary.overdue_count > 0 ? 'text-[#B91C1C]' : 'text-[#141A23]'}`}>
            {summary.overdue_count}
          </p>
          <p className="mt-1.5 text-xs text-[#6B7280] tabular-nums">
            {overdue_aging['1_to_7_days']} (1–7d) · {overdue_aging['8_to_14_days']} (8–14d) · {overdue_aging['15_plus_days']} (15d+)
          </p>
        </div>
        <div className="p-6">
          <p className="text-xs font-medium text-[#6B7280]">Collected fines</p>
          <p className="mt-2 font-mono tabular-nums text-3xl font-semibold text-[#166534]">
            {formatCurrency(summary.collected_fines)}
          </p>
          <p className="mt-1.5 text-xs text-[#6B7280]">Settled against returned loans</p>
        </div>
        <div className="p-6">
          <p className="text-xs font-medium text-[#6B7280]">Pending balance</p>
          <p className="mt-2 font-mono tabular-nums text-3xl font-semibold text-[#141A23]">
            {formatCurrency(summary.pending_fines)}
          </p>
          <p className="mt-1.5 text-xs text-[#6B7280] tabular-nums">Daily rate {formatCurrency(summary.daily_fine_rate)}/day</p>
        </div>
      </section>

      {/* Top Books & Most Active Members */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E5E7EB]">
            <h2 className="font-display text-lg font-semibold text-[#141A23]">Most borrowed titles</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E5E7EB] bg-[#F7F8FA] text-xs font-medium text-[#6B7280]">
                  <th className="py-2.5 px-6">Title</th>
                  <th className="py-2.5 px-4">Subject</th>
                  <th className="py-2.5 px-6 text-right">Borrows</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {top_books.map((b) => (
                  <tr key={b.id} className="hover:bg-[#F7F8FA]">
                    <td className="py-3 px-6 max-w-[230px]">
                      <div className="font-medium text-[#141A23] truncate">{b.title}</div>
                      <div className="text-xs text-[#6B7280] truncate">{b.author}</div>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#6B7280] whitespace-nowrap">{b.genre}</td>
                    <td className="py-3 px-6 text-right font-mono tabular-nums font-medium text-[#141A23]">
                      {b.borrow_count}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E5E7EB]">
            <h2 className="font-display text-lg font-semibold text-[#141A23]">Most active members</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E5E7EB] bg-[#F7F8FA] text-xs font-medium text-[#6B7280]">
                  <th className="py-2.5 px-6">Member</th>
                  <th className="py-2.5 px-4">Tier</th>
                  <th className="py-2.5 px-4 text-right">Active</th>
                  <th className="py-2.5 px-6 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {top_members.map((m) => (
                  <tr key={m.id} className="hover:bg-[#F7F8FA]">
                    <td className="py-3 px-6">
                      <div className="font-medium text-[#141A23]">{m.full_name}</div>
                      <div className="text-xs font-mono text-[#6B7280]">{m.member_code}</div>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#6B7280]">{m.membership_tier}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#6B7280]">
                      {m.active_loans ?? 0}
                    </td>
                    <td className="py-3 px-6 text-right font-mono tabular-nums font-medium text-[#141A23]">
                      {m.total_borrows}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Collection Utilization by Subject */}
      <section className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E5E7EB]">
          <h2 className="font-display text-lg font-semibold text-[#141A23]">Collection utilization by subject</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#E5E7EB] bg-[#F7F8FA] text-xs font-medium text-[#6B7280]">
                <th className="py-2.5 px-6">Subject</th>
                <th className="py-2.5 px-4 text-right">Titles</th>
                <th className="py-2.5 px-4 text-right">Total copies</th>
                <th className="py-2.5 px-4 text-right">Available</th>
                <th className="py-2.5 px-6 text-right">Circulation volume</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {genre_stats.map((g) => (
                <tr key={g.genre} className="hover:bg-[#F7F8FA]">
                  <td className="py-3 px-6 font-medium text-[#141A23]">{g.genre}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-[#4B5563]">{g.titles}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-[#4B5563]">{g.total_copies}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-[#166534]">{g.available_copies}</td>
                  <td className="py-3 px-6 text-right font-mono tabular-nums font-medium text-[#141A23]">{g.loan_count} loans</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Export Center */}
      <section className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E5E7EB]">
          <h2 className="font-display text-lg font-semibold text-[#141A23]">Exports & backups</h2>
          <p className="mt-0.5 text-xs text-[#6B7280]">Download live snapshots generated directly from the SQLite database.</p>
        </div>
        <div className="divide-y divide-[#E5E7EB]">
          {EXPORT_ITEMS.map((item) => (
            <div key={item.href} className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#F7F8FA] transition-colors">
              <div>
                <div className="text-sm font-medium text-[#141A23]">{item.title}</div>
                <p className="mt-0.5 text-xs text-[#6B7280]">{item.detail}</p>
              </div>
              <a
                href={item.href}
                download
                className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#141A23] bg-white border border-[#D1D5DB] hover:bg-[#EEF1F5] rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                Download {item.format}
              </a>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
